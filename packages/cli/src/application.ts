import { isUtf8 } from 'node:buffer';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import type { TmplAstElement } from '@angular/compiler';
import { DEFAULT_IMPORT_PREFIX, type IexUiConfig } from '@iexexchanger/iex-ui-schema';
import type { ImportDeclaration, SourceFile } from 'typescript';
import type { CliContext, CommandOptions } from './commands.js';
import {
    assertRealPathInsideDirectory,
    assertSafeRelativePath,
    relativePosix,
    resolveConfigPath,
    writeFilesAtomically,
    type AtomicWrite,
    type FileSnapshot,
} from './fs.js';
import { moduleOperand } from './imports.js';
import { formatFileDiff, readInstallManifest, type InstallManifest } from './installation.js';
import { requireStringArray } from './json.js';
import { installationItem } from './optional-assets.js';
import { loadConfig, loadRegistry } from './registry.js';
import { configuredImportPrefixes } from './setup.js';

const require = createRequire(import.meta.url);

/**
 * Original offsets allow edits to keep surrounding TypeScript formatting, template whitespace,
 * quote style and comments intact.
 */
interface Edit {
    readonly start: number;
    readonly end: number;
    readonly replacement: string;
}

/**
 * Inspects actual template elements, including inside Angular control flow. Lazy compiler loading
 * keeps ordinary catalog commands independent of the Angular compiler.
 */
function visitElements(
    source: string,
    path: string,
    inspect: (element: TmplAstElement) => void,
): void {
    const compiler: typeof import('@angular/compiler') = require('@angular/compiler');
    const template = compiler.parseTemplate(source, path, { preserveWhitespaces: true });
    if (template.errors?.length) throw new Error(template.errors.map(String).join('\n'));
    /**
     * Delegate structural and deferred block traversal to Angular.
     */
    class ElementVisitor extends compiler.TmplAstRecursiveVisitor {
        /**
         * Examine each element before its descendants so nested controls remain independent.
         */
        override visitElement(element: TmplAstElement): void {
            inspect(element);
            super.visitElement(element);
        }
    }
    compiler.tmplAstVisitAll(new ElementVisitor(), template.nodes);
}

/**
 * Visits Angular Component decorators imported directly, by alias or via a namespace. Reject text with
 * escapes whose decoded offsets no longer point to the original TypeScript characters.
 */
function visitInlineTemplates(
    source: SourceFile,
    inspect: (html: string, offset: number) => void,
): void {
    const ts: typeof import('typescript') = require('typescript');
    const decorators = new Set<string>();
    const namespaces = new Set<string>();
    for (const node of source.statements) {
        if (
            !ts.isImportDeclaration(node) ||
            !ts.isStringLiteral(node.moduleSpecifier) ||
            node.moduleSpecifier.text !== '@angular/core'
        )
            continue;
        const imports = node.importClause?.namedBindings;
        if (!imports) continue;
        if (ts.isNamespaceImport(imports)) {
            namespaces.add(imports.name.text);
            continue;
        }
        for (const entry of imports.elements) {
            if ((entry.propertyName ?? entry.name).text === 'Component')
                decorators.add(entry.name.text);
        }
    }
    for (const node of source.statements) {
        if (!ts.isClassDeclaration(node)) continue;
        for (const decorator of ts.getDecorators(node) ?? []) {
            const call = decorator.expression;
            if (!ts.isCallExpression(call)) continue;
            const expression = call.expression;
            const direct = ts.isIdentifier(expression) && decorators.has(expression.text);
            const qualified =
                ts.isPropertyAccessExpression(expression) &&
                ts.isIdentifier(expression.expression) &&
                namespaces.has(expression.expression.text) &&
                expression.name.text === 'Component';
            if (!direct && !qualified) continue;
            const metadata = call.arguments[0];
            if (!metadata || !ts.isObjectLiteralExpression(metadata)) {
                throw new Error('Review dynamic component metadata in ' + source.fileName);
            }
            for (const property of metadata.properties) {
                if (
                    !ts.isPropertyAssignment(property) ||
                    !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) ||
                    property.name.text !== 'template'
                )
                    continue;
                const value = property.initializer;
                const offset = value.getStart(source) + 1;
                if (
                    !ts.isStringLiteralLike(value) ||
                    source.text.slice(offset, value.end - 1) !== value.text
                ) {
                    throw new Error(
                        'Review dynamic or escaped inline template in ' + source.fileName,
                    );
                }
                inspect(value.text, offset);
            }
        }
    }
}

const nativeActions = new Map([
    ['ui-toggle', 'uiToggle'],
    ['ui-tabs-trigger', 'uiTabsTrigger'],
    ['ui-alert-dialog-action', 'uiAlertDialogAction'],
    ['ui-alert-dialog-cancel', 'uiAlertDialogCancel'],
    ['ui-message-scroller-button', 'uiMessageScrollerButton'],
]);
const aliases = new Map<string, ReadonlyMap<string, string>>([
    [
        'ui-combobox',
        new Map([
            ['values', 'value'],
            ['valuesChange', 'valueChange'],
        ]),
    ],
    ['ui-combobox-chip', new Map([['removable', 'showRemove']])],
    ['ui-avatar-fallback', new Map([['delayMs', 'delay']])],
    [
        'ui-calendar',
        new Map([
            ['showWeekNumber', 'showWeekNumbers'],
            ['placeholder', 'month'],
            ['defaultPlaceholder', 'defaultMonth'],
        ]),
    ],
    ['ui-range-calendar', new Map([['placeholder', 'defaultMonth']])],
    [
        'ui-tooltip',
        new Map([
            ['delayDuration', 'delay'],
            ['disableHoverableContent', 'disableHoverablePopup'],
        ]),
    ],
    [
        'ui-tooltip-provider',
        new Map([
            ['delayDuration', 'delay'],
            ['disableHoverableContent', 'disableHoverablePopup'],
        ]),
    ],
]);
for (const name of ['ui-toggle', 'ui-toggle-group-item', 'ui-radio-group-item', 'ui-switch']) {
    aliases.set(name, new Map([['ariaLabel', 'aria-label']]));
}

/**
 * Replaces only keys recognized by the Angular parser. Two-way bindings share a key span between
 * their input and output. A second binding for the destination always requires manual review.
 */
function templateEdits(html: string, path: string, offset: number, delimiter?: string): Edit[] {
    const edits: Edit[] = [];
    visitElements(html, path, (element) => {
        const bindings = [...element.attributes, ...element.inputs, ...element.outputs];
        const names = new Set(bindings.map((binding) => binding.name));
        const rename = aliases.get(element.name);
        const seen = new Set<number>();
        if (element.name === 'ui-combobox' && (names.has('values') || names.has('valuesChange'))) {
            const multiple = element.attributes.find((attr) => attr.name === 'multiple');
            if (names.has('multiple') && (!multiple || multiple.value === 'false')) {
                throw new Error('Review multiple selection in ' + path);
            }
            if (!multiple) {
                const start =
                    offset + element.startSourceSpan.start.offset + element.name.length + 1;
                edits.push({ start, end: start, replacement: ' multiple' });
            }
        }
        for (const binding of bindings) {
            const span = binding.keySpan;
            if (!span || seen.has(span.start.offset)) continue;
            seen.add(span.start.offset);
            const next = rename?.get(span.toString());
            if (!next) continue;
            if (
                names.has(next) ||
                (next === 'value' && names.has('valueChange') && names.has('valuesChange'))
            ) {
                throw new Error('Ambiguous ' + next + ' binding in ' + path);
            }
            edits.push({
                start: offset + span.start.offset,
                end: offset + span.end.offset,
                replacement: next,
            });
        }
        if (element.name === 'ui-tooltip-trigger') {
            throw new Error('Choose a native target for uiTooltipTrigger in ' + path);
        }
        const directive = nativeActions.get(element.name);
        if (!directive) return;
        if (
            names.has(directive) ||
            names.has('href') ||
            names.has('routerLink') ||
            names.has('type') ||
            /<(?:button|a|input|select|textarea|ui-toggle|ui-message-scroller-button|ui-alert-dialog-(?:action|cancel)|ui-[\w-]+-trigger)\b/i.test(
                element.sourceSpan.toString().slice(1),
            )
        ) {
            throw new Error('Review interactive content in ' + element.name + ' in ' + path);
        }
        const start = offset + element.startSourceSpan.start.offset + 1;
        const end = element.endSourceSpan;
        if (!end) throw new Error('Expected a closing tag in ' + path);
        const quotes = delimiter === '"' ? "'" : '"';
        edits.push({
            start,
            end: start + element.name.length,
            replacement: 'button type=' + quotes + 'button' + quotes + ' ' + directive,
        });
        if (end.start.offset === element.startSourceSpan.start.offset) {
            edits.push({
                start: offset + end.end.offset - 2,
                end: offset + end.end.offset,
                replacement: '></button>',
            });
        } else {
            edits.push({
                start: offset + end.start.offset,
                end: offset + end.end.offset,
                replacement: '</button>',
            });
        }
    });
    return edits;
}

/**
 * Moves the range calendar only under the selected application prefix. A mixed declaration may
 * have comments and type-only bindings that require an explicit decision when splitting.
 */
function calendarImport(
    node: ImportDeclaration,
    source: SourceFile,
    prefix: string,
): Edit | undefined {
    const ts: typeof import('typescript') = require('typescript');
    const module = node.moduleSpecifier;
    const imports = node.importClause?.namedBindings;
    if (
        !ts.isStringLiteral(module) ||
        module.text !== `${prefix}/components/calendar` ||
        !imports ||
        !ts.isNamedImports(imports)
    )
        return;
    if (
        !imports.elements.some(
            (entry) => (entry.propertyName ?? entry.name).text === 'UiRangeCalendarComponent',
        )
    )
        return;
    if (imports.elements.length !== 1 || node.importClause?.name) {
        throw new Error('Split the mixed calendar import in ' + source.fileName);
    }
    return {
        start: module.getStart(source) + 1,
        end: module.end - 1,
        replacement: `${prefix}/components/range-calendar`,
    };
}

/**
 * Resolve an application-relative path or an exact public prefix against recorded files.
 * Accept NodeNext .js specifiers and directory barrels without consulting node_modules.
 * Reject traversal inside a prefix even when it would resolve back into installed sources.
 */
function installedItem(
    cwd: string,
    config: IexUiConfig,
    files: InstallManifest['files'],
    specifier: string,
    prefixes: readonly string[],
    importer?: string,
): string | undefined {
    const prefix = prefixes.find((value) => specifier.startsWith(value + '/'));
    let base: string;
    if (prefix) {
        const suffix = specifier.slice(prefix.length + 1);
        const parts = suffix.split('/');
        if (suffix.includes('\\') || parts.some((part) => !part || part === '.' || part === '..'))
            return;
        const [group, ...rest] = parts;
        const alias = Object.entries(config.aliases).find(([key]) => key !== 'ui' && key === group);
        base = alias ? resolve(cwd, alias[1], ...rest) : resolve(cwd, config.aliases.ui, suffix);
    } else if (importer && specifier.startsWith('.')) {
        base = resolve(dirname(importer), specifier);
    } else {
        return;
    }
    const sourcePath = base.endsWith('.js') ? base.slice(0, -3) : base;
    for (const candidate of [
        base,
        sourcePath + '.ts',
        join(base, 'index.ts'),
        join(base, 'public-api.ts'),
    ]) {
        const file = files[relativePosix(cwd, candidate)];
        if (file) return file.item;
    }
    return undefined;
}

/**
 * Change only the prefix of recorded TypeScript imports. Leave template strings, unrelated
 * packages and comments byte-for-byte intact. Escapes can change offsets in the literal.
 */
function prefixEdits(
    source: SourceFile,
    cwd: string,
    config: IexUiConfig,
    files: InstallManifest['files'],
    from: string,
): Edit[] {
    const ts: typeof import('typescript') = require('typescript');
    const replacement = config.importPrefix ?? DEFAULT_IMPORT_PREFIX;
    if (from === replacement) return [];
    const prefixes = [from];
    const edits: Edit[] = [];
    /**
     * Limit edits to unescaped prefix text at the beginning of a literal module operand.
     */
    function visit(node: import('typescript').Node): void {
        const literal = moduleOperand(ts, node);
        if (
            literal &&
            ts.isStringLiteralLike(literal) &&
            installedItem(cwd, config, files, literal.text, prefixes)
        ) {
            const start = literal.getStart(source) + 1;
            if (source.text.slice(start, start + from.length + 1) !== from + '/') {
                throw new Error('Review escaped module prefix in ' + source.fileName);
            }
            edits.push({ start, end: start + from.length, replacement });
        }
        ts.forEachChild(node, visit);
    }
    visit(source);
    return edits;
}

/**
 * Rewrites supported migrations for explicitly named consumer files. Prefix changes are
 * independent of calendar and template migrations. Any ambiguous file aborts
 * the entire batch before staging, including files already reported in the preview. Decode only
 * valid UTF-8 so a migration cannot replace unrelated bytes with the Unicode replacement character.
 */
export function migrateSources(
    context: CliContext,
    paths: readonly string[],
    options: CommandOptions,
): void {
    if (!paths.length) throw new Error('Pass at least one .ts or .html application file.');
    const ts: typeof import('typescript') = require('typescript');
    const writes: AtomicWrite[] = [];
    const reviewed = new Map<string, FileSnapshot>();
    const installed = readInstallManifest(context.cwd);
    const config = existsSync(resolveConfigPath(context.cwd)) ? loadConfig(context.cwd) : undefined;
    const prefix = config?.importPrefix ?? DEFAULT_IMPORT_PREFIX;
    for (const path of new Set(paths)) {
        assertSafeRelativePath(path, 'migration target');
        const absolute = assertRealPathInsideDirectory(context.cwd, join(context.cwd, path));
        if (
            absolute !== join(realpathSync(context.cwd), path) ||
            !/\.(ts|html)$/u.test(path) ||
            Object.hasOwn(installed?.files ?? {}, path) ||
            /(^|\/)(?:node_modules|\.iex-ui|\.git)\//u.test(path)
        ) {
            throw new Error('Expected an application .ts or .html file: ' + path);
        }
        const bytes = readFileSync(absolute);
        if (!isUtf8(bytes)) throw new Error('Expected a UTF-8 application file: ' + path);
        const text = bytes.toString('utf8');
        const edits: Edit[] = [];
        if (options.fromPrefix) {
            if (!installed || !config || !path.endsWith('.ts')) {
                throw new Error(
                    'Use --from-prefix with installed components and application .ts files.',
                );
            }
            const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
            edits.push(
                ...prefixEdits(source, context.cwd, config, installed.files, options.fromPrefix),
            );
        } else if (path.endsWith('.html')) {
            edits.push(...templateEdits(text, path, 0));
        } else {
            const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
            for (const node of source.statements) {
                if (!ts.isImportDeclaration(node)) continue;
                const edit = calendarImport(node, source, prefix);
                if (edit) edits.push(edit);
            }
            visitInlineTemplates(source, (html, offset) => {
                edits.push(...templateEdits(html, path, offset, text[offset - 1]));
            });
        }
        if (!edits.length) continue;
        let contents = text;
        for (const edit of edits.sort((a, b) => b.start - a.start)) {
            contents = contents.slice(0, edit.start) + edit.replacement + contents.slice(edit.end);
        }
        const mode = statSync(absolute).mode & 0o777;
        reviewed.set(absolute, { contents: bytes, mode });
        context.stdout(formatFileDiff(path, text, contents));
        writes.push({ targetPath: absolute, contents, mode });
    }
    if (!writes.length) context.stdout('No changes.');
    if (options.apply && !options.dryRun) writeFilesAtomically(writes, [], reviewed);
}

/**
 * Lists regular application sources under the consumer root. Avoid symlinks and generated output
 * so the managed library cannot count its own declarations as evidence of external usage.
 */
function* applicationFiles(directory: string): Generator<string> {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (
            entry.name.startsWith('.') ||
            ['node_modules', 'dist', 'coverage', 'build'].includes(entry.name)
        )
            continue;
        const path = join(directory, entry.name);
        if (entry.isDirectory()) yield* applicationFiles(path);
        if (entry.isFile() && /\.(?:ts|html)$/u.test(path) && !entry.name.endsWith('.d.ts'))
            yield path;
    }
}

/**
 * Resolves the configured public prefix and relative imports against the recorded installation.
 * Include type queries and emitted .js paths used by TypeScript in NodeNext projects.
 * Nonliteral imports or unreadable templates make otherwise unused entries uncertain.
 */
export function inspectUsage(context: CliContext, options: CommandOptions): void {
    const { cwd } = context;
    const manifest = readInstallManifest(cwd);
    if (!manifest) throw new Error('Install components before scanning application references.');
    const ts: typeof import('typescript') = require('typescript');
    const ng: typeof import('@angular/compiler') = require('@angular/compiler');
    const { files } = manifest;
    const catalog = loadRegistry(context.rootDir);
    const config = loadConfig(cwd);
    const prefixes = configuredImportPrefixes(cwd, config, options.project);
    const matcher = new ng.SelectorMatcher<string>();
    const used = new Set<string>();
    const uncertain = new Set<string>();
    const reasons = new Set<string>();
    for (const name of manifest.items) {
        const item = catalog.itemByName.get(name);
        if (!item) {
            uncertain.add(name);
            continue;
        }
        const selectors = requireStringArray(item.meta?.['selectors'] ?? [], 'selectors');
        for (const selector of selectors)
            matcher.addSelectables(ng.CssSelector.parse(selector), name);
    }
    /**
     * Match observed static and bound attributes to declared selectors, without evaluating code.
     */
    function inspectElement(element: TmplAstElement): void {
        const selector = new ng.CssSelector();
        selector.setElement(element.name);
        for (const attr of element.attributes) selector.addAttribute(attr.name, attr.value);
        for (const input of element.inputs) selector.addAttribute(input.name);
        matcher.match(selector, (_, name) => used.add(name));
    }
    for (const path of applicationFiles(cwd)) {
        const relative = relativePosix(cwd, path);
        if (Object.hasOwn(manifest.files, relative)) continue;
        try {
            const bytes = readFileSync(path);
            if (!isUtf8(bytes)) {
                reasons.add(relative);
                continue;
            }
            const text = bytes.toString('utf8');
            if (path.endsWith('.html')) {
                visitElements(text, path, inspectElement);
                continue;
            }
            const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
            /**
             * Follow literal imports and re-exports without loading or executing consumer modules.
             * Strip the whole prefix before finding the directory, including nested scopes.
             */
            function inspectNode(node: import('typescript').Node): void {
                const module = moduleOperand(ts, node);
                if (module && ts.isStringLiteralLike(module)) {
                    const item = installedItem(cwd, config, files, module.text, prefixes, path);
                    if (item) used.add(item);
                } else if (module) reasons.add(relative);
                ts.forEachChild(node, inspectNode);
            }
            inspectNode(source);
            visitInlineTemplates(source, (html) => visitElements(html, path, inspectElement));
        } catch {
            reasons.add(relative);
        }
    }
    // Set iteration also visits newly appended entries, including transitive dependencies.
    for (const name of used) {
        const published = catalog.itemByName.get(name);
        if (!published) continue;
        for (const dependency of installationItem(published, config).registryDependencies) {
            if (manifest.items.includes(dependency)) used.add(dependency);
        }
    }
    for (const name of manifest.items) {
        if (used.has(name)) uncertain.delete(name);
        else if (reasons.size || catalog.itemByName.get(name)?.type !== 'registry:ui')
            uncertain.add(name);
    }
    const unused = manifest.items.filter((name) => !used.has(name) && !uncertain.has(name));
    context.stdout(
        JSON.stringify(
            {
                used: [...used].sort(),
                unused,
                uncertain: [...uncertain].sort(),
                unresolvedFiles: [...reasons].sort(),
            },
            null,
            options.json ? 0 : 2,
        ),
    );
}

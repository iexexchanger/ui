// @ts-check
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { angularMetadata, componentProperties, objectProperty } from './component-api.mjs';
import { emitGeneratedFile, requireObject } from './generation.mjs';
import { isFormEditorEntry, listSourceFiles } from './source-files.mjs';

/**
 * Public names and Angular bindings grouped by independent entry point.
 * @typedef {Record<string, readonly string[]>} PublicApi
 */

const snapshotPath = 'tests/contracts/ui-public-api.json';

/**
 * Builds one TypeScript program for all exports without executing the library. An unresolved
 * re-export must block both comparison and baseline updates.
 * @param {string} root Project root.
 * @param {string[]} entries Entry point files.
 * @returns {ts.Program} Validated TypeScript program.
 */
function createProgram(root, entries) {
    const path = join(root, 'tsconfig.lib.json');
    const config = ts.readConfigFile(path, ts.sys.readFile);
    if (config.error) {
        throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
    }
    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root, {}, path);
    const program = ts.createProgram(entries, { ...parsed.options, noEmit: true });
    const errors = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)];
    if (errors.length) {
        throw new Error(
            ts.formatDiagnostics(errors, {
                getCurrentDirectory: () => root,
                getCanonicalFileName: (name) => name,
                getNewLine: () => '\n',
            }),
        );
    }
    return program;
}

/**
 * Resolves Angular factories by import, including namespace and renamed imports. Ignore unrelated
 * methods named input or model.
 * @param {ts.LeftHandSideExpression} call Expression preceding the call parentheses.
 * @param {ts.TypeChecker} checker Type checker for this snapshot.
 * @returns {{name: string, required: boolean} | null} Resolved factory, or null for unrelated
 *   calls.
 */
function signalFactory(call, checker) {
    const required = ts.isPropertyAccessExpression(call) && call.name.text === 'required';
    const factory = required ? call.expression : call;
    const target = ts.isPropertyAccessExpression(factory) ? factory.expression : factory;
    if (!ts.isIdentifier(target)) return null;
    const declaration = checker.getSymbolAtLocation(target)?.declarations?.[0];
    if (!declaration) return null;
    let name;
    let statement;
    if (ts.isImportSpecifier(declaration) && ts.isIdentifier(factory)) {
        name = (declaration.propertyName ?? declaration.name).text;
        statement = declaration.parent.parent.parent;
    } else if (ts.isNamespaceImport(declaration) && ts.isPropertyAccessExpression(factory)) {
        name = factory.name.text;
        statement = declaration.parent.parent;
    } else {
        return null;
    }
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) {
        return null;
    }
    const module = statement.moduleSpecifier.text;
    if (module === '@angular/core/rxjs-interop' && name === 'outputFromObservable') {
        return { name: 'output', required: false };
    }
    if (module !== '@angular/core' || !['input', 'output', 'model'].includes(name)) {
        return null;
    }
    return { name, required };
}

/**
 * Reads a literal name. Fail on unknown syntax so new declaration forms cannot hide a lost public
 * binding.
 * @param {ts.Expression} expression Decorator metadata or alias.
 * @returns {string} Unquoted value.
 */
function literal(expression) {
    if (ts.isStringLiteralLike(expression)) {
        return expression.text;
    }
    throw new Error('Expected an Angular API string literal but received ' + expression.getText());
}

/**
 * Collects explicit decorator inputs and outputs, including renamed bindings from directives on
 * the same host.
 * @param {ts.ObjectLiteralExpression} metadata Decorator or hostDirectives metadata.
 * @param {string} name Exported class name.
 * @param {Set<string>} lines Snapshot lines for this family.
 */
function explicitBindings(metadata, name, lines) {
    for (const kind of ['input', 'output']) {
        const values = objectProperty(metadata, kind + 's');
        if (!values) continue;
        if (!ts.isArrayLiteralExpression(values)) {
            throw new Error('Expected an array of Angular bindings on ' + name);
        }
        for (const binding of values.elements) {
            const [field, alias = field] = literal(binding)
                .split(':')
                .map((part) => part.trim());
            lines.add(`${name} ${kind} ${alias} (${field})`);
        }
    }
}

/**
 * Records names available to Angular templates. A model exposes both an input and an implicit
 * output ending in Change.
 * @param {ts.ClassDeclaration} declaration Exported class.
 * @param {string} name Public name after re-export.
 * @param {ts.TypeChecker} checker Type checker for inherited properties and imports.
 * @param {Set<string>} lines Snapshot lines for this family.
 */
function angularBindings(declaration, name, checker, lines) {
    const metadata = angularMetadata(declaration);
    if (!metadata) return;
    for (const key of ['selector', 'exportAs']) {
        const value = objectProperty(metadata, key);
        if (!value) continue;
        for (const entry of literal(value).split(',')) {
            lines.add(`${name} ${key} ${entry.trim()}`);
        }
    }
    explicitBindings(metadata, name, lines);
    const directives = objectProperty(metadata, 'hostDirectives');
    if (directives) {
        if (!ts.isArrayLiteralExpression(directives)) {
            throw new Error('Expected a hostDirectives array on ' + name);
        }
        for (const directive of directives.elements) {
            if (ts.isObjectLiteralExpression(directive)) {
                explicitBindings(directive, name, lines);
            }
        }
    }
    for (const member of componentProperties(declaration, checker)) {
        const call = member.initializer;
        if (!call || !ts.isCallExpression(call)) continue;
        const factory = signalFactory(call.expression, checker);
        if (!factory) continue;
        const field = member.name.getText();
        const optionIndex = factory.required || factory.name === 'output' ? 0 : 1;
        const options = call.arguments[optionIndex];
        const alias =
            options && ts.isObjectLiteralExpression(options)
                ? objectProperty(options, 'alias')
                : undefined;
        const binding = alias ? literal(alias) : field;
        if (factory.name !== 'output') {
            const required = factory.required ? ' required' : '';
            lines.add(`${name} input ${binding} (${field})${required}`);
        }
        if (factory.name !== 'input') {
            const event = factory.name === 'model' ? binding + 'Change' : binding;
            lines.add(`${name} output ${event} (${field})`);
        }
    }
}

/**
 * Distinguishes runtime symbols from type-only exports.
 * @param {ts.Symbol} symbol Symbol after alias resolution.
 * @returns {string} Symbol category for readable version comparisons.
 */
function symbolKind(symbol) {
    if (symbol.flags & ts.SymbolFlags.Class) return 'class';
    if (symbol.flags & ts.SymbolFlags.Interface) return 'interface';
    if (symbol.flags & ts.SymbolFlags.TypeAlias) return 'type';
    if (symbol.flags & ts.SymbolFlags.Function) return 'function';
    if (symbol.flags & ts.SymbolFlags.Enum) return 'enum';
    if (symbol.flags & ts.SymbolFlags.Module) return 'namespace';
    return 'value';
}

/**
 * Tracks barrels and focused entry points, including lazy form editors. Internal classes stay out of the snapshot.
 * The snapshot tracks exported names and bindings. Consumer builds also check argument types.
 * @param {string} root Workspace root.
 * @returns {PublicApi} Snapshot without timestamps or absolute paths.
 */
export function buildPublicApi(root) {
    const ui = join(root, 'packages/ui');
    const entries = listSourceFiles(ui).filter(
        (path) =>
            path.endsWith(sep + 'index.ts') ||
            isFormEditorEntry(relative(ui, path).split(sep).join('/')) ||
            path === join(ui, 'utils/local-search.ts') ||
            path === join(ui, 'components/input/input.directive.ts'),
    );
    if (!entries.length) throw new Error('No public entry points found in ' + ui);
    const program = createProgram(root, entries);
    const checker = program.getTypeChecker();
    /** @type {PublicApi} */
    const snapshot = {};
    for (const path of entries) {
        const source = program.getSourceFile(path);
        const module = source && checker.getSymbolAtLocation(source);
        if (!module) throw new Error('Could not read module ' + path);
        /** @type {Set<string>} */
        const lines = new Set();
        for (const exported of checker.getExportsOfModule(module)) {
            const name = exported.getName();
            const symbol =
                exported.flags & ts.SymbolFlags.Alias
                    ? checker.getAliasedSymbol(exported)
                    : exported;
            lines.add(`${name} ${symbolKind(symbol)}`);
            for (const declaration of symbol.declarations ?? []) {
                if (ts.isClassDeclaration(declaration)) {
                    angularBindings(declaration, name, checker, lines);
                }
            }
        }
        const key = '@ui/' + relative(ui, path).split(sep).join('/');
        snapshot[key.replace(/\/index\.ts$|\.ts$/, '')] = [...lines].sort();
    }
    return snapshot;
}

/**
 * Compares snapshots in stable order. Report a rename as one removal and one addition without
 * guessing which symbols match.
 * @param {PublicApi} before Baseline contract.
 * @param {PublicApi} after Current contract.
 * @returns {string[]} Changes by entry point.
 */
export function comparePublicApi(before, after) {
    const entries = new Set([...Object.keys(before), ...Object.keys(after)]);
    const changes = [];
    for (const entry of [...entries].sort()) {
        const previous = new Set(before[entry] ?? []);
        const current = new Set(after[entry] ?? []);
        if (!previous.size && !current.size) {
            if (!Object.hasOwn(before, entry)) changes.push('+ ' + entry);
            if (!Object.hasOwn(after, entry)) changes.push('- ' + entry);
        }
        for (const line of [...previous].sort()) {
            if (!current.has(line)) changes.push(`- ${entry} ${line}`);
        }
        for (const line of [...current].sort()) {
            if (!previous.has(line)) changes.push(`+ ${entry} ${line}`);
        }
    }
    return changes;
}

/**
 * Rejects malformed JSON data and duplicate entries.
 * @param {string} path Absolute baseline path.
 * @returns {PublicApi} Validated baseline entries.
 */
function readSnapshot(path) {
    if (!existsSync(path)) throw new Error('Missing snapshot ' + path);
    const data = requireObject(JSON.parse(readFileSync(path, 'utf8')), path);
    /** @type {PublicApi} */
    const snapshot = {};
    for (const [entry, lines] of Object.entries(data)) {
        if (
            !entry.startsWith('@ui') ||
            !Array.isArray(lines) ||
            !lines.every((line) => typeof line === 'string') ||
            new Set(lines).size !== lines.length
        ) {
            throw new Error('Invalid snapshot for entry point ' + entry);
        }
        snapshot[entry] = lines;
    }
    return snapshot;
}

/**
 * Writes a baseline only on explicit request. A separate baseline allows comparison with the main
 * branch after the local snapshot changes.
 * @param {string} root Workspace root.
 * @param {string} mode One of --write, --check, or --diff.
 * @param {string} [baseline] Optional external baseline.
 * @returns {string[]} Differences, or an empty list after writing.
 */
export function runPublicApi(root, mode, baseline) {
    const path = join(root, snapshotPath);
    if (mode === '--write' && !baseline) {
        const contents = JSON.stringify(buildPublicApi(root), null, 2) + '\n';
        emitGeneratedFile(path, contents, false, 'node tools/public-api.mjs --write');
        return [];
    }
    if (mode !== '--check' && mode !== '--diff') {
        throw new Error(
            'Usage: node tools/public-api.mjs --write | --check [baseline] | --diff [baseline]',
        );
    }
    const before = readSnapshot(baseline ? resolve(baseline) : path);
    return comparePublicApi(before, buildPublicApi(root));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
    const root = dirname(dirname(fileURLToPath(import.meta.url)));
    const [, , mode = '--check', baseline] = process.argv;
    try {
        if (process.argv.length > 4) throw new Error('Too many arguments.');
        const changes = runPublicApi(root, mode, baseline);
        if (changes.length) {
            process.stdout.write(changes.join('\n') + '\n');
            if (mode === '--check') {
                process.stderr.write(
                    'For intentional changes, update the baseline with node tools/public-api.mjs --write.\n',
                );
                process.exitCode = 1;
            }
        } else if (mode === '--write') {
            process.stdout.write('Updated snapshot ' + snapshotPath + '\n');
        } else {
            process.stdout.write('Public UI names and bindings match the baseline.\n');
        }
    } catch (error) {
        process.stderr.write((error instanceof Error ? error.message : String(error)) + '\n');
        process.exitCode = 1;
    }
}

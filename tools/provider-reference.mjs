// @ts-check
import { join, relative, sep } from 'node:path';
import ts from 'typescript';
import { isFormEditorEntry } from './source-files.mjs';
import { DEFAULT_UI_THEME_CONFIG } from '../packages/ui/core/theme/theme.config.ts';

/**
 * Read a single documentation tag without leaking compiler display parts into the browser bundle.
 * @param {ts.Symbol} symbol Public function or property from the library.
 * @param {string} name JSDoc tag name without its leading at sign.
 * @returns {string} Tag text or an empty string when absent.
 */
function tag(symbol, name) {
    return ts.displayPartsToString(symbol.getJsDocTags().find((item) => item.name === name)?.text);
}

/**
 * Keep the public alias in the signature and expose its string choices alongside the option.
 * Preserve nullable types and ignore the implicit undefined of an optional property.
 * Print multiline callback types as one signature. A raw source slice includes indentation
 * and a trailing comma that cannot survive an inline HTML to Markdown conversion.
 * @param {ts.TypeChecker} checker Compiler that owns the declaration.
 * @param {ts.PropertySignature} declaration Original option, including mapped Partial properties.
 * @returns {string} Type description suitable for plain text and Markdown.
 */
function optionType(checker, declaration) {
    const source = declaration.type;
    if (!source) throw new Error('Missing type on ' + declaration.getText());
    const type = checker.getTypeFromTypeNode(source);
    if (
        type.isUnion() &&
        type.types.every((part) => part.isStringLiteral() || part.flags & ts.TypeFlags.Undefined)
    ) {
        return type.types
            .filter((part) => part.isStringLiteral())
            .map((part) => checker.typeToString(part))
            .join(' | ');
    }
    if (ts.isFunctionTypeNode(source) && source.getText().includes('\n')) {
        const printer = ts.createPrinter({ removeComments: true });
        return printer.printNode(ts.EmitHint.Unspecified, source, declaration.getSourceFile());
    }
    return source.getText();
}

/**
 * Follow object parameters into library interfaces, skipping Angular signals and open record maps.
 * Theme settings have a concrete source of defaults, so changes to the config flow into this guide.
 * @param {ts.TypeChecker} checker Compiler for the documentation build.
 * @param {ts.Type} type Type of a public parameter or the theme configuration.
 * @param {string} [prefix] Path from the options object to a nested setting.
 * @returns {{name: string, type: string, description: string, fallback: string}[]} Documented settings.
 */
function settings(checker, type, prefix = '') {
    const rows = [];
    for (const candidate of type.isUnion() ? type.types : [type]) {
        for (const member of candidate.getProperties()) {
            const declaration = member.declarations?.find(ts.isPropertySignature);
            if (!declaration || !declaration.getSourceFile().fileName.includes('/packages/ui/'))
                continue;
            const name = prefix + member.name;
            const description = ts.displayPartsToString(member.getDocumentationComment(checker));
            const fallback =
                prefix === 'config.'
                    ? JSON.stringify(Reflect.get(DEFAULT_UI_THEME_CONFIG, member.name))
                    : tag(member, 'defaultValue');
            if (!fallback || !description)
                throw new Error('Document the provider option ' + name + ' and its default.');
            rows.push({ name, type: optionType(checker, declaration), description, fallback });
            if (member.name === 'config' && !prefix) {
                rows.push(...settings(checker, checker.getTypeAtLocation(declaration), 'config.'));
            }
        }
    }
    return rows;
}

/**
 * Extract the same object literals injected by the preview. Keep the native adapter import
 * local to profiles that actually install a host.
 * @param {ts.Program} program Documentation build with the live page sources.
 * @param {string} root Repository root.
 * @returns {{name: string, code: string}[]} Standalone provider lists ready to copy.
 */
function profileExamples(program, root) {
    const file = program.getSourceFile(join(root, 'apps/app/src/app/demo/provider-profiles.ts'));
    const declaration = file?.statements
        .filter(ts.isVariableStatement)
        .flatMap((node) => [...node.declarationList.declarations])
        .find((item) => item.name.getText() === 'PROVIDER_PROFILES');
    const source = declaration?.initializer;
    if (
        !source ||
        !ts.isSatisfiesExpression(source) ||
        !ts.isObjectLiteralExpression(source.expression)
    ) {
        throw new Error('Expected typed PROVIDER_PROFILES literals.');
    }
    return source.expression.properties.map((property) => {
        if (
            !ts.isPropertyAssignment(property) ||
            !ts.isObjectLiteralExpression(property.initializer)
        ) {
            throw new Error('Expected a profile object literal.');
        }
        const name = property.name.getText();
        const options = property.initializer;
        const imports = ["import { provideUi } from '@ui/components/drawer';"];
        if (options.properties.some((item) => item.name?.getText() === 'host')) {
            imports.push("import { webViewHost } from '@ui/integrations/mobile-host';");
        }
        const code =
            imports.join('\n') +
            `\n\nexport const providers = [\n    provideUi(${options.getText()}),\n];`;
        return { name, code };
    });
}

/**
 * Discover provider functions through the same entry points used by installed consumers.
 * Include lazy form editors with their full import paths. Internal DI helpers must stay out of both the search results and the copyable imports.
 * @param {ts.Program} program Existing documentation program with resolved public re-exports.
 * @param {string} root Absolute repository directory.
 * @returns {{source: string, markdown: string}} Lazy page data and its repository reference.
 */
export function providerReference(program, root) {
    const checker = program.getTypeChecker();
    const providers = [];
    for (const file of program.getSourceFiles()) {
        const path = relative(join(root, 'packages/ui'), file.fileName).split(sep).join('/');
        if (
            !/^(?:(?:components|core|integrations)\/[^/]+|utils)\/index\.ts$/.test(path) &&
            !isFormEditorEntry(path)
        ) continue;
        const module = checker.getSymbolAtLocation(file);
        if (!module) continue;
        for (const entry of checker.getExportsOfModule(module)) {
            const name = entry.name;
            if (!/^provide[A-Z]/.test(name)) continue;
            const symbol =
                entry.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(entry) : entry;
            const fn = symbol.valueDeclaration;
            if (!fn || !ts.isFunctionDeclaration(fn)) continue;
            const call = tag(symbol, 'example') || (fn.parameters.length === 0 ? name + '()' : '');
            if (!call || !fn.type) throw new Error('Add a typed provider example for ' + name);
            const source = '@ui/' + path.replace(/(?:\/index)?\.ts$/, '');
            const parameters = fn.parameters.map((parameter) => parameter.getText()).join(', ');
            providers.push({
                name,
                description: ts.displayPartsToString(symbol.getDocumentationComment(checker)),
                signature: name + '(' + parameters + '): ' + fn.type.getText(),
                parameters: ts
                    .getJSDocTags(fn)
                    .filter(ts.isJSDocParameterTag)
                    .map((item) => ({
                        name: item.name.getText(),
                        description: ts.getTextOfJSDocComment(item.comment) ?? '',
                    })),
                options: fn.parameters.flatMap((parameter) =>
                    settings(checker, checker.getTypeAtLocation(parameter)),
                ),
                code: `import { ${name} } from '${source}';\n\nexport const providers = [\n    ${call},\n];`,
            });
        }
    }
    providers.sort((left, right) => left.name.localeCompare(right.name, 'en'));
    const profiles = profileExamples(program, root);
    const source = [
        '// Generated from public provider exports by tools/build-docs.mjs.',
        'export const PROVIDERS = ' + JSON.stringify(providers, null, 4) + ' as const;',
        '',
        'export const PROFILE_EXAMPLES = ' + JSON.stringify(profiles, null, 4) + ' as const;',
        '',
    ].join('\n');
    const markdown =
        [
            '# Providers & Configuration',
            '<!-- Generated by tools/build-docs.mjs from provider declarations and live examples. -->',
            'Start with [application setup](adaptive-controls.md#install-and-enable) and [local overrides](angular-configuration.md#choose-defaults-for-a-feature). Open `/docs/providers` in the showcase to try the same Select with each profile.',
            '## Profiles',
            'Choose one example for your Angular providers array. For automatic placement across devices, register `provideUi()` without overrides. The WebView example requires the optional `@iex-ui/mobile-host` item.',
            ...profiles.flatMap(({ name, code }) => ['### ' + name, '```ts\n' + code + '\n```']),
            '## Provider reference',
            'Defaults apply when no ancestor overrides the setting. Register `provideTheme()` at application startup. Use either SDK entry point on the application or a lazy route.',
            ...providers.flatMap((provider) => [
                '### ' + provider.name,
                '`' + provider.signature + '`',
                provider.description,
                ...provider.parameters.map(
                    ({ name, description }) => '`' + name + '` — ' + description,
                ),
                '```ts\n' + provider.code + '\n```',
                provider.options
                    .map(
                        ({ name, type, description, fallback }) =>
                            '- `' +
                            name +
                            '` (`' +
                            type +
                            '`) — ' +
                            description +
                            ' Default · `' +
                            fallback +
                            '`',
                    )
                    .join('\n'),
            ]),
        ]
            .filter(Boolean)
            .join('\n\n') + '\n';
    return { source, markdown };
}

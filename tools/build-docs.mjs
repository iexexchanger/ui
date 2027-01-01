// @ts-check
import { existsSync, readdirSync, readFileSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { format } from 'prettier';
import { UI_CLI_ONCE, UI_MANAGERS } from '../apps/app/src/app/demo/cli-package.ts';
import { providerReference } from './provider-reference.mjs';
import { discoveryFor } from './catalog-metadata.mjs';
import { emitGeneratedFile } from './generation.mjs';
import { componentCapabilities, renderCapabilities } from './component-capabilities.mjs';
import { readKeyboardKeys } from './component-keyboard.mjs';
import {
    angularMetadata,
    componentContract,
    componentProperties,
    isInternalComponent,
    objectProperty,
} from './component-api.mjs';
import {
    createDocumentationProgram,
    familySourceFiles,
    previewCodeSource,
    readExampleCards,
    readDefaultValue,
    readPreviewTemplates,
} from './demo-documentation.mjs';

/** @typedef {import('../apps/app/src/app/component-reference.types').ComponentReference} ComponentReference */
/** @typedef {import('../apps/app/src/app/component-reference.types').ComponentMemberReference} MemberReference */
/** @typedef {import('../apps/app/src/app/component-reference.types').ComponentPartReference} PartReference */
/**
 * @typedef {object} ExampleCard
 * @property {string} route Route that renders the live example.
 * @property {string} source Component file that owns the state and event handlers.
 * @property {string} template Original markup for the example card.
 */

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const checkOnly = process.argv.includes('--check');
/** @type {import('prettier').Options} */
const exampleFormatting = JSON.parse(readFileSync(join(root, '.prettierrc.json'), 'utf8'));
const translations = JSON.parse(
    readFileSync(join(root, 'apps/app/src/locale/messages.en.json'), 'utf8'),
).translations;
/**
 * Loads the library configuration before inspecting public entry points.
 * @returns {ts.Program} Program with the project's TypeScript settings and import mappings.
 * @throws {Error} If the configuration is invalid. Never generate an empty reference on failure.
 */
function loadDocumentationProgram() {
    const configPath = join(root, 'tsconfig.lib.json');
    const config = ts.readConfigFile(configPath, ts.sys.readFile);
    if (config.error) {
        throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
    }

    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
    if (parsed.errors.length > 0) {
        throw new Error(
            parsed.errors
                .map((error) => ts.flattenDiagnosticMessageText(error.messageText, '\n'))
                .join('\n'),
        );
    }

    return createDocumentationProgram(root, parsed.fileNames, parsed.options);
}

/**
 * @param {ts.Expression} expression Factory for a signal input, model, or output.
 * @returns {MemberReference['kind'] | null}
 */
function memberKind(expression) {
    const factory = ts.isIdentifier(expression)
        ? expression
        : ts.isPropertyAccessExpression(expression) && expression.name.text === 'required'
          ? expression.expression
          : null;
    if (!factory || !ts.isIdentifier(factory)) {
        return null;
    }

    const name = factory.text;
    return name === 'input' || name === 'model' || name === 'output' ? name : null;
}

/**
 * Documents declared and inherited signal bindings. Ask the compiler for the type and read aliases
 * and defaults from the declaring field, even across families. An override replaces the inherited
 * binding.
 * @param {ts.ClassDeclaration} declaration Class with signal fields.
 * @param {ts.TypeChecker} checker TypeScript type checker.
 * @returns {MemberReference[]}
 */
function readMembers(declaration, checker) {
    /** @type {MemberReference[]} */
    const members = [];
    for (const member of componentProperties(declaration, checker)) {
        if (
            !ts.isPropertyDeclaration(member) ||
            !member.initializer ||
            !ts.isCallExpression(member.initializer)
        ) {
            continue;
        }
        const kind = memberKind(member.initializer.expression);
        if (kind === null) {
            continue;
        }

        const memberSource = member.getSourceFile();
        const propertyName = member.name.getText(memberSource);
        const options = member.initializer.arguments.find(ts.isObjectLiteralExpression);
        const alias = options ? objectProperty(options, 'alias') : undefined;
        const symbol = checker.getSymbolAtLocation(member.name);
        const memberType = checker.getTypeAtLocation(member);
        // Let the compiler resolve the public type parameter. This keeps commas in nested generics
        // and unions from breaking displayed signatures.
        const valueType =
            memberType.aliasTypeArguments?.[0] ??
            checker.getTypeArguments(/** @type {ts.TypeReference} */ (memberType))[0];
        members.push({
            name: propertyName,
            binding: alias && ts.isStringLiteralLike(alias) ? alias.text : propertyName,
            kind,
            type: checker.typeToString(memberType, member, ts.TypeFormatFlags.NoTruncation),
            valueType: checker.typeToString(
                valueType ?? memberType,
                member,
                ts.TypeFormatFlags.NoTruncation,
            ),
            defaultValue: readDefaultValue(member.initializer, kind, translations),
            declaration: member.initializer.getText(memberSource),
            description: symbol
                ? ts.displayPartsToString(symbol.getDocumentationComment(checker))
                : '',
        });
    }

    return members;
}

/**
 * @param {readonly ts.SourceFile[]} files Source files for one component family.
 * @param {ts.TypeChecker} checker TypeScript type checker.
 * @returns {PartReference[]}
 */
function readParts(files, checker) {
    /** @type {PartReference[]} */
    const parts = [];
    for (const file of files) {
        for (const declaration of file.statements) {
            if (
                !ts.isClassDeclaration(declaration) ||
                !declaration.name ||
                isInternalComponent(declaration)
            ) {
                continue;
            }
            const metadata = angularMetadata(declaration);
            const selector = metadata ? objectProperty(metadata, 'selector') : undefined;
            if (!selector || !ts.isStringLiteralLike(selector)) {
                continue;
            }

            parts.push({
                name: declaration.name.text,
                selector: selector.text,
                source: relative(root, file.fileName).replaceAll('\\', '/'),
                members: readMembers(declaration, checker),
            });
        }
    }

    return parts;
}

/**
 * Finds templates and entry points by following the components that render each example. The card,
 * description, and code view share one source. Reject cycles before generating assets.
 * @returns {ExampleCard[]}
 */
function readExamples() {
    /** @type {Map<string, {template: string, source: string, fileName: string}>} */
    const templates = new Map();
    // Scan subdirectories too. Otherwise extracted examples such as Toggle Group point to their
    // entire parent section.
    const files = ['apps/app/src/app/pages', 'apps/app/src/app/demo/examples']
        .flatMap((directory) =>
            readdirSync(join(root, directory), { recursive: true }).flatMap((name) =>
                typeof name === 'string' && name.endsWith('.component.ts')
                    ? [`${directory}/${name}`]
                    : [],
            ),
        )
        .sort();
    for (const sourcePath of files) {
        const fileName = sourcePath.replace(/^apps\/app\/src\/app\/(?:pages|demo\/examples)\//, '');
        const source = ts.createSourceFile(
            sourcePath,
            readFileSync(join(root, sourcePath), 'utf8'),
            ts.ScriptTarget.Latest,
            true,
        );
        for (const declaration of source.statements) {
            if (!ts.isClassDeclaration(declaration)) {
                continue;
            }
            const metadata = angularMetadata(declaration);
            const template = metadata ? objectProperty(metadata, 'template') : undefined;
            const selector = metadata ? objectProperty(metadata, 'selector') : undefined;
            if (
                template &&
                ts.isStringLiteralLike(template) &&
                selector &&
                ts.isStringLiteralLike(selector)
            ) {
                templates.set(selector.text, {
                    template: template.text,
                    source: sourcePath,
                    fileName,
                });
            }
        }
    }

    return readExampleCards(templates);
}

/**
 * Match the attribute in selectors such as label[uiLabel]. A native label alone is insufficient.
 * Require a name boundary to distinguish ui-toggle from ui-toggle-group.
 * @param {readonly PartReference[]} parts Parts of the component family.
 * @param {ExampleCard} example Example card to check.
 * @returns {boolean}
 */
function usesFamily(parts, example) {
    return parts.some((part) =>
        part.selector.split(',').some((selector) => {
            const attributes = [...selector.matchAll(/\[([^\]=]+)(?:=[^\]]+)?\]/g)].map(
                (match) => match[1],
            );
            const names = attributes.length > 0 ? attributes : [selector.trim()];
            return names.some((name) => {
                const escaped = name?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                return (
                    escaped !== undefined &&
                    new RegExp(`(?:<|\\s|\\[)${escaped}(?=[\\s=>/\\]])`).test(example.template)
                );
            });
        }),
    );
}

/**
 * @param {string} text Contents of a Markdown table cell.
 * @returns {string}
 */
function tableCell(text) {
    return text
        .replaceAll('\n', ' ')
        .replaceAll('|', '\\|')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;');
}

/**
 * Builds the Markdown reference from the same declarations and live examples as the gallery.
 * Use the gallery launchers so that downloaded references and MCP resources stay current.
 * Link every part to its source, including directives that expose no signal bindings.
 * @param {ComponentReference & { title: string }} doc Public component family and display title.
 * @param {string} example Formatted Angular template for the live example.
 * @returns {string} Markdown page with links relative to docs/components.
 */
function renderMarkdown(doc, example) {
    const anatomy = doc.parts.map(
        (part) => `- \`${part.selector}\` → [\`${part.name}\`](../../${part.source})`,
    );
    const api = doc.parts
        .filter((part) => part.members.length > 0)
        .map((part) => {
            const rows = part.members.map((member) =>
                [member.binding, member.kind, member.type, member.description]
                    .map(tableCell)
                    .join(' | '),
            );
            return [
                `### ${part.name}`,
                '',
                '| Binding | Kind | Type | Description |',
                '| --- | --- | --- | --- |',
                ...rows.map((row) => `| ${row} |`),
            ].join('\n');
        });

    return [
        `# ${doc.title}`,
        '',
        discoveryFor(doc.name).description,
        '',
        '## Installation',
        '',
        'In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.',
        '',
        '| Manager | Add the component | Install dependencies |',
        '| --- | --- | --- |',
        ...UI_MANAGERS.map(
            (manager) =>
                `| ${manager} | \`${UI_CLI_ONCE[manager]} add ${doc.name}\` | \`${manager} install\` |`,
        ),
        '',
        `Import from \`@ui/components/${doc.name}\`.`,
        '',
        '## Anatomy',
        '',
        ...anatomy,
        '',
        ...(api.length ? ['## API', '', api.join('\n\n'), ''] : []),
        '## Keyboard interaction',
        '',
        doc.keys.length
            ? `Keys handled by this component family include ${doc.keys.map((key) => `\`${key}\``).join(', ')}.`
            : 'No custom key handlers were detected. Keyboard behavior depends on the underlying controls.',
        '',
        '## Example',
        '',
        `Open \`/${doc.exampleRoute}\` in the gallery to try this example. ` +
            `See the [Angular source](../../${doc.exampleSource}) for imports, state, and event handlers.`,
        '',
        '```html',
        example,
        '```',
        '',
    ].join('\n');
}

/**
 * Keep source declarations and developer comments in Markdown. The gallery omits those fields from
 * the API tables it downloads.
 * @param {ComponentReference} doc Full reference extracted from the sources.
 * @returns {import('../apps/app/src/app/component-reference.types').DemoComponentReference}
 */
function demoReference(doc) {
    return {
        name: doc.name,
        keys: doc.keys,
        example: doc.example,
        preview: doc.preview,
        parts: doc.parts.map((part) => ({
            name: part.name,
            selector: part.selector,
            members: part.members.map((member) => ({
                name: member.name,
                binding: member.binding,
                kind: member.kind,
                valueType: member.valueType,
                defaultValue: member.defaultValue,
            })),
        })),
    };
}

const program = loadDocumentationProgram();
const checker = program.getTypeChecker();
const sharedActivation = program.getSourceFile(join(root, 'packages/ui/utils/activation.ts'));
const dropdownKeyboard = program.getSourceFile(
    join(root, 'packages/ui/components/dropdown-menu/dropdown-menu-keyboard.ts'),
);
const examples = readExamples();
// Read each snippet from its live template. Sort the results so repeated runs produce identical
// references.
const previewRoot = join(root, 'apps/app/src/app/demo/previews');
const previewSuffix = '-preview.component.html';
const previews = readPreviewTemplates(
    readdirSync(previewRoot)
        .filter((file) => file.endsWith(previewSuffix))
        .sort()
        .map((file) => [
            file.slice(0, -previewSuffix.length),
            readFileSync(join(previewRoot, file), 'utf8'),
        ]),
);
const sourceFiles = program.getSourceFiles().filter((file) => !file.isDeclarationFile);
const families = readdirSync(join(root, 'packages/ui/components'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
/** @type {Map<string, ReturnType<typeof componentCapabilities>>} */
const capabilities = new Map();
const docs = families.map((name) => {
    const files = familySourceFiles(sourceFiles, join(root, 'packages/ui/components', name));
    const parts = readParts(files, checker);
    const entry = program.getSourceFile(join(root, 'packages/ui/components', name, 'index.ts'));
    if (!entry) throw new Error('Missing public entry point for ' + name);
    const appearance = componentContract(entry, checker);
    capabilities.set(name, componentCapabilities(files));
    const card = examples.find((entry) =>
        entry.template.includes(`packageName="@ui/components/${name}"`),
    );
    const example = card ?? examples.find((entry) => usesFamily(parts, entry));
    if (parts.length === 0 || !example) {
        throw new Error(`Missing public components or a runnable example for ${name}.`);
    }

    const opening = card?.template.match(/^<iex-example-card\b[^>]*>/)?.[0] ?? '';
    if (!opening.includes('description="')) {
        throw new Error(`Missing an example card with a description for ${name}.`);
    }

    return {
        name,
        appearance,
        title: opening.match(/\btitle="([^"]*)"/)?.[1] ?? name,
        description: opening.match(/\bdescription="([^"]*)"/)?.[1] ?? '',
        parts,
        keys: readKeyboardKeys(
            files,
            checker,
            sharedActivation,
            name === 'context-menu' ? dropdownKeyboard : undefined,
        ),
        exampleRoute: example.route,
        exampleSource: example.source,
        example: example.template
            .replace(/^<iex-example-card\b[^>]*>/, '')
            .replace(/<\/iex-example-card>$/, '')
            .trim(),
        preview: previews.get(name) ?? null,
    };
});
/** @type {Map<string, string>} */
const outputs = new Map();
const providerDocs = providerReference(program, root);
outputs.set('apps/app/src/app/provider-reference.generated.ts', providerDocs.source);
outputs.set('docs/providers.md', providerDocs.markdown);
/** @type {Map<string, string>} */
const sourceAssets = new Map();
/** @type {Map<string, string>} */
const referenceAssets = new Map();
/** @param {string} contents Static asset contents. */
const revision = (contents) => createHash('sha256').update(contents).digest('hex').slice(0, 16);

// Prepare every result before writing so a parse error cannot leave a partial catalog. Content
// hashes keep older HTML from loading another release's data.
for (const doc of docs) {
    const reference = `${JSON.stringify(demoReference(doc), null, 2)}\n`;
    const referencePath = `reference/${doc.name}.${revision(reference)}.json`;
    outputs.set(`apps/app/public/${referencePath}`, reference);
    referenceAssets.set(doc.name, referencePath);
    const example = await format(doc.example, { ...exampleFormatting, parser: 'angular' });
    outputs.set(`docs/components/${doc.name}.md`, renderMarkdown(doc, example.trimEnd()));
    const source = previewCodeSource(doc);
    if (!sourceAssets.has(source)) {
        const exampleFile = ts.createSourceFile(
            source,
            readFileSync(join(root, source), 'utf8'),
            ts.ScriptTarget.Latest,
            true,
        );
        const printed = ts.createPrinter({ removeComments: true }).printFile(exampleFile);
        // Format public TypeScript examples like the source. Keep long imports readable.
        const code = await format(printed, { ...exampleFormatting, parser: 'typescript' });
        const name = source.split('/').at(-1)?.replace('.component.ts', '') ?? doc.name;
        const path = `examples/${name}.${revision(code)}.txt`;
        outputs.set(`apps/app/public/${path}`, code);
        sourceAssets.set(source, path);
    }
}

// The shell needs only a compact catalog. Load the full API for the selected page and store shared
// example sources just once.
const catalog = docs.map((doc) => {
    const referenceAsset = referenceAssets.get(doc.name);
    const sourceAsset = sourceAssets.get(previewCodeSource(doc));
    if (!referenceAsset || !sourceAsset) {
        throw new Error(`Missing example asset for ${doc.name}.`);
    }
    return {
        name: doc.name,
        title: doc.title,
        description: doc.description,
        selectors: [
            ...new Set(
                doc.parts.flatMap((part) =>
                    part.selector.split(',').map((selector) => selector.trim()),
                ),
            ),
        ],
        aliases: discoveryFor(doc.name).aliases,
        alternatives: discoveryFor(doc.name).alternatives,
        section: doc.exampleRoute,
        parts: doc.parts.length,
        referenceAsset,
        sourceAsset,
    };
});
// The home page needs only the count. Reading the array length there would pull descriptions,
// selectors, and paths into the initial bundle.
outputs.set(
    'apps/app/src/app/component-count.generated.ts',
    [
        '// Generated from live examples by tools/build-docs.mjs.',
        `export const COMPONENT_COUNT = ${catalog.length};`,
        '',
    ].join('\n'),
);
outputs.set(
    'apps/app/src/app/component-catalog.generated.ts',
    [
        '// Generated from live examples by tools/build-docs.mjs.',
        "import type { ComponentCatalogEntry } from './demo/catalog';",
        `export const COMPONENT_CATALOG: readonly ComponentCatalogEntry[] = ${JSON.stringify(catalog, null, 2)};`,
        '',
    ].join('\n'),
);
outputs.set(
    'apps/app/src/app/component-capabilities.generated.ts',
    renderCapabilities(capabilities),
);
// Keep the complete machine-readable manifest out of the initial showcase bundle.
const contracts = docs.map((doc) => ({
    name: doc.name,
    ...doc.appearance,
    projection: capabilities.get(doc.name)?.slots ?? [],
    models: doc.parts.flatMap((part) =>
        part.members
            .filter((member) => member.kind === 'model')
            .map((member) => ({
                owner: part.name,
                binding: member.binding,
                change: member.binding + 'Change',
                initial: member.defaultValue,
                type: member.valueType,
                behavior: member.description,
            })),
    ),
}));
outputs.set(
    'docs/component-contracts.json',
    JSON.stringify({ schemaVersion: 1, components: contracts }, null, 2) + '\n',
);
for (const [path, contents] of outputs) {
    emitGeneratedFile(join(root, path), contents, checkOnly, 'pnpm run docs:build');
}
// Clean up only assets owned by this generator. Leave fonts and other public files alone. In check
// mode, report stale files without writing.
for (const directory of ['examples', 'reference']) {
    const path = `apps/app/public/${directory}`;
    if (!existsSync(join(root, path))) {
        continue;
    }
    for (const name of readdirSync(join(root, path))) {
        const hashedAsset =
            directory === 'examples'
                ? /^[a-z][a-z0-9-]*\.[a-f0-9]{16}\.txt$/.test(name)
                : /^[a-z][a-z0-9-]*\.[a-f0-9]{16}\.json$/.test(name);
        if (!hashedAsset) {
            continue;
        }
        const asset = `${path}/${name}`;
        if (outputs.has(asset)) {
            continue;
        }
        if (checkOnly) {
            throw new Error(`Stale asset ${asset}. Run pnpm run docs:build.`);
        }
        unlinkSync(join(root, asset));
    }
}

const partCount = docs.reduce((count, doc) => count + doc.parts.length, 0);
process.stdout.write(
    `${checkOnly ? 'Verified' : 'Generated'} the reference for ${docs.length} component families and ${partCount} parts.\n`,
);

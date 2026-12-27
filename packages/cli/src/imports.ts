import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { DEFAULT_IMPORT_PREFIX } from '@iexexchanger/iex-ui-schema';
import type * as TypeScript from 'typescript';
import type { InstallOperation } from './registry.js';
import { formatRelativeImport, relativePosix } from './fs.js';
import { usesControlSymbols, type InstallationOptions } from './optional-assets.js';

const require = createRequire(import.meta.url);
const registryRootPrefix = DEFAULT_IMPORT_PREFIX + '/';
type TypeScriptApi = typeof TypeScript;

/**
 * Stores the literal's value and offsets without retaining the syntax tree. A star export can
 * disappear completely when an application opts out of its optional implementation.
 */
interface ModuleReference {
    readonly start: number;
    readonly end: number;
    readonly specifier: string;
    readonly starExport?: { readonly start: number; readonly end: number };
}

/** Caches references by exact source text for one registry validation run. */
export type ModuleReferenceCache = Map<string, readonly ModuleReference[]>;

/**
 * Extract the module operand without interpreting code. An unresolved call still has an
 * operand for inventory reporting, while installers and migrations require a literal.
 */
export function moduleOperand(
    ts: TypeScriptApi,
    node: TypeScript.Node,
): TypeScript.Node | undefined {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return node.moduleSpecifier;
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
        return node.argument.literal;
    if (ts.isExternalModuleReference(node)) return node.expression;
    if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
            (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
        return node.arguments[0] ?? node.expression;
    }
    return undefined;
}

/**
 * Visit only module references. Comments, templateUrl values, and unrelated strings can look like
 * imports. Match the publisher's canonical prefix regardless of the consumer's import settings.
 */
function collectModuleReferences(sourcePath: string, sourceText: string): ModuleReference[] {
    const ts: TypeScriptApi = require('typescript');
    const source = ts.createSourceFile(sourcePath, sourceText, ts.ScriptTarget.Latest, true);
    const references: ModuleReference[] = [];

    /**
     * Collect local references in source order and the optional artwork dependency.
     */
    const visit = (node: TypeScript.Node): void => {
        const literal = moduleOperand(ts, node);

        if (
            literal &&
            ts.isStringLiteralLike(literal) &&
            (literal.text.startsWith('.') ||
                literal.text.startsWith(registryRootPrefix) ||
                literal.text === '@lucide/icons')
        ) {
            references.push({
                start: literal.getStart(source),
                end: literal.getEnd(),
                specifier: literal.text,
                ...(ts.isExportDeclaration(node) && !node.exportClause
                    ? { starExport: { start: node.getStart(source), end: node.getEnd() } }
                    : {}),
            });
        }
        ts.forEachChild(node, visit);
    };

    visit(source);
    return references;
}

/**
 * Resolve canonical and relative references only within planned files and their dependencies.
 */
function resolveInstalledTarget(
    specifier: string,
    sourcePath: string,
    rootDir: string,
    targets: ReadonlyMap<string, string>,
): string {
    const base = specifier.startsWith(registryRootPrefix)
        ? resolve(rootDir, 'packages/ui', specifier.slice(registryRootPrefix.length))
        : resolve(dirname(sourcePath), specifier);
    const candidates = [base, `${base}.ts`, resolve(base, 'index.ts'), resolve(base, 'public-api.ts')];
    const target = candidates.map((candidate) => targets.get(candidate)).find((candidate) => candidate !== undefined);
    if (!target) {
        throw new Error(`Unresolved registry import ${specifier} in ${sourcePath}.`);
    }

    return target;
}

/**
 * Keep installed imports relative so a new public prefix never invalidates source checksums.
 * Resolve registry and source paths from the same canonical checkout root, even through symlinks.
 * @param operations Files and destinations for one dependency tree.
 * @param rootDir Library checkout root.
 * @param referenceCache Source parse cache shared across the catalog. Resolve destinations
 *   separately for each dependency tree.
 * @param knownTargets Dependency targets already planned in this transaction. Blocks can reuse
 *   these without parsing their dependencies again.
 * @param options Optional assets selected for this installation. Published sources remain unchanged.
 */
export function rewriteInstalledImports(
    operations: readonly InstallOperation[],
    rootDir: string,
    referenceCache?: ModuleReferenceCache,
    knownTargets: ReadonlyMap<string, string> = new Map(),
    options: InstallationOptions = {},
): InstallOperation[] {
    if (!operations.some((operation) => operation.sourcePath.endsWith('.ts'))) {
        return [...operations];
    }

    const registryRoot = realpathSync(rootDir);
    const targets = new Map(knownTargets);
    for (const operation of operations) {
        targets.set(operation.sourcePath, operation.targetPath);
    }

    return operations.map((operation) => {
        if (!operation.sourcePath.endsWith('.ts')) {
            return operation;
        }

        const bytes = operation.contents;
        const sourceText = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('utf8');
        let references = referenceCache?.get(sourceText);
        if (!references) {
            references = collectModuleReferences(operation.sourcePath, sourceText);
            referenceCache?.set(sourceText, references);
        }

        const chunks: string[] = [];
        let cursor = 0;
        for (const { start, end, specifier, starExport } of references) {
            if (
                starExport &&
                options.naturalDates === false &&
                operation.itemName === 'date-picker' &&
                specifier === './natural-date'
            ) {
                chunks.push(sourceText.slice(cursor, starExport.start));
                cursor = starExport.end;
                continue;
            }
            const isLucide = specifier === '@lucide/icons';
            if (isLucide && !usesControlSymbols(options)) continue;
            const planned = isLucide ? registryRootPrefix + 'utils/control-symbols' : specifier;
            const target = resolveInstalledTarget(
                planned,
                operation.sourcePath,
                registryRoot,
                targets,
            );
            const relativePath = relativePosix(dirname(operation.targetPath), target).replace(
                /(?:\/index)?\.ts$/,
                '',
            );
            const installedSpecifier = formatRelativeImport(relativePath);
            if (installedSpecifier === specifier) {
                continue;
            }

            // Serialize the entire literal so quotes and line breaks in directory names produce
            // valid TypeScript.
            chunks.push(sourceText.slice(cursor, start), JSON.stringify(installedSpecifier));
            cursor = end;
        }

        if (chunks.length === 0) {
            return operation;
        }

        chunks.push(sourceText.slice(cursor));
        return { ...operation, contents: Buffer.from(chunks.join('')) };
    });
}

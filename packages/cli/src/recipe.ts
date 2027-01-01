import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import {
    parseThemeSource,
    serializeThemeSource,
    type IexUiConfig,
    type UiDesignProfile,
} from '@iexexchanger/iex-ui-schema';
import { blockWrites, prepareBlocks } from './blocks.js';
import { installRegistryItems, type CliContext, type CommandOptions } from './commands.js';
import { isRegistryVersion } from './compatibility.js';
import {
    assertRealPathInsideDirectory,
    assertSafeRelativePath,
    readJsonFile,
    relativePosix,
    type AtomicWrite,
} from './fs.js';
import { hashContents, type InstallationPlan } from './installation.js';
import {
    requireJsonObject,
    requireNonEmptyString,
    requireStringArray,
    requireStringRecord,
} from './json.js';
import {
    assertRegistryItemHash,
    loadConfig,
    loadRegistry,
    resolveRegistryItems,
    resolveRegistrySourcePath,
    type LoadedRegistry,
} from './registry.js';
import { applicationBuild } from './setup.js';
import { applicationStylesheet, replacePalette } from './theme.js';

/**
 * Pairs a complete design profile with the specific source revision selected in Create.
 * Block hashes cover the original template bytes before consumer import paths are applied.
 */
interface InstallationRecipe {
    readonly revision: string;
    readonly components: readonly string[];
    readonly blocks: Readonly<Record<string, string>>;
    readonly profile: UiDesignProfile;
}

/**
 * Verifies the identity exported by Create. Staging an archive may assign a new package version.
 * Restore only the exported version for this comparison and keep every file digest in scope.
 * A release that changes any entry needs a fresh recipe even when its version stays the same.
 */
function catalogRevision(value: unknown, loaded: LoadedRegistry): string {
    const catalog = requireJsonObject(value, 'Recipe catalog');
    const version = requireNonEmptyString(catalog['version'], 'Recipe catalog version');
    const revision = hashContents(JSON.stringify({ ...loaded.registry, version }));
    if (
        Object.keys(catalog).length !== 3 ||
        !isRegistryVersion(version) ||
        catalog['name'] !== loaded.registry.name ||
        catalog['revision'] !== revision
    ) {
        throw new Error(
            'Recipe catalog revision mismatch. Use the matching CLI version or archive.',
        );
    }
    return revision;
}

/**
 * Refuses unknown envelope fields and incompatible project-wide settings before planning
 * installations. The application retains ownership of aliases and its Angular build target.
 */
function readRecipe(
    target: string,
    config: IexUiConfig,
    loaded: LoadedRegistry,
): InstallationRecipe {
    const recipe = requireJsonObject(readJsonFile(target), 'Recipe');
    if (
        Object.keys(recipe).length !== 8 ||
        recipe['schemaVersion'] !== 1 ||
        (recipe['template'] !== 'angular-app' && recipe['template'] !== 'angular-workspace')
    ) {
        throw new Error('Expected a complete iEX UI installation recipe version 1.');
    }
    if (recipe['icons'] !== (config.icons ?? 'lucide')) {
        throw new Error('Recipe icons differ from the project. Review iex-ui.config.json.');
    }
    if (recipe['naturalDates'] !== (config.naturalDates ?? true)) {
        throw new Error('Recipe naturalDates differs from the project. Review iex-ui.config.json.');
    }
    const revision = catalogRevision(recipe['catalog'], loaded);
    const components = requireStringArray(recipe['components'], 'Recipe components');
    if (
        !components.length ||
        components.length !== new Set(components).size ||
        components.some(
            (name: string): boolean => loaded.itemByName.get(name)?.type !== 'registry:ui',
        )
    ) {
        throw new Error('Expected distinct component names from the selected registry.');
    }
    const blocks = requireStringRecord(recipe['blocks'], 'Recipe blocks');
    const profile = parseThemeSource(requireJsonObject(recipe['profile'], 'Recipe profile'));
    if (profile.schemaVersion !== 2) throw new Error('Expected a full version 2 profile.');
    return { revision, components, blocks, profile };
}

/**
 * Verifies the original bytes of each dependency before any optional asset transformations.
 * Read each shared file once. A stale local checkout must fail like a damaged archive.
 * @returns The catalog bound to the exact buffers that passed verification.
 */
function verifySources(
    loaded: LoadedRegistry,
    items: readonly string[],
    config: IexUiConfig,
): LoadedRegistry {
    const sources = new Map<string, Buffer>();
    for (const item of resolveRegistryItems(loaded, items, config)) {
        const original = loaded.itemByName.get(item.name);
        if (!original) throw new Error('Unknown recipe dependency ' + item.name);
        for (const file of original.files) {
            if (!sources.has(file.path)) {
                sources.set(
                    file.path,
                    readFileSync(resolveRegistrySourcePath(loaded.rootDir, file)),
                );
            }
        }
        assertRegistryItemHash(original, sources);
    }
    return { ...loaded, verifiedSources: sources };
}

/**
 * Plans both palette outputs as part of the source installation. A different editable profile
 * or a manual change between theme markers stops the entire transaction, including blocks.
 */
function profileWrites(
    context: CliContext,
    config: IexUiConfig,
    profile: UiDesignProfile,
    document: string,
): readonly AtomicWrite[] {
    const writes: AtomicWrite[] = [];
    const root = realpathSync(context.cwd);
    const path = resolve(root, 'iex-profile.json');
    const target = assertRealPathInsideDirectory(root, path);
    if (target !== path || (existsSync(target) && readFileSync(target, 'utf8') !== document)) {
        throw new Error('Local profile conflict. Save your existing iex-profile.json separately.');
    }
    if (!existsSync(target)) {
        context.stdout('create iex-profile.json');
        writes.push({ targetPath: target, contents: document });
    }

    const stylesheet = applicationStylesheet(context.cwd, config);
    const current = existsSync(stylesheet) ? readFileSync(stylesheet, 'utf8') : null;
    const { contents, conflict } = replacePalette(
        current ?? '',
        serializeThemeSource(profile, 'css'),
    );
    const relative = relativePosix(root, stylesheet);
    if (conflict) throw new Error('Local theme conflict in ' + relative + '.');
    if (current !== contents) {
        context.stdout((current === null ? 'create ' : 'update ') + relative);
        writes.push({
            targetPath: stylesheet,
            contents,
            ...(current === null ? {} : { mode: statSync(stylesheet).mode }),
        });
    }
    return writes;
}

/**
 * Previews a recipe from Create unless the user explicitly requests application. Reuses the
 * ordinary installer so package changes, merge bases, blocks, profile and CSS commit together.
 *
 * @param context Verified local catalog and initialized consumer application.
 * @param values Exactly one project-relative JSON file. Recipe data cannot redirect writes.
 * @param options Application, preview, project and report settings.
 * @throws When the workspace selection is ambiguous, the source or profile differs from
 * the recipe, or a local edit would be lost.
 */
export function runRecipe(
    context: CliContext,
    values: readonly string[],
    options: CommandOptions,
): void {
    const [file] = values;
    if (values.length !== 1 || !file?.endsWith('.json') || options.force) {
        throw new Error('Usage: recipe <file.json> [--dry-run | --apply] [--json]');
    }
    assertSafeRelativePath(file, 'Recipe file');
    const path = assertRealPathInsideDirectory(context.cwd, resolve(context.cwd, file));
    if (
        (options.project !== undefined || existsSync(resolve(context.cwd, 'angular.json'))) &&
        !applicationBuild(context.cwd, options.project)
    ) {
        throw new Error(
            'Select an Angular application with --project <name> in an Angular workspace.',
        );
    }
    const loaded = loadRegistry(context.rootDir);
    const config = loadConfig(context.cwd);
    const recipe = readRecipe(path, config, loaded);
    const blocks = Object.keys(recipe.blocks);
    const { items, operations } = prepareBlocks(context, blocks, config);
    for (const operation of operations) {
        if (hashContents(operation.contents) !== recipe.blocks[operation.itemName]) {
            throw new Error('Recipe block hash mismatch for ' + operation.itemName + '.');
        }
    }
    const names = [...new Set([...recipe.components, ...items])];
    const verified = verifySources(loaded, names, config);
    const messages: string[] = [];
    const target: CliContext = {
        ...context,
        stdout: (message: string): void => {
            messages.push(message);
        },
    };
    const document = serializeThemeSource(recipe.profile, 'json');
    const dryRun = !options.apply || options.dryRun;
    const flags: CommandOptions = { ...options, dryRun, saveBase: true };
    /**
     * Resolve block imports after the installer knows the final target of every component.
     * Defer all additional writes until the source plan has also passed its conflict checks.
     */
    function additionalWrites(plan: InstallationPlan): readonly AtomicWrite[] {
        return [
            ...profileWrites(target, config, recipe.profile, document),
            ...blockWrites(target, operations, plan, flags),
        ];
    }

    installRegistryItems(target, names, flags, 'add', {
        loaded: verified,
        config,
        planWrites: additionalWrites,
    });
    const report = {
        dryRun,
        revision: recipe.revision,
        components: recipe.components,
        blocks,
        profileDigest: hashContents(document),
        messages,
    };
    if (options.json) {
        context.stdout(JSON.stringify(report, null, 2));
        return;
    }
    context.stdout('Recipe ' + report.revision + '\n' + messages.join('\n'));
    if (dryRun) context.stdout('Preview only. Review the plan before running with --apply.');
}

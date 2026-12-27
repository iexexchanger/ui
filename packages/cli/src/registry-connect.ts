import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { Node } from 'typescript';
import { DEFAULT_IMPORT_PREFIX, type IexUiConfig } from '@iexexchanger/iex-ui-schema';
import type { CliContext, CommandOptions } from './commands.js';
import { isRegistryVersion, readDeclaredDependencies } from './compatibility.js';
import {
    assertRealPathInsideDirectory,
    readJsonFile,
    relativePosix,
    snapshotFile,
    writeFilesAtomically,
    type AtomicWrite,
    type FileSnapshot,
} from './fs.js';
import { requireJsonObject, type JsonObject } from './json.js';
import { usesControlSymbols } from './optional-assets.js';
import { loadConfig, REGISTRY_NAMESPACE } from './registry.js';
import { planRootImportPaths } from './setup.js';

const require = createRequire(import.meta.url);

/**
 * Accept a static item endpoint without requesting it. Limit plain HTTP to loopback previews
 * and never echo invalid input, since it may contain credentials intended for another client.
 */
function registryPattern(values: readonly string[]): string {
    const [pattern] = values;
    const invalid = new Error('Pass one HTTPS registry URL ending in /{name}.json.');
    if (
        !pattern ||
        values.length !== 1 ||
        !/^https?:\/\/(?!\/)[^\s\\?#{}@]+\/\{name\}\.json$/u.test(pattern)
    ) {
        throw invalid;
    }

    const endpoint = URL.parse(pattern);
    if (!endpoint) throw invalid;
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname);
    if (endpoint.protocol !== 'https:' && !local) throw invalid;
    return pattern;
}

/**
 * Reject duplicate keys before merging into the user's JSON. JSON.parse keeps only the
 * last occurrence, which could silently replace a registry or discard an alias.
 */
function readComponents(file: FileSnapshot): JsonObject {
    if (!file) return {};
    const text = file.contents.toString('utf8');
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch {
        throw new Error('Invalid JSON in components.json.');
    }
    const ts: typeof import('typescript') = require('typescript');

    /**
     * Compare decoded keys at each nesting level, including escaped property names.
     */
    function checkKeys(node: Node): void {
        if (ts.isObjectLiteralExpression(node)) {
            const keys = new Set<string>();
            for (const member of node.properties) {
                if (!ts.isPropertyAssignment(member) || !ts.isStringLiteral(member.name)) continue;
                const key = member.name.text;
                if (keys.has(key)) throw new Error('Duplicate key in components.json.');
                keys.add(key);
            }
        }
        ts.forEachChild(node, checkKeys);
    }

    checkKeys(ts.parseJsonText('components.json', text));
    return requireJsonObject(parsed, 'components.json');
}

/**
 * Keep the components.json aliases separate from the other fields so a preview can show only
 * managed import names. Use the app's configured prefix even when the registry name differs.
 */
function clientAliases(prefix: string): Record<string, string> {
    return {
        components: `${prefix}/components`,
        ui: `${prefix}/components`,
        utils: `${prefix}/utils`,
        lib: prefix,
        hooks: `${prefix}/hooks`,
    };
}

/**
 * Keep custom styles, unrelated aliases and private registry entries intact. Only fill missing
 * values. The iEX namespace and its Angular destinations must have a single unambiguous owner.
 */
function mergeComponents(
    current: JsonObject,
    aliases: Record<string, string>,
    stylesheet: string,
    pattern: string,
): JsonObject {
    const existing = configSection(current, 'aliases');
    for (const [key, value] of Object.entries(aliases)) {
        if (Object.hasOwn(existing, key) && existing[key] !== value) {
            throw new Error(
                `Conflicting components.json alias "${key}". Review the workspace mappings.`,
            );
        }
    }
    const registries = configSection(current, 'registries');
    const source = registries[REGISTRY_NAMESPACE];
    if (source !== undefined) {
        const existingPattern =
            typeof source === 'string'
                ? source
                : requireJsonObject(source, REGISTRY_NAMESPACE)['url'];
        if (existingPattern !== pattern) {
            throw new Error(`Conflicting ${REGISTRY_NAMESPACE} registry in components.json.`);
        }
    }
    const tailwind = configSection(current, 'tailwind');
    if (Object.hasOwn(tailwind, 'css') && tailwind['css'] !== stylesheet) {
        throw new Error(
            'Conflicting components.json tailwind.css. Review the selected application.',
        );
    }
    return {
        ...current,
        style: current['style'] ?? 'base-nova',
        rsc: current['rsc'] ?? false,
        tsx: current['tsx'] ?? true,
        tailwind: {
            ...tailwind,
            config: tailwind['config'] ?? '',
            css: stylesheet,
            baseColor: tailwind['baseColor'] ?? 'neutral',
            cssVariables: tailwind['cssVariables'] ?? true,
        },
        aliases: { ...existing, ...aliases },
        registries: { ...registries, [REGISTRY_NAMESPACE]: source ?? pattern },
    };
}

/**
 * A missing section can be added. Reject invalid data before staging changes to either file.
 */
function configSection(current: JsonObject, key: string): JsonObject {
    if (!Object.hasOwn(current, key)) return {};
    return requireJsonObject(current[key], 'components.json ' + key);
}

/**
 * The standard static export embeds src/ui targets and default optional dependencies.
 * Discovery still works for custom projects that install through the native CLI.
 */
function matchesStaticExport(config: IexUiConfig): boolean {
    if (usesControlSymbols(config) || config.naturalDates === false) return false;
    return Object.entries(config.aliases).every(([key, path]) => {
        const expected = key === 'ui' ? 'src/ui' : 'src/ui/' + key;
        return path === expected;
    });
}

/**
 * A static client installs the static registry's dependency ranges. A partial Angular upgrade can
 * break peer alignment when another package, such as platform-browser, pins an exact version.
 * Report only package names and leave the application's dependency declarations intact.
 */
function angularPins(cwd: string): string[] {
    const path = assertRealPathInsideDirectory(cwd, join(cwd, 'package.json'));
    const declared = readDeclaredDependencies(
        requireJsonObject(readJsonFile(path), 'package.json'),
    );
    const pins: string[] = [];
    for (const [name, versions] of declared) {
        if (name.startsWith('@angular/') && versions.some(isRegistryVersion)) {
            pins.push(name);
        }
    }
    return pins.sort();
}

/**
 * Preview registry discovery for one initialized Angular application. Capture both destinations
 * before reading the project, then compare them again before committing. Never print unrelated
 * registries or existing configuration values that could contain private authorization headers.
 *
 * @param context Workspace root and CLI output channels.
 * @param values A trusted static catalog pattern with a literal {name} placeholder.
 * @param options Only --apply writes files. The selected project controls Angular checks.
 * @throws If an existing namespace, stylesheet or TypeScript path conflicts with the plan.
 */
export function connectRegistry(
    context: CliContext,
    values: readonly string[],
    options: CommandOptions,
): void {
    const pattern = registryPattern(values);
    const cwd = realpathSync(context.cwd);
    const targetPath = join(cwd, 'components.json');
    const rootPath = join(cwd, 'tsconfig.json');
    const components = snapshotFile(targetPath);
    const reviewed = new Map<string, FileSnapshot>([
        [targetPath, components],
        [rootPath, snapshotFile(rootPath)],
    ]);
    const config = loadConfig(cwd);
    const importPrefix = config.importPrefix ?? DEFAULT_IMPORT_PREFIX;
    const aliases = clientAliases(importPrefix);
    const current = readComponents(components);
    const merged = mergeComponents(current, aliases, config.tailwind.css, pattern);
    const writes: AtomicWrite[] = planRootImportPaths(cwd, config, options.project);
    if (JSON.stringify(current) !== JSON.stringify(merged)) {
        writes.push({ targetPath, contents: JSON.stringify(merged, null, 2) + '\n' });
    }
    const files = writes.map((write) => relativePosix(cwd, write.targetPath));
    const applied = options.apply === true && !options.dryRun;
    const pinnedAngular = angularPins(cwd);
    const discoveryOnly = pinnedAngular.length > 0 || !matchesStaticExport(config);
    const registry = { [REGISTRY_NAMESPACE]: pattern };
    if (!options.json) {
        context.stdout(`${REGISTRY_NAMESPACE} → ${pattern}`);
        context.stdout(`Workspace imports: ${importPrefix}/* → ${config.aliases.ui}/*`);
        for (const [name, alias] of Object.entries(aliases)) {
            context.stdout(`aliases.${name} → ${alias}`);
        }
        if (pinnedAngular.length > 0) {
            context.stdout('Pinned Angular packages: ' + pinnedAngular.join(', '));
        }
        if (discoveryOnly) {
            context.stdout('Discovery only. Use iex-ui add to honor your paths and dependencies.');
        }
        for (const file of files) {
            context.stdout('configure ' + file);
        }
        if (!files.length) {
            context.stdout('No changes.');
        } else if (!applied) {
            context.stdout('Preview only. Use --apply to update the workspace.');
        }
    }
    if (applied) writeFilesAtomically(writes, [], reviewed);
    if (options.json) {
        context.stdout(
            JSON.stringify({
                applied,
                files,
                registry,
                aliases,
                importPrefix,
                discoveryOnly,
                pinnedAngular,
            }),
        );
    }
}

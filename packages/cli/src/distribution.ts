import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { ASSISTANT_SKILL_PATH } from './assistant-skill.js';
import { listBlocks } from './blocks.js';
import { isRegistryVersion } from './compatibility.js';
import type { CliContext, CommandOptions } from './commands.js';
import {
    assertRealPathInsideDirectory,
    assertSafeRelativePath,
    readJsonFile,
    writeFilesAtomically,
    type AtomicWrite,
} from './fs.js';
import { hashContents } from './installation.js';
import { requireJsonObject, requireNonEmptyString, requireStringRecord } from './json.js';
import { assertRegistryItemHash, loadRegistry, resolveRegistrySourcePath } from './registry.js';
import { assertAcyclicRegistry } from './registry-graph.js';

const require = createRequire(import.meta.url);

/**
 * Only a checkout contains the CLI source entry point used to select compiled modules.
 * Test the launcher's root so a consumer's own files cannot enable the pack command.
 */
export function hasDistributionSources(rootDir: string): boolean {
    return existsSync(join(rootDir, 'packages/cli/src/index.ts'));
}

/**
 * The archive includes component sources but omits the gallery. Replace the generated
 * introduction's gallery link with a checkout path, leaving local API links and code intact.
 */
function packagedGuide(markdown: string): string {
    return markdown.replace(
        /the \[Angular source\]\(\.\.\/\.\.\/(apps\/app\/src\/[^)\r\n]+\.ts)\)/u,
        '`$1` in the iEX UI checkout',
    );
}

/**
 * Stages a private npm package for an exact checkout revision. An explicit release version
 * applies to both the CLI and its catalog before the catalog digest is computed.
 * Select compiled modules by source filename and include only catalog entries and approved
 * notices. Check linked licenses before writing so a missing file cannot leave an incomplete
 * archive. Recheck the destination after review to protect concurrent edits.
 *
 * @param context Checkout root and working directory for a fresh output directory.
 * @param values One unused, project-relative directory.
 * @param options A dry run verifies all inputs and reports the same revision without writing.
 */
export function stageDistribution(
    context: CliContext,
    values: readonly string[],
    options: CommandOptions,
): void {
    if (!hasDistributionSources(context.rootDir)) {
        throw new Error('Run pnpm run cli pack <new-directory> from an iEX UI source checkout.');
    }
    const [directory] = values;
    if (!directory || values.length !== 1) throw new Error('Pass a new directory to pack.');
    assertSafeRelativePath(directory, 'CLI package directory');
    const { rootDir, cwd } = context;
    const output = assertRealPathInsideDirectory(cwd, join(cwd, directory));
    if (output !== join(realpathSync(cwd), directory) || existsSync(output)) {
        throw new Error('Choose a new package directory without symbolic links.');
    }
    const loaded = loadRegistry(rootDir);
    const version = options.packageVersion;
    if (version !== undefined && (!isRegistryVersion(version) || version.includes('+'))) {
        throw new Error('Use an exact release version such as 1.0.0 or 1.0.0-rc.1.');
    }
    const registry = version === undefined ? loaded.registry : { ...loaded.registry, version };
    assertAcyclicRegistry(registry.items);
    const sources = new Map<string, Buffer>();
    const writes: AtomicWrite[] = [];
    const revision = hashContents(JSON.stringify(registry));
    /**
     * Restrict each published path independently, including paths derived from registry metadata.
     */
    function stage(path: string, contents: string | Buffer, mode = 0o644): void {
        assertSafeRelativePath(path, 'package file');
        writes.push({ targetPath: join(output, path), contents, mode });
    }
    /**
     * Read catalog files within the checkout. Only generated guides need their gallery
     * reference adapted for the standalone package. Preserve the original bytes elsewhere.
     */
    function copy(path: string): void {
        const source = assertRealPathInsideDirectory(rootDir, join(rootDir, path));
        const contents = path.startsWith('docs/components/')
            ? packagedGuide(readFileSync(source, 'utf8'))
            : readFileSync(source);
        stage('catalog/' + path, contents);
    }

    for (const item of registry.items) {
        if (!/^[a-z0-9][a-z0-9-]*$/u.test(item.name))
            throw new Error('Unexpected registry item name.');
        for (const file of item.files) {
            if (!file.path.startsWith('packages/ui/'))
                throw new Error('Expected a UI source path.');
            if (sources.has(file.path)) continue;
            const contents = readFileSync(resolveRegistrySourcePath(rootDir, file));
            sources.set(file.path, contents);
            stage('catalog/' + file.path, contents);
        }
        assertRegistryItemHash(item, sources);
        const reference = 'docs/components/' + item.name + '.md';
        if (item.type === 'registry:ui' && existsSync(join(rootDir, reference))) {
            copy(reference);
        }
        stage('catalog/registry/items/' + item.name + '.json', JSON.stringify(item));
    }
    stage('catalog/registry/registry.json', JSON.stringify(registry));
    stage('catalog/registry/index.json', JSON.stringify(registry.items));
    for (const path of [
        ASSISTANT_SKILL_PATH,
        'registry/schema/iex-ui-config.schema.json',
        'registry/schema/iex-registry.schema.json',
        'templates/angular-app/iex-ui.config.json',
        'templates/angular-workspace/iex-ui.config.json',
        ...listBlocks().map((block) => block.source),
    ]) {
        copy(path);
    }
    const publisher = requireJsonObject(readJsonFile(join(rootDir, 'package.json')), 'publisher');
    stage(
        'catalog/package.json',
        JSON.stringify({
            name: registry.name,
            version: registry.version,
            peerDependencies: requireStringRecord(
                publisher['peerDependencies'],
                'peer dependencies',
            ),
            devDependencies: requireStringRecord(
                publisher['devDependencies'] ?? {},
                'build dependencies',
            ),
        }),
    );
    const notices = readFileSync(join(rootDir, 'THIRD_PARTY_NOTICES.md'));
    stage('THIRD_PARTY_NOTICES.md', notices);
    const noticeFiles = new Set<string>();
    for (const link of notices.toString('utf8').matchAll(/\]\((apps\/[^)]+)\)/gu)) {
        const path = requireNonEmptyString(link[1], 'notice path');
        if (!/^apps\/app\/public\/(?:[A-Z0-9-]+-LICENSE|fonts\/OFL)\.txt$/u.test(path)) {
            throw new Error('Unexpected license file in the notices: ' + path);
        }
        noticeFiles.add(path);
    }
    for (const path of noticeFiles) {
        const source = assertRealPathInsideDirectory(rootDir, join(rootDir, path));
        stage(path, readFileSync(source));
    }
    for (const name of ['cli', 'schema']) {
        const base = join(rootDir, 'packages', name);
        for (const filename of readdirSync(join(base, 'src'))) {
            if (
                !filename.endsWith('.ts') ||
                filename.endsWith('.spec.ts') ||
                filename.endsWith('.d.ts')
            )
                continue;
            const module = filename.replace(/\.ts$/u, '.js');
            const source = readFileSync(join(base, 'dist', module), 'utf8');
            stage(
                name + '/' + module,
                source.replace(/(['"])@iexexchanger\/iex-ui-schema\1/gu, "'#schema'"),
            );
        }
    }
    const metadata = requireJsonObject(
        readJsonFile(join(rootDir, 'packages/cli/package.json')),
        'CLI',
    );
    const dependencies: Record<string, string> = {};
    for (const name of ['@angular/compiler', 'postcss', 'semver', 'typescript']) {
        const dependency = requireJsonObject(
            readJsonFile(require.resolve(name + '/package.json')),
            name,
        );
        dependencies[name] = requireNonEmptyString(dependency['version'], name + ' version');
    }
    const manifest = {
        name: requireNonEmptyString(metadata['name'], 'CLI name'),
        version: version ?? requireNonEmptyString(metadata['version'], 'CLI version'),
        license: 'UNLICENSED',
        private: true,
        type: 'module',
        bin: { 'iex-ui': 'bin/iex-ui.js' },
        imports: { '#schema': './schema/index.js' },
        engines: { node: '^24.15.0' },
        iexRegistryRevision: revision,
        dependencies,
    };
    stage('package.json', JSON.stringify(manifest, null, 2) + '\n');
    stage(
        'bin/iex-ui.js',
        [
            '#!/usr/bin/env node',
            "import { fileURLToPath } from 'node:url';",
            "import { runCliAsync } from '../cli/index.js';",
            "const root = fileURLToPath(new URL('../catalog/', import.meta.url));",
            'process.exitCode = await runCliAsync(process.argv.slice(2), root);',
            '',
        ].join('\n'),
        0o755,
    );
    context.stdout(
        JSON.stringify({ directory, revision, version: manifest.version, files: writes.length }),
    );
    if (options.dryRun) return;
    if (existsSync(output) || assertRealPathInsideDirectory(cwd, join(cwd, directory)) !== output) {
        throw new Error('The package directory changed during review. Choose a new directory.');
    }
    const missing = new Map(writes.map(({ targetPath }) => [targetPath, null] as const));
    writeFilesAtomically(writes, [], missing);
}

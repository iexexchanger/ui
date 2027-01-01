// @ts-check
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stringify } from 'yaml';
import { isFormEditorEntry } from './source-files.mjs';
import { lockedPackageVersions } from './pnpm-lock.mjs';

/** @typedef {import('../packages/schema/src/index.js').IexUiRegistry} Registry */
/** @typedef {import('../packages/schema/src/index.js').IexUiConfig} UiConfig */
/** @typedef {'single' | 'aliases' | 'multi'} Layout */
/** @typedef {'npm' | 'pnpm'} PackageManager */
/** @typedef {{ dependencies: Record<string, string>, devDependencies: Record<string, string> }} Dependencies */
/** @typedef {{ name: string, source: string, tsConfig: string }} App */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LAYOUTS = /** @type {const} */ (['single', 'aliases', 'multi']);
const CLI_ENTRY =
    'const { runCli } = await import(process.argv[2]); process.exitCode = runCli(process.argv.slice(4), process.argv[3]);';
const BASE_DEPENDENCIES = [
    '@angular/common',
    '@angular/core',
    // CDK requires Angular Forms as a peer. Pin it so npm cannot choose a newer patch incompatible
    // with the locked core and common versions.
    '@angular/forms',
    '@angular/platform-browser',
    'rxjs',
    'tslib',
];
const BUILD_DEPENDENCIES = [
    '@angular/build',
    '@angular/cli',
    '@angular/compiler',
    '@angular/compiler-cli',
    'typescript',
    'sass',
];
const ANGULAR_NATIVE_BUILDS = ['@parcel/watcher', 'esbuild', 'lmdb', 'msgpackr-extract'];

/** @param {string} path */
function readJson(path) {
    return JSON.parse(readFileSync(path, 'utf8'));
}

/**
 * Read the catalog and compute its fingerprint from the same bytes before starting any consumer
 * builds.
 * @param {string} path
 * @returns {{ registry: Registry, hash: string }}
 */
export function captureRegistrySnapshot(path) {
    const contents = readFileSync(path);
    return {
        registry: JSON.parse(contents.toString('utf8')),
        hash: createHash('sha256').update(contents).digest('hex'),
    };
}

/**
 * Never combine results from different registry revisions into a single passing report.
 * @param {string} path
 * @param {string} expectedHash
 */
export function assertRegistrySnapshot(path, expectedHash) {
    if (captureRegistrySnapshot(path).hash !== expectedHash) {
        throw new Error(
            'Registry changed during consumer verification. Repeat the matrix against one stable catalog revision.',
        );
    }
}

/**
 * Match the generator's format. Separate each path from its original bytes with NUL and insert NUL
 * between entries. Regenerate the registry whenever the payload changes.
 * @param {string} root
 * @param {Registry} registry
 * @returns {Record<string, string>}
 */
export function assertRegistrySources(root, registry) {
    /** @type {Record<string, string>} */
    const hashes = {};
    for (const item of registry.items) {
        const digest = createHash('sha256');
        for (const [index, file] of item.files.entries()) {
            if (index > 0) digest.update('\0');
            digest
                .update(file.path)
                .update('\0')
                .update(readFileSync(join(root, file.path)));
        }
        const hash = digest.digest('hex');
        if (typeof item.meta?.['contentHash'] !== 'string' || hash !== item.meta['contentHash']) {
            throw new Error(
                `Registry source revision mismatch for ${item.name}. Regenerate the catalog before consumer verification.`,
            );
        }
        hashes[item.name] = hash;
    }
    return hashes;
}

/** @param {string} path @param {unknown} value */
function writeJson(path, value) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** @param {string} path @param {string} contents */
function writeText(path, contents) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
}

/**
 * Writes settings for an isolated pnpm project. Use block YAML because pnpm 12 cannot append
 * installation metadata to multiline flow collections, even when they are valid YAML.
 * @param {string} directory Temporary workspace owned by the verifier.
 * @param {Record<string, unknown>} settings Settings for this consumer only.
 */
export function writePnpmWorkspace(directory, settings) {
    writeText(
        join(directory, 'pnpm-workspace.yaml'),
        stringify(settings, { collectionStyle: 'block' }),
    );
}

/**
 * Sort keys so equivalent dependency sets reuse the same npm cache.
 * @param {Record<string, string>} values
 */
function sortedRecord(values) {
    return Object.fromEntries(Object.entries(values).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Include only this item, its registry dependencies, and the standard Angular application
 * packages. Unrelated items cannot supply missing dependencies.
 * @param {Registry} registry
 * @param {string} name
 * @returns {import('../packages/schema/src/index.js').IexUiRegistryItem[]}
 */
export function registryClosure(registry, name) {
    const items = new Map(registry.items.map((item) => [item.name, item]));
    const visited = new Set();
    /** @type {import('../packages/schema/src/index.js').IexUiRegistryItem[]} */
    const closure = [];
    /** @param {string} current */
    const visit = (current) => {
        if (visited.has(current)) return;
        const item = items.get(current);
        if (!item) throw new Error(`Unknown registry dependency: ${current}`);
        // As in the CLI, visit each item once before following its dependencies so cycles
        // terminate.
        visited.add(current);
        for (const dependency of item.registryDependencies) visit(dependency);
        closure.push(item);
    };
    visit(name);
    return closure;
}

/**
 * Use exact versions from the workspace lockfile across all consumer package managers. Fail if a
 * version is missing or ambiguous. Include Angular Forms in the baseline because CDK requires it
 * even for items that never import Forms directly.
 * @param {string} root
 * @param {Registry} registry
 * @param {string} name
 * @returns {Dependencies}
 */
export function consumerDependencies(root, registry, name) {
    const versions = lockedPackageVersions(root);
    /** @param {string} dependency @returns {string} */
    const version = (dependency) => {
        const value = versions.get(dependency);
        if (typeof value !== 'string')
            throw new Error(`Missing locked consumer dependency: ${dependency}`);
        return value;
    };
    const names = new Set([
        ...BASE_DEPENDENCIES,
        '@angular/cdk',
        '@angular/localize',
        ...registryClosure(registry, name).flatMap((item) => item.dependencies),
    ]);
    const dependencies = sortedRecord(
        Object.fromEntries([...names].map((dependency) => [dependency, version(dependency)])),
    );
    const devDependencies = sortedRecord(
        Object.fromEntries(
            [...BUILD_DEPENDENCIES, 'tailwindcss', '@tailwindcss/postcss', 'postcss']
                .filter((dependency) => !names.has(dependency))
                .map((dependency) => [dependency, version(dependency)]),
        ),
    );
    return { dependencies, devDependencies };
}

/** @param {Dependencies} dependencies @param {PackageManager} packageManager */
export function dependencyFingerprint(dependencies, packageManager = 'pnpm') {
    return createHash('sha256')
        .update(
            JSON.stringify({
                packageManager,
                node: process.versions.node,
                platform: process.platform,
                arch: process.arch,
                dependencies: sortedRecord(dependencies.dependencies),
                devDependencies: sortedRecord(dependencies.devDependencies),
            }),
        )
        .digest('hex');
}

/**
 * Pin native tools in the temporary consumer and allow install scripts only for the locked
 * versions. Overrides keep transitive updates within that allowance. Leave the repository and
 * application dependencies unchanged.
 * @param {string} root Library root with pnpm-lock.yaml.
 * @param {string} managerVersion pnpm version that determines the permissions format.
 * @returns {{packages: string[], overrides: Record<string, string>, allowBuilds?: Record<string,
 *   boolean>, onlyBuiltDependencies?: string[]}} Temporary workspace settings.
 */
export function pnpmBuildPolicy(root, managerVersion) {
    const versions = lockedPackageVersions(root);
    const names = ANGULAR_NATIVE_BUILDS.filter(
        (name) => versions.has(name),
    );
    const overrides = Object.fromEntries(
        names.flatMap((name) => {
            const version = versions.get(name);
            return version === undefined ? [] : [[name, version]];
        }),
    );
    if (Number.parseInt(managerVersion, 10) >= 11) {
        return {
            packages: [],
            overrides,
            allowBuilds: Object.fromEntries(
                names.map((name) => [`${name}@${overrides[name]}`, true]),
            ),
        };
    }
    return { packages: [], overrides, onlyBuiltDependencies: names };
}

/**
 * Exercise default paths, separate alias directories, and an app in a multi-project workspace with
 * inherited paths. Give production its own styles, polyfills, and child tsconfig mappings so base
 * options cannot hide missed overrides. Check native ES2022 field initialization in the single
 * application, as in a new Angular workspace. Keep assignment semantics in both custom layouts
 * to cover applications that explicitly opt out of native fields.
 * @param {string} directory
 * @param {Layout} layout
 * @param {Dependencies} dependencies
 * @returns {{ app: App, config: UiConfig, untouched: Record<string, string> }}
 */
export function createConsumerWorkspace(directory, layout, dependencies) {
    const multi = layout === 'multi';
    const source = multi ? 'projects/consumer/src' : 'src';
    /** @type {App} */
    const app = {
        name: 'consumer',
        source,
        tsConfig: multi ? 'projects/consumer/tsconfig.app.json' : 'tsconfig.app.json',
    };
    /** @type {UiConfig} */
    const config = {
        style: 'iex-default',
        ...(layout === 'aliases' ? { importPrefix: '@iexui' } : {}),
        ...(layout === 'multi' ? { importPrefix: '@company/ui' } : {}),
        framework: 'angular',
        typescript: true,
        tailwind: { css: `${source}/tailwind.css`, cssVariables: true },
        aliases:
            layout === 'single'
                ? {
                      ui: 'src/ui',
                      components: 'src/ui/components',
                      core: 'src/ui/core',
                      utils: 'src/ui/utils',
                      styles: 'src/ui/styles',
                  }
                : {
                      ui: 'shared/ui',
                      components: 'design/widgets',
                      core: 'foundation/runtime',
                      utils: 'helpers/ui',
                      styles: 'theme/styles',
                  },
        registries: {},
    };
    /**
     * Builds a target with independent production overrides to test init.
     * @param {App} application Application in the current workspace layout.
     */
    const project = (application) => ({
        projectType: 'application',
        root: application.source.replace(/(?:^|\/)src$/, ''),
        sourceRoot: application.source,
        architect: {
            build: {
                builder: '@angular/build:application',
                options: {
                    browser: `${application.source}/main.ts`,
                    index: `${application.source}/index.html`,
                    tsConfig: application.tsConfig,
                    outputPath: `dist/${application.name}`,
                    styles: [`${application.source}/styles.css`],
                    polyfills: [],
                },
                configurations: {
                    production: {
                        tsConfig: application.tsConfig.replace(/\.json$/, '.production.json'),
                        styles: [{
                            input: `${application.source}/styles.production.css`,
                            inject: true,
                            bundleName: 'consumer-brand',
                        }],
                        polyfills: [],
                        optimization: true,
                        outputHashing: 'all',
                        sourceMap: false,
                        extractLicenses: true,
                    },
                },
                defaultConfiguration: 'production',
            },
        },
    });
    /** @type {Record<string, ReturnType<typeof project>>} */
    const projects = { consumer: project(app) };
    /** @type {Record<string, string>} */
    const untouched = {};
    /**
     * Writes entry files and a tsconfig that deliberately overrides paths and types.
     * @param {App} application Target application. The neighboring project must remain untouched
     *   by init.
     */
    const createApp = (application) => {
        writeText(
            join(directory, application.source, 'index.html'),
            '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Isolated UI consumer</title><base href="/"></head><body><consumer-root></consumer-root></body></html>\n',
        );
        writeText(join(directory, application.source, 'styles.css'), 'body { margin: 0; }\n');
        writeText(join(directory, application.source, 'styles.production.css'), 'body { margin: 0; }\n');
        writeText(join(directory, application.source, 'main.ts'), bootstrapSource([]));
        writeJson(join(directory, application.tsConfig), {
            extends: multi ? '../../tsconfig.json' : './tsconfig.json',
            compilerOptions: { outDir: './out-tsc', types: [] },
            files: ['src/main.ts'],
        });
        writeJson(join(directory, application.tsConfig.replace(/\.json$/, '.production.json')), {
            extends: `./${basename(application.tsConfig)}`,
            compilerOptions: { types: [], paths: { '@production/*': ['./src/app/*'] } },
        });
    };
    writeJson(join(directory, 'package.json'), {
        name: 'iex-ui-isolated-consumer',
        version: '0.0.0',
        private: true,
        type: 'module',
        ...dependencies,
    });
    writeJson(join(directory, 'iex-ui.config.json'), config);
    writeJson(join(directory, 'tsconfig.json'), {
        compilerOptions: {
            target: 'ES2022',
            module: 'preserve',
            moduleResolution: 'bundler',
            strict: true,
            skipLibCheck: true,
            experimentalDecorators: true,
            importHelpers: true,
            isolatedModules: true,
            useDefineForClassFields: layout === 'single',
            lib: ['ES2022', 'DOM'],
            ...(multi
                ? {
                      paths: {
                          '@app/*': ['./projects/consumer/src/app/*'],
                          '@sibling/*': ['./projects/sibling/src/*'],
                      },
                  }
                : {}),
        },
        angularCompilerOptions: {
            strictInjectionParameters: true,
            strictInputAccessModifiers: true,
            strictTemplates: true,
        },
    });
    createApp(app);
    if (multi) {
        const sibling = {
            name: 'sibling',
            source: 'projects/sibling/src',
            tsConfig: 'projects/sibling/tsconfig.app.json',
        };
        projects['sibling'] = project(sibling);
        createApp(sibling);
        for (const path of [
            sibling.tsConfig,
            sibling.tsConfig.replace(/\.json$/, '.production.json'),
            `${sibling.source}/main.ts`,
            `${sibling.source}/styles.css`,
            `${sibling.source}/styles.production.css`,
        ]) {
            untouched[path] = readFileSync(join(directory, path), 'utf8');
        }
    }
    writeJson(join(directory, 'angular.json'), {
        version: 1,
        cli: { analytics: false, cache: { enabled: false } },
        projects,
    });
    if (multi) untouched['sibling-build'] = JSON.stringify(projects['sibling']);
    return { app, config, untouched };
}

/**
 * Reference all namespace exports so the bundler retains the item under test.
 * @param {string[]} modules
 */
export function bootstrapSource(modules) {
    return (
        `import { Component } from '@angular/core';\nimport { bootstrapApplication } from '@angular/platform-browser';\n` +
        modules
            .map(
                (specifier, index) =>
                    `import * as installed${index} from ${JSON.stringify(specifier)};`,
            )
            .join('\n') +
        `\n(globalThis as typeof globalThis & { __iexConsumer?: unknown[] }).__iexConsumer = [${modules.map((_, index) => `installed${index}`).join(', ')}];\n` +
        `@Component({ selector: 'consumer-root', template: '<main>Registry production consumer</main>' })\nclass ConsumerRoot {}\nvoid bootstrapApplication(ConsumerRoot);\n`
    );
}

/**
 * Exercise public aliases as well as relative imports to check that the installed paths map
 * actually works. Include direct modules and deferred editor imports alongside public barrels.
 * @param {Registry} registry
 * @param {string[]} names
 * @param {string} importPrefix Consumer path root used for the generated Angular entry file.
 * @returns {string[]}
 */
export function publicRegistryEntrypoints(registry, names, importPrefix = '@ui') {
    const modules = new Set();
    for (const name of names) {
        for (const item of registryClosure(registry, name)) {
            const entrypoint = item.meta?.['entrypoint'];
            const rootAlias = item.meta?.['rootAlias'];
            if (typeof entrypoint === 'string') modules.add(entrypoint);
            else if (typeof rootAlias === 'string' && rootAlias.startsWith('@ui/')) {
                const path = rootAlias.slice('@ui/'.length);
                for (const { target } of item.files) {
                    if (target === path + '.ts' || target === path + '/index.ts') {
                        modules.add(rootAlias);
                    } else if (isFormEditorEntry(target) && target === path + '/lazy.ts') {
                        modules.add(rootAlias + '/lazy');
                    }
                }
            }
        }
    }
    return [...modules].map((specifier) => specifier.replace(/^@ui\//u, importPrefix + '/')).sort();
}

/**
 * Compare the installation with the registry independently of the CLI's own installation record. A
 * production build can miss an absent license, README, or unused helper. Check every baseline's
 * origin and hash. Only TypeScript imports may change. Other files must match byte for byte.
 * @param {string} root Registry source root.
 * @param {string} directory Clean consumer directory.
 * @param {UiConfig} config Application alias settings.
 * @param {Registry} registry Catalog snapshot under test.
 * @param {string[]} names Installed items, including styles from init.
 */
export function assertInstalledPayload(root, directory, config, registry, names) {
    /** @type {Map<string, { source: string, owners: Set<string> }>} */
    const expected = new Map();
    const expectedItems = new Set();
    for (const name of names) {
        for (const item of registryClosure(registry, name)) {
            expectedItems.add(item.name);
            for (const file of item.files) {
                const [top, ...rest] = file.target.split('/');
                const target =
                    top === 'components' || top === 'core' || top === 'utils' || top === 'styles'
                        ? join(config.aliases[top], ...rest)
                        : join(config.aliases.ui, file.target);
                const path = target.replaceAll('\\', '/');
                const previous = expected.get(path);
                if (previous) {
                    previous.owners.add(item.name);
                } else {
                    expected.set(path, { source: file.path, owners: new Set([item.name]) });
                }
            }
        }
    }
    const manifest = readJson(join(directory, 'iex-ui.lock.json'));
    const revision = createHash('sha256').update(JSON.stringify(registry)).digest('hex');
    if (
        manifest.schemaVersion !== 1 ||
        manifest.registry !== registry.name ||
        manifest.version !== registry.version ||
        manifest.revision !== revision ||
        !Array.isArray(manifest.items) ||
        JSON.stringify([...manifest.items].sort()) !== JSON.stringify([...expectedItems].sort())
    ) {
        throw new Error(
            'CLI installation manifest does not describe the verified registry revision and item closure.',
        );
    }
    for (const [path, file] of expected) {
        const baseline = manifest.files?.[path];
        const target = join(directory, path);
        if (!baseline || !existsSync(target)) {
            throw new Error(`CLI omitted installed registry file: ${path}`);
        }
        const contents = readFileSync(target);
        const hash = createHash('sha256').update(contents).digest('hex');
        if (baseline.hash !== hash || !file.owners.has(baseline.item)) {
            throw new Error(`CLI installation baseline does not match delivered file: ${path}`);
        }
        if (!path.endsWith('.ts') && !contents.equals(readFileSync(join(root, file.source)))) {
            throw new Error(`CLI changed non-TypeScript registry payload: ${path}`);
        }
    }
    const unexpected = Object.keys(manifest.files ?? {}).find((path) => !expected.has(path));
    if (unexpected) {
        throw new Error(`CLI installed unexpected registry file: ${unexpected}`);
    }
}

/** @param {string} directory @param {App} app @param {string[]} publicModules @returns {string[]} */
export function installBuildHarness(directory, app, publicModules = []) {
    const manifest = readJson(join(directory, 'iex-ui.lock.json'));
    const files = Object.keys(manifest.files)
        .filter((path) => path.endsWith('.ts') && !path.endsWith('.d.ts'))
        .sort();
    const main = join(directory, app.source, 'main.ts');
    const modules = files.map((path) => {
        const specifier = relative(dirname(main), join(directory, path))
            .replaceAll('\\', '/')
            .replace(/\.ts$/, '');
        return specifier.startsWith('.') ? specifier : `./${specifier}`;
    });
    writeText(main, bootstrapSource([...modules, ...publicModules]));
    return files;
}

/**
 * Check direct declarations separately. npm can hoist a transitive package to the root of
 * node_modules and let a build pass with missing dependencies.
 * @param {string} directory
 * @param {string[]} files
 * @param {Dependencies} dependencies
 * @param {typeof import('typescript')} ts
 */
export function assertDeclaredImports(directory, files, dependencies, ts) {
    const declared = new Set([
        ...Object.keys(dependencies.dependencies),
        ...Object.keys(dependencies.devDependencies),
    ]);
    for (const path of files) {
        const source = ts.createSourceFile(
            path,
            readFileSync(join(directory, path), 'utf8'),
            ts.ScriptTarget.Latest,
            true,
        );
        /** @param {import('typescript').Node} node */
        const visit = (node) => {
            /** @type {import('typescript').Node | undefined} */
            let literal;
            if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
                literal = node.moduleSpecifier;
            else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
                literal = node.argument.literal;
            else if (
                ts.isCallExpression(node) &&
                (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
                    (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
            )
                literal = node.arguments[0];
            if (literal && ts.isStringLiteralLike(literal)) {
                const specifier = literal.text;
                if (
                    !specifier.startsWith('.') &&
                    specifier !== '@ui' &&
                    !specifier.startsWith('@ui/') &&
                    !specifier.startsWith('node:')
                ) {
                    const name = specifier.startsWith('@')
                        ? specifier.split('/').slice(0, 2).join('/')
                        : specifier.split('/')[0];
                    if (!name || !declared.has(name))
                        throw new Error(`Undeclared consumer dependency ${specifier} in ${path}`);
                }
            }
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
}

/** @param {string} output */
function redact(output) {
    return output
        .replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/g, '$1[redacted]@')
        .replace(
            /(bearer\s+|(?:_authToken|password|authorization)\s*[:=]\s*)[^\s]+/gi,
            '$1[redacted]',
        );
}

/** @param {string} command @param {string[]} args @param {string} cwd @param {number} timeoutMs */
async function run(command, args, cwd, timeoutMs = 180_000) {
    return await new Promise((resolveResult, reject) => {
        const child = spawn(command, args, {
            cwd,
            env: {
                ...process.env,
                CI: 'true',
                NG_CLI_ANALYTICS: 'false',
                NG_BUILD_MAX_WORKERS: '1',
                NODE_PATH: '',
            },
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        let output = '';
        let timedOut = false;
        const timer = setTimeout(() => {
            timedOut = true;
            child.kill('SIGKILL');
        }, timeoutMs);
        /** @param {Buffer} chunk */
        const append = (chunk) => {
            output = `${output}${chunk.toString()}`.slice(-32_000);
        };
        child.stdout.on('data', append);
        child.stderr.on('data', append);
        child.once('error', (error) => {
            clearTimeout(timer);
            reject(error);
        });
        child.once('close', (code) => {
            clearTimeout(timer);
            if (code !== 0 || timedOut)
                reject(
                    new Error(
                        `${command} ${args[0] ?? ''} failed (${timedOut ? 'timeout' : code}):\n${redact(output)}`,
                    ),
                );
            else resolveResult(redact(output));
        });
    });
}

/**
 * Limit the number of concurrent package manager and Angular processes.
 * @template T, R
 * @param {T[]} jobs
 * @param {number} concurrency
 * @param {(job: T, index: number) => Promise<R>} worker
 * @returns {Promise<R[]>}
 */
export async function boundedMap(jobs, concurrency, worker) {
    if (!Number.isSafeInteger(concurrency) || concurrency < 1)
        throw new Error('Concurrency must be a positive integer.');
    /** @type {R[]} */
    const results = [];
    let cursor = 0;
    await Promise.all(
        Array.from({ length: Math.min(concurrency, jobs.length) }, async () => {
            while (cursor < jobs.length) {
                const index = cursor++;
                const job = jobs[index];
                if (job !== undefined) results[index] = await worker(job, index);
            }
        }),
    );
    return results;
}

/** @param {string} directory @returns {{ path: string, bytes: number, sha256: string }[]} */
function buildArtifacts(directory) {
    /** @param {string} current @returns {string[]} */
    const walk = (current) =>
        readdirSync(current, { withFileTypes: true }).flatMap((entry) =>
            entry.isDirectory() ? walk(join(current, entry.name)) : [join(current, entry.name)],
        );
    return walk(join(directory, 'dist/consumer'))
        .sort()
        .map((path) => {
            const contents = readFileSync(path);
            return {
                path: relative(directory, path).replaceAll('\\', '/'),
                bytes: contents.length,
                sha256: createHash('sha256').update(contents).digest('hex'),
            };
        });
}

/** @param {string[]} args */
export function parseOptions(args) {
    const options = {
        items: /** @type {string[] | undefined} */ (undefined),
        layouts: /** @type {Layout[]} */ ([...LAYOUTS]),
        packageManager: /** @type {PackageManager} */ ('pnpm'),
        concurrency: 2,
        keep: false,
        report: resolve(tmpdir(), `iex-ui-consumers-${Date.now()}-${process.pid}.json`),
        help: false,
    };
    for (let index = 0; index < args.length; index++) {
        const argument = args[index];
        if (argument === '--help') options.help = true;
        else if (argument === '--keep') options.keep = true;
        else if (argument === '--full') {
            /* Run the full matrix by default. */
        } else if (
            ['--items', '--layouts', '--package-manager', '--concurrency', '--report'].includes(
                argument ?? '',
            )
        ) {
            const value = args[++index];
            if (!value || value.startsWith('--'))
                throw new Error(`Pass a value after ${argument}.`);
            if (argument === '--items')
                options.items = [...new Set(value.split(',').filter(Boolean))];
            else if (argument === '--layouts') {
                const values = [...new Set(value.split(','))];
                if (
                    !values.length ||
                    values.some((layout) => !LAYOUTS.includes(/** @type {Layout} */ (layout)))
                )
                    throw new Error('Layouts must be single,aliases,multi.');
                options.layouts = /** @type {Layout[]} */ (values);
            } else if (argument === '--package-manager') {
                if (value !== 'npm' && value !== 'pnpm')
                    throw new Error('Package manager must be npm or pnpm.');
                options.packageManager = value;
            } else if (argument === '--concurrency') {
                options.concurrency = Number(value);
                if (
                    !Number.isSafeInteger(options.concurrency) ||
                    options.concurrency < 1 ||
                    options.concurrency > 4
                )
                    throw new Error('Concurrency must be between 1 and 4.');
            } else options.report = resolve(value);
        } else throw new Error(`Unknown verifier option: ${argument}`);
    }
    if (options.items?.length === 0) throw new Error('Select at least one registry item.');
    return options;
}

/**
 * Install each selected family in independent Angular layouts and compile the public
 * imports under that layout's configured prefix. Check the registry and source hashes
 * again before accepting the combined report.
 *
 * @param {string[]} args Consumer selection, package manager and report options.
 * @param {string} root Checkout containing the built CLI and its registry.
 * @returns {Promise<number>} Zero on success, or one for failed builds or changed sources.
 * @throws When the selection is invalid or the verifier cannot prepare the workspaces.
 */
export async function verifyConsumers(args, root = ROOT) {
    const options = parseOptions(args);
    if (options.help) {
        process.stdout.write(
            'Usage: node tools/verify-consumers.mjs [--full] [--items button,input] [--layouts single,aliases,multi] [--package-manager npm|pnpm] [--concurrency 1..4] [--report /absolute/report.json] [--keep]\nDefault: every registry item in every layout using pnpm; compile CLI before running.\n',
        );
        return 0;
    }
    const cli = join(root, 'packages/cli/dist/index.js');
    if (!existsSync(cli)) throw new Error('Build the CLI first: pnpm run cli:build');
    const registryPath = join(root, 'registry/registry.json');
    const { registry, hash: registryHash } = captureRegistrySnapshot(registryPath);
    const sourceHashes = assertRegistrySources(root, registry);
    const items = options.items ?? registry.items.map((item) => item.name);
    for (const item of items) registryClosure(registry, item);
    const managerCommand =
        process.platform === 'win32' ? `${options.packageManager}.cmd` : options.packageManager;
    const managerVersion = (await run(managerCommand, ['--version'], tmpdir(), 10_000)).trim();
    const temporary = mkdtempSync(join(tmpdir(), 'iex-ui-consumers-'));
    const started = new Date().toISOString();
    /** @type {Map<string, Promise<string>>} */
    const caches = new Map();
    /** @param {Dependencies} dependencies */
    const install = (dependencies) => {
        const key = dependencyFingerprint(dependencies, options.packageManager);
        const existing = caches.get(key);
        if (existing) return existing;
        const promise = (async () => {
            const cache = join(temporary, 'dependencies', key);
            writeJson(join(cache, 'package.json'), {
                name: `iex-consumer-${key.slice(0, 12)}`,
                version: '0.0.0',
                private: true,
                ...dependencies,
            });
            if (options.packageManager === 'pnpm')
                writePnpmWorkspace(
                    cache,
                    pnpmBuildPolicy(root, managerVersion),
                );
            // Keep npm's normal user settings. Copy a project .npmrc with private permissions when
            // present and never print it.
            if (existsSync(join(root, '.npmrc')))
                writeFileSync(join(cache, '.npmrc'), readFileSync(join(root, '.npmrc')), {
                    mode: 0o600,
                });
            const installArguments =
                options.packageManager === 'npm'
                    ? ['install', '--prefix', cache, '--no-audit', '--no-fund', '--loglevel=error']
                    : ['install', '--dir', cache, '--no-frozen-lockfile', '--reporter=append-only'];
            await run(managerCommand, installArguments, cache, 600_000);
            for (const [name, version] of Object.entries({
                ...dependencies.dependencies,
                ...dependencies.devDependencies,
            })) {
                const installed = readJson(
                    join(cache, 'node_modules', name, 'package.json'),
                ).version;
                if (installed !== version)
                    throw new Error(`Expected ${name}@${version}, installed ${installed}.`);
            }
            return cache;
        })();
        caches.set(key, promise);
        return promise;
    };
    const jobs = items.flatMap((item) => options.layouts.map((layout) => ({ item, layout })));
    /** @type {Awaited<ReturnType<typeof boundedMap>>} */
    let results = [];
    try {
        results = await boundedMap(jobs, options.concurrency, async ({ item, layout }, index) => {
            const directory = join(
                temporary,
                'clients',
                `${String(index).padStart(3, '0')}-${item}-${layout}`,
            );
            const began = Date.now();
            const base = {
                item,
                layout,
                registryItems: registryClosure(registry, item).map((entry) => entry.name),
            };
            /** @type {Dependencies | undefined} */
            let dependencies;
            /** @type {string | undefined} */
            let key;
            try {
                dependencies = consumerDependencies(root, registry, item);
                key = dependencyFingerprint(dependencies, options.packageManager);
                const workspace = createConsumerWorkspace(directory, layout, dependencies);
                // Keep argv[1] distinct from the CLI entry point so importing it cannot trigger
                // isDirectRun a second time.
                const invoke = async (/** @type {string[]} */ command) =>
                    run(
                        process.execPath,
                        [
                            '--input-type=module',
                            '-e',
                            CLI_ENTRY,
                            'iex-consumer-runner',
                            pathToFileURL(cli).href,
                            root,
                            ...command,
                            '--cwd',
                            directory,
                        ],
                        directory,
                    );
                await invoke([
                    'init',
                    ...(layout === 'multi' ? ['--project', workspace.app.name] : []),
                ]);
                await invoke(['add', item]);
                const actual = readJson(join(directory, 'package.json'));
                for (const section of ['dependencies', 'devDependencies']) {
                    if (
                        JSON.stringify(sortedRecord(actual[section] ?? {})) !==
                        JSON.stringify(
                            sortedRecord(dependencies[/** @type {keyof Dependencies} */ (section)]),
                        )
                    )
                        throw new Error(
                            `CLI added unexpected ${section}; declared dependency closure is incomplete.`,
                        );
                }
                for (const [path, expected] of Object.entries(workspace.untouched)) {
                    const actualContents =
                        path === 'sibling-build'
                            ? JSON.stringify(
                                  readJson(join(directory, 'angular.json')).projects.sibling,
                              )
                            : readFileSync(join(directory, path), 'utf8');
                    if (actualContents !== expected)
                        throw new Error(`init changed unselected application: ${path}`);
                }
                const cache = await install(dependencies);
                symlinkSync(
                    join(cache, 'node_modules'),
                    join(directory, 'node_modules'),
                    process.platform === 'win32' ? 'junction' : 'dir',
                );
                assertInstalledPayload(root, directory, workspace.config, registry, [
                    item,
                    'styles',
                ]);
                const publicEntrypoints = publicRegistryEntrypoints(
                    registry,
                    [item, 'styles'],
                    workspace.config.importPrefix,
                );
                const files = installBuildHarness(directory, workspace.app, publicEntrypoints);
                const ts = /** @type {typeof import('typescript')} */ (
                    createRequire(join(cache, 'package.json'))('typescript')
                );
                assertDeclaredImports(directory, files, dependencies, ts);
                const output = await run(
                    process.execPath,
                    [
                        join(directory, 'node_modules/@angular/cli/bin/ng.js'),
                        'build',
                        workspace.app.name,
                        '--configuration',
                        'production',
                        '--progress=false',
                    ],
                    directory,
                );
                const artifacts = buildArtifacts(directory);
                if (
                    !artifacts.some((artifact) => artifact.path.endsWith('/index.html')) ||
                    !artifacts.some((artifact) => /\/main-[^/]+\.js$/.test(artifact.path))
                )
                    throw new Error(
                        'Production build did not emit index.html and a hashed main bundle.',
                    );
                process.stdout.write(
                    `PASS ${item} / ${layout} (${files.length} TS files, ${Math.round((Date.now() - began) / 1000)}s)\n`,
                );
                return {
                    ...base,
                    dependencySet: key,
                    dependencies,
                    success: true,
                    compiledFiles: files,
                    publicEntrypoints,
                    artifacts,
                    output,
                    durationMs: Date.now() - began,
                };
            } catch (error) {
                const message = redact(error instanceof Error ? error.message : String(error));
                process.stdout.write(`FAIL ${item} / ${layout}: ${message.split('\n')[0]}\n`);
                return {
                    ...base,
                    dependencySet: key ?? null,
                    dependencies: dependencies ?? null,
                    success: false,
                    error: message,
                    durationMs: Date.now() - began,
                };
            }
        });
        const failures = results.filter(
            (result) => !(/** @type {{ success: boolean }} */ (result).success),
        ).length;
        /** @type {string | null} */
        let registryDrift = null;
        try {
            assertRegistrySnapshot(registryPath, registryHash);
        } catch (error) {
            registryDrift = redact(error instanceof Error ? error.message : String(error));
        }
        /** @type {string | null} */
        let sourceDrift = null;
        try {
            assertRegistrySources(root, registry);
        } catch (error) {
            sourceDrift = redact(error instanceof Error ? error.message : String(error));
        }
        const success = failures === 0 && registryDrift === null && sourceDrift === null;
        writeJson(options.report, {
            schemaVersion: 1,
            started,
            finished: new Date().toISOString(),
            node: process.version,
            packageManager: options.packageManager,
            packageManagerVersion: managerVersion,
            registryVersion: registry.version,
            registryHash,
            registryDrift,
            sourceHashes,
            sourceDrift,
            success,
            items,
            layouts: options.layouts,
            total: jobs.length,
            passed: jobs.length - failures,
            failed: failures,
            dependencySets: caches.size,
            temporaryDirectory: temporary,
            retained: options.keep,
            results,
        });
        process.stdout.write(
            `Consumer verification: ${jobs.length - failures}/${jobs.length} passed; ${caches.size} isolated ${options.packageManager} dependency sets. Report: ${options.report}\n`,
        );
        if (registryDrift !== null) process.stderr.write(`${registryDrift}\n`);
        if (sourceDrift !== null) process.stderr.write(`${sourceDrift}\n`);
        return success ? 0 : 1;
    } finally {
        if (!options.keep) rmSync(temporary, { recursive: true, force: true });
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        process.exitCode = await verifyConsumers(process.argv.slice(2));
    } catch (error) {
        process.stderr.write(`${redact(error instanceof Error ? error.message : String(error))}\n`);
        process.exitCode = 1;
    }
}

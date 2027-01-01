// @ts-check
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { requireObject } from './generation.mjs';
import { lockedPackageVersions } from './pnpm-lock.mjs';
import {
    assertInstalledPayload,
    captureRegistrySnapshot,
    consumerDependencies,
    createConsumerWorkspace,
} from './verify-consumers.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** @type {{valid: (version: string) => string | null}} */
const semver = createRequire(join(root, 'packages/cli/package.json'))('semver');
export const privateCliPackage = '@iexexchanger/iex-ui-cli';
export const publicCliPackage = '@iexexchanger/ui-cli';
const families = ['button', 'dialog', 'select'];

/**
 * Release promotion reads the same list as the report writer so an older report missing a
 * newly required check cannot be mistaken for a complete verification.
 */
export const archiveChecks = Object.freeze([
    'repeat',
    'static-ssr',
    'hydration',
    'nested-overlays',
    'merge',
    'rollback',
    'conflict',
]);

/**
 * Capture the bytes that identify the candidate and optional earlier release. Archive names
 * can coincide even when catalog revisions differ.
 * @param {string} archive Candidate tarball path.
 * @param {string} [previous] Previously installed tarball path.
 * @returns {{sha256: string, previousSha256: string | null}} Digests for release promotion.
 */
export function archiveInputs(archive, previous) {
    const sha256 = createHash('sha256').update(readFileSync(archive)).digest('hex');
    const previousSha256 = previous
        ? createHash('sha256').update(readFileSync(previous)).digest('hex')
        : null;
    assert.notEqual(sha256, previousSha256, 'Choose two different archives for an upgrade.');
    return { sha256, previousSha256 };
}

/**
 * Compare the whole project, including untracked files, application config and package locks.
 * A successful rollback retains the newly fetched merge bases for future updates.
 * @param {string} directory Consumer workspace.
 * @param {boolean} [afterRollback] Ignore retained merge bases only for rollback comparisons.
 * @returns {Map<string, string>} Relative paths and their SHA-256 hashes.
 */
export function consumerSnapshot(directory, afterRollback = false) {
    /** @type {Map<string, string>} */
    const files = new Map();
    /**
     * Skip dependency trees before descending so a large package cache cannot affect the test.
     * @param {string} parent Current directory inside the consumer.
     * @returns {void}
     */
    function visit(parent) {
        for (const entry of readdirSync(parent, { withFileTypes: true })) {
            const filename = join(parent, entry.name);
            const path = relative(directory, filename);
            if (path === 'node_modules' || path === 'dist' || path === '.angular') {
                continue;
            }
            if (afterRollback && path === join('.iex-ui', 'bases')) {
                continue;
            }
            if (entry.isDirectory()) {
                visit(filename);
                continue;
            }
            assert.ok(entry.isFile(), 'Unexpected consumer file type at ' + path);
            files.set(path, createHash('sha256').update(readFileSync(filename)).digest('hex'));
        }
    }
    visit(directory);
    return files;
}

/**
 * Keep release evidence outside browser build output and create its parent on demand.
 * @param {string} path Fresh report destination.
 * @param {Readonly<Record<string, unknown>>} report Completed checks.
 * @returns {void}
 */
export function recordVerification(path, report) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
}

/**
 * Execute only the installed binaries in a clean working directory. An inherited NODE_PATH
 * can silently satisfy missing package dependencies from the publisher checkout.
 * @param {string} cwd Temporary publisher or consumer directory.
 * @param {string} binary Trusted executable to run.
 * @param {readonly string[]} args Arguments passed directly without shell interpolation.
 * @returns {string} Command output, kept out of the machine-readable report.
 */
function run(cwd, binary, args) {
    return execFileSync(binary, args, {
        cwd,
        env: {
            ...process.env,
            CI: 'true',
            NG_CLI_ANALYTICS: 'false',
            NG_BUILD_MAX_WORKERS: '2',
            NODE_PATH: '',
        },
        stdio: 'pipe',
        encoding: 'utf8',
        timeout: 600_000,
        maxBuffer: 8 * 1024 * 1024,
    }).trim();
}

/**
 * Build the default candidate from the compiled CLI. The checkout only supplies the pack command.
 * Every subsequent CLI invocation comes from the installed tarball.
 * @param {string} directory Fresh staging directory outside the source tree.
 * @returns {string} Local npm tarball path.
 */
function pack(directory) {
    run(directory, process.execPath, [join(root, 'packages/cli/dist/index.js'), 'pack', 'staged']);
    const staged = join(directory, 'staged');
    run(staged, 'npm', ['pack', '--ignore-scripts', '--silent']);
    const archives = readdirSync(staged).filter((name) => name.endsWith('.tgz'));
    assert.equal(archives.length, 1, 'Expected a single npm tarball.');
    return join(staged, archives[0]);
}

/**
 * Require the public name and executable when reviewing either a staged package or a
 * downloaded tarball. Consumer installations must work outside the publisher workspace
 * without running package scripts. Require the four runtime dependencies used by the
 * CLI, each pinned to a registry version without aliases, local links or catalog entries.
 * @param {Record<string, unknown>} manifest Top-level CLI package.json object.
 * @returns {void}
 */
export function assertPublicCliManifest(manifest) {
    assert.equal(manifest['name'], publicCliPackage);
    assert.ok(
        manifest['private'] === undefined || manifest['private'] === false,
        'The public CLI cannot be private.',
    );
    const publish = requireObject(manifest['publishConfig'], 'publishConfig');
    assert.equal(publish['access'], 'public', 'Expected public npm access.');
    const repository = requireObject(manifest['repository'], 'repository');
    assert.equal(repository['directory'], 'packages/cli', 'Expected the CLI repository directory.');
    assert.deepEqual(manifest['bin'], { 'iex-ui': 'bin/iex-ui.js' });
    assert.equal(manifest['scripts'], undefined, 'The public CLI must not run package scripts.');
    const dependencies = requireObject(manifest['dependencies'], 'dependencies');
    assert.deepEqual(
        Object.keys(dependencies).sort(),
        ['@angular/compiler', 'postcss', 'semver', 'typescript'],
        'Expected only the four CLI runtime dependencies.',
    );
    for (const [dependency, version] of Object.entries(dependencies)) {
        assert.ok(
            typeof version === 'string' && semver.valid(version) === version,
            'Expected a pinned external dependency in the public CLI: ' + dependency,
        );
    }
    for (const field of ['devDependencies', 'optionalDependencies', 'peerDependencies']) {
        assert.equal(manifest[field], undefined, 'Unexpected public CLI field: ' + field);
    }
}

/**
 * Check the package the consumer will install before resolving any dependencies. A previous
 * release can come from either channel, but the candidate must match the requested channel.
 * Read only the manifest without extracting the archive into the consumer.
 * @param {string} path Trusted local npm tarball.
 * @param {typeof privateCliPackage | typeof publicCliPackage} [expected] Candidate package name.
 * @returns {{path: string, name: typeof privateCliPackage | typeof publicCliPackage}} Installation input.
 */
function cliArchive(path, expected) {
    const filename = resolve(path);
    const contents = run(dirname(filename), 'tar', [
        '-xOf',
        basename(filename),
        'package/package.json',
    ]);
    const manifest = requireObject(JSON.parse(contents), 'CLI archive manifest');
    const name = manifest['name'];
    if (expected) assert.equal(name, expected, 'Expected a CLI archive named ' + expected);
    if (name === publicCliPackage) {
        assertPublicCliManifest(manifest);
    } else {
        assert.equal(name, privateCliPackage, 'Unrecognized CLI archive.');
        assert.equal(manifest['private'], true, 'Expected a private CLI archive.');
    }
    return { path: filename, name };
}

/**
 * A generated project may gain additional fields as the Angular toolchain evolves.
 * Parse only the fields required by the verifier.
 * @param {string} path Local JSON document.
 * @returns {Record<string, unknown>} Top-level record.
 */
function readObject(path) {
    return requireObject(JSON.parse(readFileSync(path, 'utf8')), path);
}

/**
 * Install each archive under the consumer's own node_modules, with lifecycle scripts disabled.
 * Resolve fresh pnpm manifests only once and install the matching frozen graph thereafter.
 * @param {string} directory Consumer workspace.
 * @param {'npm' | 'pnpm'} manager Consumer package manager.
 * @returns {void}
 */
function install(directory, manager) {
    if (manager === 'npm') {
        run(directory, 'npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund']);
        return;
    }
    run(directory, 'pnpm', [
        'install',
        '--lockfile-only',
        '--no-frozen-lockfile',
        '--ignore-scripts',
    ]);
    run(directory, 'pnpm', ['install', '--frozen-lockfile', '--ignore-scripts']);
}

/**
 * Build a standalone app or two apps with different branding that share a single UI directory.
 * Keep the workspace's own TypeScript paths and production configuration overrides in the test.
 * @param {string} directory New consumer workspace.
 * @param {ReturnType<typeof cliArchive>} archive Exact tarball and its validated package name.
 * @param {'single' | 'multi'} layout Angular project configuration.
 * @returns {ReturnType<typeof createConsumerWorkspace>} Generated layout and its aliases.
 */
function workspace(directory, archive, layout) {
    const { registry } = captureRegistrySnapshot(join(root, 'registry/registry.json'));
    const dependencies = consumerDependencies(root, registry, 'styles');
    const versions = lockedPackageVersions(root);
    for (const name of ['@angular/ssr', '@angular/platform-server', '@angular/router']) {
        const version = versions.get(name);
        assert.ok(version, 'Missing locked version for ' + name);
        dependencies.dependencies[name] = version;
    }
    dependencies.devDependencies[archive.name] = 'file:./cli.tgz';
    const fixture = createConsumerWorkspace(directory, layout, dependencies);
    if (layout === 'single') {
        // Exercise the installer template rather than relying on a preconfigured project.
        rmSync(join(directory, 'iex-ui.config.json'));
    }
    copyFileSync(archive.path, join(directory, 'cli.tgz'));
    return fixture;
}

/**
 * Make static Angular SSR and browser entry points for one app. The sample uses public aliases
 * throughout, including when two Angular applications share independently located UI folders.
 * @param {string} directory Consumer workspace.
 * @param {string} name Application in angular.json.
 * @param {string} prefix Application import root.
 * @returns {void}
 */
function configureApp(directory, name, prefix) {
    const angular = join(directory, 'angular.json');
    const config = readObject(angular);
    const projects = requireObject(config['projects'], 'Angular projects');
    const app = requireObject(projects[name], name);
    const source = app['sourceRoot'];
    assert.ok(typeof source === 'string');
    const architect = requireObject(app['architect'], 'architect');
    const build = requireObject(architect['build'], 'build');
    const options = requireObject(build['options'], 'build options');
    const tsConfig = options['tsConfig'];
    assert.ok(typeof tsConfig === 'string');
    options['server'] = source + '/main.server.ts';
    options['outputMode'] = 'static';
    writeFileSync(angular, JSON.stringify(config));
    const tsPath = join(directory, tsConfig);
    const ts = readObject(tsPath);
    ts['files'] = ['src/main.ts', 'src/main.server.ts'];
    writeFileSync(tsPath, JSON.stringify(ts));
    for (const filename of ['main.ts', 'main.server.ts', 'archive-app.ts']) {
        const template = readFileSync(join(root, 'tests/archive', filename), 'utf8');
        writeFileSync(join(directory, source, filename), template.replaceAll('@ui/', prefix + '/'));
    }
    writeFileSync(
        join(directory, source, 'styles.production.css'),
        'body { --brand: ' + name + '; }\n',
    );
}

/**
 * Wait for Angular to reuse the server-rendered button, then exercise nested portals and focus.
 * Reading the compiled files through Playwright routing avoids exposing a local HTTP listener.
 * @param {string} directory Consumer workspace.
 * @param {string} name Application whose production bundle to open.
 * @param {boolean} narrow Use a 320 CSS pixel viewport for the second brand.
 * @returns {Promise<void>}
 */
async function verifyApp(directory, name, narrow) {
    run(directory, process.execPath, [
        'node_modules/@angular/cli/bin/ng.js',
        'build',
        name,
        '--configuration',
        'production',
        '--progress=false',
    ]);
    const output = join(directory, 'dist', name, 'browser');
    const html = readFileSync(join(output, 'index.html'), 'utf8');
    assert.match(html, /<button\b[^>]*>\s*Choose currency\s*<\/button>/u);
    assert.match(html, /\sngh="/u, 'Missing SSR hydration metadata.');
    assert.match(html, /data-ready="false"/u);
    const { chromium, expect } = await import('@playwright/test');
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage({
            reducedMotion: 'reduce',
            viewport: { width: narrow ? 320 : 1280, height: 800 },
        });
        /** @type {string[]} */
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => {
            if (message.type() === 'error' || message.type() === 'warning') {
                errors.push(message.text());
            }
        });
        await page.route('**/*', async (route) => {
            const url = new URL(route.request().url());
            const path = join(output, basename(url.pathname) || 'index.html');
            if (url.origin !== 'http://localhost' || !existsSync(path)) {
                await route.abort();
                return;
            }
            await route.fulfill({ path });
        });
        await page.addInitScript(() => {
            const observer = new MutationObserver(() => {
                const trigger = document.querySelector('consumer-root[data-ready="false"] button');
                if (trigger) {
                    trigger.setAttribute('data-initial-trigger', 'true');
                    observer.disconnect();
                }
            });
            observer.observe(document, { subtree: true, childList: true });
        });
        await page.goto('http://localhost/');
        await expect(page.locator('consumer-root')).toHaveAttribute('data-ready', 'true');
        await expect(page.locator('body')).toHaveCSS('--brand', name);
        const trigger = page.getByRole('button', { name: 'Choose currency' });
        await expect(trigger).toHaveAttribute('data-initial-trigger', 'true');
        await trigger.press('Enter');
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        const picker = dialog.getByRole('combobox');
        await picker.press('Enter');
        await page.getByRole('option', { name: 'Euro' }).click();
        await expect(picker).toContainText('Euro');
        await expect(dialog).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
    }
}

/**
 * Exercise the real npm shim. This also checks that the tarball preserved the executable bit
 * and declared the correct bin name for package managers.
 * @param {string} owner Workspace with the installed CLI.
 * @param {string} cwd Consumer receiving the operation.
 * @param {string[]} args Command and options.
 * @returns {string} CLI output.
 */
function invoke(owner, cwd, args) {
    const bin = join(owner, 'node_modules/.bin/iex-ui');
    return run(cwd, bin, args);
}

/**
 * Confirm source provenance against the catalog from the installed package. Neither the
 * checkout CLI nor a symlink to its node_modules can satisfy the consumer's runtime imports.
 * @param {string} directory Temporary consumer.
 * @param {ReturnType<typeof cliArchive>} archive Verified package name and tarball path.
 * @param {'npm' | 'pnpm'} manager Used for real CLI and application installation.
 * @returns {Promise<{version: string, revision: string, apps: string[]}>} Tested archive identity.
 */
async function verifyConsumer(directory, archive, manager) {
    const layout = manager === 'npm' ? 'single' : 'multi';
    const apps = layout === 'single' ? ['consumer'] : ['consumer', 'sibling'];
    const { config } = workspace(directory, archive, layout);
    install(directory, manager);
    const installed = join(directory, 'node_modules', archive.name);
    const manifest = readObject(join(installed, 'package.json'));
    const version = manifest['version'];
    const revision = manifest['iexRegistryRevision'];
    assert.equal(manifest['name'], archive.name);
    assert.ok(typeof version === 'string' && version.length > 0);
    assert.ok(typeof revision === 'string' && /^[\da-f]{64}$/u.test(revision));
    const summary = invoke(directory, directory, ['info', '--json', '--project', apps[0]]);
    const info = requireObject(JSON.parse(summary), 'installed CLI metadata');
    assert.equal(info['revision'], revision);
    assert.equal(info['version'], version);

    for (const name of apps) {
        configureApp(directory, name, config.importPrefix ?? '@ui');
        const setup = ['init', '--project', name];
        const before = consumerSnapshot(directory);
        invoke(directory, directory, [...setup, '--dry-run']);
        assert.deepEqual(
            consumerSnapshot(directory),
            before,
            'Initialization preview wrote files.',
        );
        invoke(directory, directory, setup);
    }
    const add = ['add', ...families, '--project', apps[0], '--save-base'];
    const initialized = consumerSnapshot(directory);
    invoke(directory, directory, [...add, '--dry-run']);
    assert.deepEqual(consumerSnapshot(directory), initialized, 'Add preview wrote files.');
    invoke(directory, directory, add);
    const first = consumerSnapshot(directory);
    invoke(directory, directory, add);
    assert.deepEqual(consumerSnapshot(directory), first, 'Repeat installation changed files.');
    const catalog = join(installed, 'catalog');
    const { registry } = captureRegistrySnapshot(join(catalog, 'registry/registry.json'));
    assertInstalledPayload(catalog, directory, config, registry, ['styles', ...families]);
    install(directory, manager);
    for (const app of apps) {
        await verifyApp(directory, app, app === 'sibling');
    }
    return { version, revision, apps };
}

/**
 * Exercise a known publisher-side change in Select's icon import, even when the supplied
 * releases happen to have identical Select code. A separate change to the glyph's class must
 * survive. A local edit on the import line must instead abort the entire transaction.
 * @param {string} directory Disposable application under upgrade.
 * @param {string} candidate Application containing the installed candidate CLI.
 * @param {ReturnType<typeof cliArchive>} archive Candidate or previous CLI for the initial install.
 * @param {string} revision Expected candidate catalog revision.
 * @param {boolean} separate Install the original CLI separately for the cross-release case.
 * @returns {void}
 */
function verifyUpgrade(directory, candidate, archive, revision, separate) {
    workspace(directory, archive, 'single');
    if (separate) {
        install(directory, 'npm');
    }
    const owner = separate ? directory : candidate;
    invoke(owner, directory, ['init']);
    invoke(owner, directory, ['add', ...families, '--save-base', '--release']);
    const config = join(directory, 'iex-ui.config.json');
    writeFileSync(config, JSON.stringify({ ...readObject(config), icons: 'none' }));
    const path = join(directory, 'src/ui/components/select/select-scroll-down-button.component.ts');
    const source = readFileSync(path, 'utf8');
    assert.match(source, /from '@lucide\/icons'/u);
    const styled = source.replace("'bottom-0'", "'bottom-1'");
    assert.notEqual(styled, source, 'Missing the local style fixture.');
    writeFileSync(path, styled);
    const before = consumerSnapshot(directory);
    const restored = consumerSnapshot(directory, true);
    invoke(candidate, directory, ['update', '--merge']);
    assert.deepEqual(consumerSnapshot(directory), before, 'Merge preview wrote files.');
    const update = ['update', '--merge', '--apply', '--backup', '--release'];
    invoke(candidate, directory, update);
    const merged = readFileSync(path, 'utf8');
    assert.match(merged, /'bottom-1'/u, 'The consumer style was lost.');
    assert.match(merged, /utils\/control-symbols/u, 'The upstream icon change was lost.');
    assert.equal(readObject(join(directory, 'iex-ui.lock.json'))['revision'], revision);
    const applied = consumerSnapshot(directory);
    invoke(candidate, directory, ['rollback', '--dry-run']);
    assert.deepEqual(consumerSnapshot(directory), applied, 'Rollback preview wrote files.');
    invoke(candidate, directory, ['rollback', '--apply']);
    assert.deepEqual(consumerSnapshot(directory, true), restored, 'Rollback lost consumer files.');
    writeFileSync(path, styled.replace("'@lucide/icons'", '"@lucide/icons"'));
    const conflict = consumerSnapshot(directory);
    assert.throws(
        () => invoke(candidate, directory, update),
        /Merge conflict: .*select-scroll-down-button\.component\.ts/u,
    );
    assert.deepEqual(
        consumerSnapshot(directory),
        conflict,
        'A failed merge changed the application.',
    );
}

/**
 * Bind the success report to the tested package bytes, even when a release process replaces
 * an input during the run. The report is created only after all applications pass.
 * @param {string[]} args Command options without the Node executable and script path.
 * @returns {Promise<void>}
 */
async function verifyArchive(args) {
    const { values } = parseArgs({
        args,
        options: {
            archive: { type: 'string' },
            public: { type: 'boolean' },
            previous: { type: 'string' },
            report: { type: 'string' },
        },
    });
    for (const value of [values.archive, values.previous, values.report]) {
        if (value !== undefined)
            assert.ok(value.trim(), 'Pass a non-empty archive or report path.');
    }
    if (values.public && !values.archive) throw new Error('Pass --archive with --public.');
    if (values.report && existsSync(values.report)) {
        throw new Error('Choose a new report path to preserve existing verification evidence.');
    }

    const directory = mkdtempSync(join(tmpdir(), 'iex-archive-'));
    try {
        const path = values.archive ?? pack(directory);
        const identity = archiveInputs(path, values.previous);
        const archive = cliArchive(path, values.public ? publicCliPackage : privateCliPackage);
        const previous = values.previous ? cliArchive(values.previous) : archive;
        const npm = join(directory, 'npm');
        const sample = await verifyConsumer(npm, archive, 'npm');
        const independent = consumerSnapshot(npm);
        const shared = await verifyConsumer(join(directory, 'pnpm'), archive, 'pnpm');
        assert.equal(sample.version, shared.version);
        assert.equal(sample.revision, shared.revision);
        verifyUpgrade(
            join(directory, 'upgrade'),
            npm,
            previous,
            sample.revision,
            values.previous !== undefined,
        );
        assert.deepEqual(consumerSnapshot(npm), independent, 'A separate consumer changed.');
        assert.deepEqual(
            archiveInputs(path, values.previous),
            identity,
            'Archive changed during verification.',
        );
        const report = {
            status: 'passed',
            ...identity,
            version: sample.version,
            revision: sample.revision,
            applications: { npm: sample.apps, pnpm: shared.apps },
            upgrade: values.previous ? 'previous-release' : 'same-release',
            checks: archiveChecks,
        };
        if (values.report) {
            recordVerification(values.report, report);
        }
        process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    await verifyArchive(process.argv.slice(2));
}

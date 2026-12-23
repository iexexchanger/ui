// @ts-check
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import {
    assertDeclaredImports,
    captureRegistrySnapshot,
    consumerDependencies,
    createConsumerWorkspace,
} from './verify-consumers.mjs';
import { lockedPackageVersions } from './pnpm-lock.mjs';

/** @typedef {import('../packages/schema/src/index.js').IexUiIconMode} IconMode */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { registry } = captureRegistrySnapshot(join(root, 'registry/registry.json'));
const families = registry.items
    .filter((item) => item.dependencies.includes('@lucide/icons'))
    .map((item) => item.name);
const versions = lockedPackageVersions(root);

/**
 * Expose only explicitly declared dependencies to the consumer. Individual links reuse the
 * workspace's installed packages without making unrelated icon packs or parsers resolvable.
 * @param {string} directory Temporary application root outside the repository.
 * @param {string[]} names Packages declared by this application.
 */
function linkPackages(directory, names) {
    for (const name of names) {
        const destination = join(directory, 'node_modules', name);
        mkdirSync(dirname(destination), { recursive: true });
        symlinkSync(
            join(root, 'node_modules', name),
            destination,
            process.platform === 'win32' ? 'junction' : 'dir',
        );
    }
}

/**
 * Use an app-owned, structural Font Awesome definition with no private packages or artwork.
 * The second named icon deliberately keeps its default to exercise fallback rendering.
 * @param {boolean} fontAwesome Whether to provide the application definition.
 * @returns {string} Angular source shared by the server and browser builds.
 */
function appSource(fontAwesome) {
    const provider = fontAwesome
        ? "provideUiIcons({ ChevronRight: { icon: [20, 20, [], '0', 'M4 2L16 10 4 18Z'] } })"
        : '';
    return `
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiPaginationNextComponent, UiPaginationPreviousComponent } from '@ui/components/pagination';
${fontAwesome ? "import { provideUiIcons } from '@ui/utils';" : ''}

/**
 * Both buttons need accessible names and visible glyphs before hydration, even without Lucide.
 */
@Component({
    selector: 'consumer-root',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiPaginationNextComponent, UiPaginationPreviousComponent],
    providers: [${provider}],
    template: \`
        <ui-pagination-previous text="" ariaLabel="Previous page" />
        <ui-pagination-next text="" ariaLabel="Next page" />
    \`,
})
export class ConsumerRoot {}
`;
}

/**
 * Enable Angular's production browser build and static server rendering in the fixture.
 * @param {string} directory Consumer application directory.
 * @param {boolean} fontAwesome Whether to provide a custom glyph.
 * @param {string[]} files All installed TypeScript sources, including offscreen families.
 */
function configureBuild(directory, fontAwesome, files) {
    const angularPath = join(directory, 'angular.json');
    const angular = JSON.parse(readFileSync(angularPath, 'utf8'));
    const options = angular.projects.consumer.architect.build.options;
    options.server = 'src/main.server.ts';
    options.outputMode = 'static';
    writeFileSync(angularPath, JSON.stringify(angular));
    const tsconfig = join(directory, 'tsconfig.app.json');
    const config = JSON.parse(readFileSync(tsconfig, 'utf8'));
    config.files = [...config.files, 'src/main.server.ts', ...files];
    writeFileSync(tsconfig, JSON.stringify(config));
    writeFileSync(join(directory, 'src/app.ts'), appSource(fontAwesome));
    writeFileSync(
        join(directory, 'src/main.ts'),
        `
import { bootstrapApplication } from '@angular/platform-browser';
import { ConsumerRoot } from './app';
void bootstrapApplication(ConsumerRoot);
`,
    );
    writeFileSync(
        join(directory, 'src/main.server.ts'),
        `
import type { ApplicationRef } from '@angular/core';
import { bootstrapApplication, type BootstrapContext } from '@angular/platform-browser';
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';
import { ConsumerRoot } from './app';

/**
 * Each prerender receives a fresh application so injector overrides cannot leak across builds.
 */
export default function bootstrap(context: BootstrapContext): Promise<ApplicationRef> {
    return bootstrapApplication(ConsumerRoot, {
        providers: [provideServerRendering(withRoutes([{ path: '**', renderMode: RenderMode.Prerender }]))],
    }, context);
}
`,
    );
}

/**
 * Exercise CLI resolution, strict compilation and the rendered SVG and accessible names. The
 * natural-language date parser is intentionally disabled across all four configurations.
 * @param {IconMode} icons Project setting under test.
 */
function verifyConsumer(icons) {
    const directory = mkdtempSync(join(tmpdir(), 'iex-icons-' + icons + '-'));
    const lucide = icons === 'lucide' || icons === 'both';
    const fontAwesome = icons === 'fontawesome' || icons === 'both';
    try {
        const packages = consumerDependencies(root, registry, 'styles');
        for (const name of ['@angular/ssr', '@angular/platform-server', '@angular/router']) {
            const version = versions.get(name);
            assert.ok(version, 'Missing locked version of ' + name);
            packages.dependencies[name] = version;
        }
        const { config } = createConsumerWorkspace(directory, 'single', packages);
        writeFileSync(
            join(directory, 'iex-ui.config.json'),
            JSON.stringify({ ...config, icons, naturalDates: false }),
        );
        const cli = join(root, 'packages/cli/dist/index.js');
        for (const args of [['init'], ['add', ...families]]) {
            execFileSync(process.execPath, [cli, ...args, '--cwd', directory], { cwd: directory });
        }
        const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
        const names = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
        assert.equal(names.includes('@lucide/icons'), lucide);
        assert.ok(!names.some((name) => name.startsWith('@fortawesome/')));
        assert.ok(!names.includes('chrono-node'));
        linkPackages(directory, names);
        assert.equal(existsSync(join(directory, 'node_modules/@lucide/icons')), lucide);
        const lock = JSON.parse(readFileSync(join(directory, 'iex-ui.lock.json'), 'utf8'));
        const files = Object.keys(lock.files).filter((path) => path.endsWith('.ts'));
        assertDeclaredImports(directory, files, manifest, ts);
        configureBuild(directory, fontAwesome, files);
        execFileSync(
            process.execPath,
            [
                join(directory, 'node_modules/@angular/cli/bin/ng.js'),
                'build',
                'consumer',
                '--configuration',
                'production',
                '--stats-json',
                '--progress=false',
            ],
            {
                cwd: directory,
                env: { ...process.env, NG_BUILD_MAX_WORKERS: '1', NG_CLI_ANALYTICS: 'false' },
            },
        );
        const output = join(directory, 'dist/consumer');
        const html = readFileSync(join(output, 'browser/index.html'), 'utf8');
        for (const action of ['Previous page', 'Next page']) {
            assert.ok(html.includes('aria-label="' + action + '"'), icons + ' lost ' + action);
        }
        const expected = lucide ? 'lucide' : 'native';
        assert.deepEqual(
            Array.from(html.matchAll(/<svg\b[^>]*data-provider="([^"]+)"/g), (match) => match[1]),
            [expected, fontAwesome ? 'fontawesome' : expected],
        );
        assert.equal((html.match(/<path\b/g) ?? []).length, 2);
        const stats = readFileSync(join(output, 'browser-stats.json'), 'utf8');
        assert.equal(stats.includes('@lucide/icons/'), lucide);
        assert.doesNotMatch(stats, /chrono-node|@fortawesome\//);
        const browser = join(output, 'browser');
        for (const file of readdirSync(browser).filter((name) => name.endsWith('.js'))) {
            const script = readFileSync(join(browser, file), 'utf8');
            assert.ok(!script.includes('calendar-days'), 'Unused calendar glyph in ' + file);
        }
        console.log('PASS', icons, families.length, 'families,', files.length, 'sources and SSR');
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
}

for (const mode of /** @type {const} */ (['none', 'fontawesome', 'lucide', 'both'])) {
    verifyConsumer(mode);
}

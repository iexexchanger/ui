import {
    chmodSync,
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { componentGuide } from './assistant-guides';
import { writeFilesAtomically } from './fs';
import { runCli } from './index';
import { loadConfig, loadRegistry, registryContentHash } from './registry';

let workspace: string;
let cwd: string;
let root: string;
let target: string;
const original = 'export const alpha = 1;\n// keep\nexport const beta = 2;\n';
const edited = original.replace('alpha = 1', 'alpha = 3');
const revised = original.replace('beta = 2', 'beta = 4');

/**
 * Writes an isolated fixture under the current test directory.
 */
function write(path: string, data: string): void {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
}

/**
 * Publishes a tiny catalog revision with real checksums so each test can change one input at a time.
 */
function publish(source: string, extra = false): void {
    const files = [{ path: 'packages/ui/components/demo/demo.ts', content: source }];
    if (extra) {
        files.push({ path: 'packages/ui/components/demo/extra.ts', content: 'export {};\n' });
    }
    for (const file of files) {
        write(join(root, file.path), file.content);
    }
    const item = {
        name: 'demo',
        type: 'registry:ui',
        title: 'Demo',
        description: 'Review an upgrade.',
        dependencies: [],
        registryDependencies: [],
        files: files.map(({ path }) => ({ path, target: path.slice(12), type: 'registry:ui' })),
        meta: { contentHash: registryContentHash(files), selectors: ['ui-demo'] },
    };
    write(
        join(root, 'registry/registry.json'),
        JSON.stringify({
            name: 'sample',
            version: '1.0.0',
            framework: 'angular',
            homepage: 'https://example.org',
            items: [item],
        }),
    );
    write(
        join(root, 'package.json'),
        JSON.stringify({ name: 'sample', version: '1.0.0', peerDependencies: {} }),
    );
}

/**
 * Exercises argument parsing and the actual command dispatcher without shell output.
 */
function cli(...args: string[]): { code: number; output: string } {
    const lines: string[] = [];
    const code = runCli([...args, '--cwd', cwd], root, {
        stdout: (value) => lines.push(value),
        stderr: (value) => lines.push(value),
    });
    return { code, output: lines.join('\n') };
}

beforeEach(() => {
    workspace = realpathSync(mkdtempSync(join(tmpdir(), 'iex-review-')));
    cwd = join(workspace, 'app');
    root = join(workspace, 'repository');
    target = join(cwd, 'src/ui/components/demo/demo.ts');
    write(join(cwd, 'package.json'), '{"dependencies":{}}');
    cpSync('templates/angular-app/iex-ui.config.json', join(cwd, 'iex-ui.config.json'));
    publish(original);
});

afterEach(() => {
    rmSync(workspace, { recursive: true, force: true });
});

it('traces reverse impact and identifies an external dependency owner', () => {
    root = process.cwd();
    const result = cli('impact', 'button', '--json');
    expect(result.code, result.output).toBe(0);
    expect(JSON.parse(result.output)).toMatchObject({
        affected: expect.arrayContaining([expect.objectContaining({ path: ['input', 'button'] })]),
        packages: expect.arrayContaining([
            expect.objectContaining({ name: '@angular/core', path: ['button'] }),
        ]),
    });
});

it('previews a disjoint merge, records the incoming base and can undo a completed write', () => {
    const add = cli('add', 'demo', '--save-base');
    expect(add.code, add.output).toBe(0);
    write(target, edited);
    const lock = join(cwd, 'iex-ui.lock.json');
    const before = readFileSync(lock, 'utf8');
    publish(revised, true);
    const preview = cli('update', '--merge', '--backup');
    expect(preview.code, preview.output).toBe(0);
    expect(preview.output).toContain('+export const beta = 4;');
    expect(readFileSync(target, 'utf8')).toBe(edited);
    expect(readFileSync(lock, 'utf8')).toBe(before);
    const update = cli('update', '--merge', '--backup', '--apply');
    expect(update.code, update.output).toBe(0);
    const merged = edited.replace('beta = 2', 'beta = 4');
    expect(readFileSync(target, 'utf8')).toBe(merged);
    expect(cli('status').output).toContain('preserve-local');
    expect(cli('rollback', '--dry-run').code).toBe(0);
    expect(readFileSync(target, 'utf8')).toBe(merged);
    write(target, 'local edit');
    expect(cli('rollback', '--apply').code).toBe(1);
    expect(readFileSync(target, 'utf8')).toBe('local edit');
    expect(existsSync(join(dirname(target), 'extra.ts'))).toBe(true);
    write(target, merged);
    const rollback = cli('rollback', '--apply');
    expect(rollback.code, rollback.output).toBe(0);
    expect(readFileSync(target, 'utf8')).toBe(edited);
    expect(readFileSync(lock, 'utf8')).toBe(before);
    expect(existsSync(join(dirname(target), 'extra.ts'))).toBe(false);
    expect(cli('rollback', '--apply').code).toBe(1);
});

it('stops an entire update on overlapping edits or a missing ancestor', () => {
    expect(cli('add', 'demo', '--save-base').code).toBe(0);
    write(target, edited);
    publish(original.replace('alpha = 1', 'alpha = 7'), true);
    const result = cli('update', '--merge', '--apply');
    expect(result.code).toBe(1);
    expect(result.output).toMatch(/conflict/i);
    expect(readFileSync(target, 'utf8')).toBe(edited);
    expect(existsSync(join(dirname(target), 'extra.ts'))).toBe(false);
    expect(cli('update', '--merge', '--force').code).toBe(1);
    rmSync(join(cwd, '.iex-ui/bases'), { recursive: true });
    publish(revised);
    expect(cli('update', '--merge', '--apply').output).toMatch(/without a verified base/i);
    expect(readFileSync(target, 'utf8')).toBe(edited);
});

it('requires a prior installation when asked to record an inverse update', () => {
    expect(cli('update', 'demo', '--backup').code).toBe(1);
    expect(existsSync(target)).toBe(false);
    expect(existsSync(join(cwd, '.iex-ui/rollback.json'))).toBe(false);
});

it('refuses to apply or replace an edited inverse patch', () => {
    expect(cli('add', 'demo').code).toBe(0);
    publish(revised);
    expect(cli('update', '--backup').code).toBe(0);
    const backup = join(cwd, '.iex-ui/rollback.json');
    const altered = readFileSync(backup, 'utf8').replace(
        Buffer.from(original).toString('base64'),
        Buffer.from('unrelated content').toString('base64'),
    );
    write(backup, altered);
    expect(cli('rollback', '--apply').code).toBe(1);
    expect(readFileSync(target, 'utf8')).toBe(revised);
    publish(original);
    expect(cli('update', '--backup').code).toBe(1);
    expect(readFileSync(backup, 'utf8')).toBe(altered);
    expect(readFileSync(target, 'utf8')).toBe(revised);
});

it('keeps a reproducible release record and reports local source drift separately', () => {
    const result = cli('add', 'demo', '--release');
    expect(result.code, result.output).toBe(0);
    const path = join(cwd, '.iex-ui/release.json');
    const initial = readFileSync(path, 'utf8');
    expect(JSON.parse(initial)).toMatchObject({
        schemaVersion: 1,
        registry: { name: 'sample', revision: expect.any(String) },
        sourceRevision: expect.any(String),
        environment: { node: process.versions.node },
        profile: { style: expect.any(String) },
    });
    expect(cli('add', 'demo', '--release').code).toBe(0);
    expect(readFileSync(path, 'utf8')).toBe(initial);
    write(join(cwd, 'iex-profile.json'), '{"customBrand":"private"}');
    const drift = cli('release', '--json');
    expect(drift.output).not.toContain('private');
    expect(JSON.parse(drift.output)).toMatchObject({
        profileChanged: true,
        environmentChanged: false,
        registryChanged: false,
        changed: [],
    });
    write(target, 'local edit');
    const report = cli('release', '--json');
    expect(report.code, report.output).toBe(0);
    expect(JSON.parse(report.output)).toMatchObject({
        changed: ['src/ui/components/demo/demo.ts'],
    });
});

it('marks templates and imports as references, distinguishes unknown dynamic usage and never deletes', () => {
    expect(cli('add', 'demo').code).toBe(0);
    const html = join(cwd, 'src/main.html');
    const ts = join(cwd, 'src/main.ts');
    write(html, '<!-- <ui-demo /> -->');
    const result = cli('inventory', '--json');
    expect(result.code, result.output).toBe(0);
    expect(JSON.parse(result.output)).toMatchObject({ unused: ['demo'] });
    write(html, '<ui-demo />');
    expect(JSON.parse(cli('inventory').output)).toMatchObject({ used: ['demo'] });
    write(html, '');
    write(ts, 'import { alpha } from "./ui/components/demo/demo";');
    expect(JSON.parse(cli('inventory').output)).toMatchObject({ used: ['demo'] });
    write(ts, 'import(path);');
    expect(JSON.parse(cli('inventory').output)).toMatchObject({ uncertain: ['demo'], unused: [] });
    expect(readFileSync(target, 'utf8')).toBe(original);
});

it('migrates only installed module references in the named files when switching prefixes', () => {
    expect(cli('add', 'demo', '--release').code).toBe(0);
    const config = loadConfig(cwd);
    const path = join(cwd, 'iex-ui.config.json');
    write(path, JSON.stringify({ ...config, importPrefix: '@team/ui' }));
    expect(JSON.parse(cli('info', '--json').output)).toMatchObject({ importPrefix: '@team/ui' });
    expect(JSON.parse(cli('release', '--json').output)).toMatchObject({ profileChanged: true });
    const imports = [
        "import { alpha } from '@ui/components/demo/demo';",
        'export * from "@ui/components/demo/demo.js";',
        "type Module = typeof import('@ui/components/demo/demo');",
        "const load = () => import('@ui/components/demo/demo');",
        "const common = require('@ui/components/demo/demo');",
        "import demo = require('@ui/components/demo/demo');",
    ];
    const unchanged = [
        "// import '@ui/components/demo/demo';",
        "const note = '@ui/components/demo/demo';",
        "import '@ui/components/foreign';",
        "import '@ui-sdk/core';",
        "import '@ui-kit/components/demo/demo';",
        "import './ui/components/demo/demo';",
        "import '@ui/../ui/components/demo/demo';",
        "import { Component } from '@angular/core';",
        "@Component({template: '<ui-toggle />'}) class View {}",
    ];
    const page = join(cwd, 'src/page.ts');
    const before = [...imports, ...unchanged].join('\n');
    write(page, before);
    const args = ['codemod', 'src/page.ts', '--from-prefix', '@ui'];
    const preview = cli(...args, '--dry-run');
    expect(preview.code, preview.output).toBe(0);
    expect(preview.output).toContain('@team/ui/components/demo/demo');
    expect(readFileSync(page, 'utf8')).toBe(before);
    expect(cli(...args, '--apply').code).toBe(0);
    expect(readFileSync(page, 'utf8')).toBe(
        [...imports.map((line) => line.replace('@ui/', '@team/ui/')), ...unchanged].join('\n'),
    );
    expect(cli(...args, '--apply').output).toMatch(/no changes/i);
    expect(cli('codemod', 'src/page.ts', '--from-prefix', '../ui', '--apply').code).toBe(1);
    expect(cli('add', 'demo', '--from-prefix', '@ui').code).toBe(1);
    expect(
        cli('codemod', 'src/ui/components/demo/demo.ts', '--from-prefix', '@ui', '--apply').code,
    ).toBe(1);
    expect(readFileSync(target, 'utf8')).toBe(original);
});

it('uses the configured prefix for inventory and calendar migrations without matching lookalikes', () => {
    const config = loadConfig(cwd);
    write(
        join(cwd, 'iex-ui.config.json'),
        JSON.stringify({
            ...config,
            importPrefix: '@team/iex-ui',
            aliases: { ...config.aliases, components: 'design/widgets' },
        }),
    );
    const result = cli('add', 'demo');
    expect(result.code, result.output).toBe(0);
    const page = join(cwd, 'src/page.ts');
    write(page, "export * from '@team/iex-ui-kit/components/demo/demo';");
    expect(JSON.parse(cli('inventory').output)).toMatchObject({ unused: ['demo'] });
    write(page, "type T = typeof import('@team/iex-ui/components/demo/demo.js');");
    expect(JSON.parse(cli('inventory').output)).toMatchObject({ used: ['demo'] });
    const other = "import { UiRangeCalendarComponent as Other } from '@ui/components/calendar';";
    const module = "import { UiRangeCalendarComponent } from '@team/iex-ui/components/calendar';";
    write(page, [other, module].join('\n'));
    const change = cli('codemod', 'src/page.ts', '--apply');
    expect(change.code, change.output).toBe(0);
    expect(readFileSync(page, 'utf8')).toBe(
        [other, module.replace('/calendar', '/range-calendar')].join('\n'),
    );
});

it('rewrites native actions, bindings and moved imports only after explicit review', () => {
    const path = join(cwd, 'src/page.ts');
    const source = [
        "import { Component } from '@angular/core';",
        "import { UiRangeCalendarComponent as Calendar } from '@ui/components/calendar';",
        "const note = '<ui-toggle>Example</ui-toggle>';",
        '@Component({ template: `@if (shown) { <ui-toggle ariaLabel="Label">Toggle</ui-toggle> } <ui-combobox [(values)]="tags" />` })',
        'class Demo {}',
    ].join('\n');
    write(path, source);
    const preview = cli('codemod', 'src/page.ts', '--dry-run');
    expect(preview.code, preview.output).toBe(0);
    expect(preview.output).toContain('uiToggle');
    expect(readFileSync(path, 'utf8')).toBe(source);
    const change = cli('codemod', 'src/page.ts', '--apply');
    expect(change.code, change.output).toBe(0);
    const current = readFileSync(path, 'utf8');
    expect(current).toContain('<button type="button" uiToggle aria-label="Label">Toggle</button>');
    expect(current).toContain('<ui-combobox multiple [(value)]="tags"');
    expect(current).toContain('@ui/components/range-calendar');
    expect(current).toContain('UiRangeCalendarComponent as Calendar');
    expect(current).toContain("const note = '<ui-toggle>Example</ui-toggle>';");
    expect(cli('codemod', 'src/page.ts', '--apply').output).toMatch(/no changes/i);
});

it('refuses ambiguous templates as one transaction', () => {
    const first = join(cwd, 'first.html');
    write(first, '<ui-toggle>Toggle</ui-toggle>');
    write(join(cwd, 'other.html'), '<ui-combobox [values]="x" [value]="y" />');
    expect(cli('codemod', 'first.html', 'other.html', '--apply').code).toBe(1);
    expect(readFileSync(first, 'utf8')).toBe('<ui-toggle>Toggle</ui-toggle>');
    write(first, '<ui-toggle><ui-toggle>Nested</ui-toggle></ui-toggle>');
    expect(cli('codemod', 'first.html', '--apply').code).toBe(1);
    write(first, '<ui-combobox [multiple]="dynamic" [(values)]="tags" />');
    expect(cli('codemod', 'first.html', '--apply').code).toBe(1);
});

/**
 * Supplies a minimal compiled package tree so archive tests never depend on the checkout build.
 */
function preparePackage(): void {
    write(join(root, 'packages/cli/package.json'), '{"name":"cli","version":"1.0.0"}');
    write(join(root, 'packages/cli/src/index.ts'), '');
    write(join(root, 'packages/cli/dist/index.js'), "import '@iexexchanger/iex-ui-schema';");
    write(join(root, 'packages/schema/src/index.ts'), '');
    write(join(root, 'packages/schema/dist/index.js'), 'export {};');
    write(join(root, 'packages/cli/dist/obsolete.js'), 'stale');
    write(join(root, 'THIRD_PARTY_NOTICES.md'), 'acknowledgments');
    write(
        join(root, 'skills/iex-ui/SKILL.md'),
        '---\nname: iex-ui\ndescription: Test the bundled skill.\n---\n\n# Sample guide\n',
    );
    cpSync('templates', join(root, 'templates'), { recursive: true });
    cpSync('registry/schema', join(root, 'registry/schema'), { recursive: true });
}

it('reads the same public skill from the checkout and the staged CLI without copying local settings', () => {
    preparePackage();
    const path = 'skills/iex-ui/SKILL.md';
    const guide = readFileSync(join(root, path), 'utf8');
    write(join(root, 'skills/iex-ui/private.txt'), 'Local notes');
    write(join(cwd, path), 'Application overrides');
    expect(cli('skill')).toEqual({ code: 0, output: guide.trimEnd() });
    const result = cli('pack', 'candidate');
    expect(result.code, result.output).toBe(0);
    root = join(cwd, 'candidate/catalog');
    expect(readFileSync(join(root, path), 'utf8')).toBe(guide);
    expect(existsSync(join(root, 'skills/iex-ui/private.txt'))).toBe(false);
    expect(cli('skill')).toEqual({ code: 0, output: guide.trimEnd() });
    expect(cli('skill', 'install')).toEqual({ code: 1, output: 'Usage: iex-ui skill' });
    expect(readFileSync(join(cwd, path), 'utf8')).toBe('Application overrides');
});

it('stages a versioned CLI with only checked registry files and reusable templates', () => {
    preparePackage();
    const out = join(cwd, 'private-cli');
    const preview = cli('pack', 'private-cli', '--dry-run');
    expect(preview.code, preview.output).toBe(0);
    expect(existsSync(out)).toBe(false);
    const result = cli('pack', 'private-cli');
    expect(result.code, result.output).toBe(0);
    expect(JSON.parse(readFileSync(join(out, 'package.json'), 'utf8'))).toMatchObject({
        name: 'cli',
        version: '1.0.0',
        bin: { 'iex-ui': 'bin/iex-ui.js' },
        dependencies: { '@angular/compiler': expect.any(String) },
        iexRegistryRevision: expect.any(String),
    });
    expect(readFileSync(join(out, 'catalog/packages/ui/components/demo/demo.ts'), 'utf8')).toBe(
        original,
    );
    expect(existsSync(join(out, 'cli/obsolete.js'))).toBe(false);
    expect(cli('pack', 'private-cli').code).toBe(1);
    write(join(root, 'packages/ui/components/demo/demo.ts'), 'modified without a new registry');
    expect(cli('pack', 'other').code).toBe(1);
    expect(existsSync(join(cwd, 'other'))).toBe(false);
});

/**
 * An example can itself display Markdown. Keep its source intact even when the
 * example contains the same relative link as the generated introduction.
 */
it('keeps local component links and identifies gallery sources as checkout paths in packed guides', () => {
    preparePackage();
    const guide = 'docs/components/demo.md';
    const example = 'apps/app/src/app/demo/examples/demo-examples.component.ts';
    const intro = 'Open `/forms` in the gallery to try this example.';
    const link = `[Angular source](../../${example})`;
    const source = [
        '# Demo',
        '',
        '[UiDemo](../../packages/ui/components/demo/demo.ts)',
        '',
        '## Example',
        '',
        `${intro} See the ${link} for imports, state, and event handlers.`,
        '',
        '```html',
        `<ui-demo>See the ${link}</ui-demo>`,
        '```',
        '',
    ].join('\n');
    write(join(root, guide), source);
    write(join(root, example), 'export {};');

    const result = cli('pack', 'private-cli');
    expect(result.code, result.output).toBe(0);
    const catalog = join(cwd, 'private-cli/catalog');
    expect(readFileSync(join(catalog, guide), 'utf8')).toBe(
        source.replace('the ' + link, '`' + example + '` in the iEX UI checkout'),
    );
    const guideText = componentGuide(loadRegistry(catalog), 'demo');
    expect(guideText).toContain(
        '[UiDemo](https://github.com/iexexchanger/ui/blob/2.x/packages/ui/components/demo/demo.ts)',
    );
    expect(guideText).toContain(`<ui-demo>See the ${link}</ui-demo>`);
    expect(existsSync(join(catalog, 'apps'))).toBe(false);
    expect(readFileSync(join(root, guide), 'utf8')).toBe(source);
});

it('includes the notices linked from the shipping manifest without copying the gallery', () => {
    preparePackage();
    const notices = 'THIRD_PARTY_NOTICES.md';
    const licenses = Array.from(
        readFileSync(notices, 'utf8').matchAll(/\]\((apps\/[^)]+)\)/gu),
        (link) => link[1] ?? '',
    );
    expect(licenses).toHaveLength(3);
    cpSync(notices, join(root, notices));
    for (const path of licenses) {
        cpSync(path, join(root, path));
    }
    write(join(root, 'apps/app/public/index.html'), 'Gallery only');
    const output = join(cwd, 'private-cli');
    const result = cli('pack', 'private-cli');
    expect(result.code, result.output).toBe(0);
    expect(readFileSync(join(output, notices))).toEqual(readFileSync(notices));
    for (const path of licenses) {
        expect(readFileSync(join(output, path))).toEqual(readFileSync(path));
    }
    expect(existsSync(join(output, 'apps/app/public/index.html'))).toBe(false);
});

it('fails before writing a package if a referenced notice is unavailable', () => {
    preparePackage();
    write(join(root, 'THIRD_PARTY_NOTICES.md'), '[MIT](apps/app/public/SAMPLE-LICENSE.txt)');
    const result = cli('pack', 'missing-license');
    expect(result.code).toBe(1);
    expect(result.output).toContain('SAMPLE-LICENSE.txt');
    expect(existsSync(join(cwd, 'missing-license'))).toBe(false);
});

it('keeps archive creation out of installed help and directs maintainers to the checkout', () => {
    preparePackage();
    const version = '1.2.0-rc.4';
    expect(cli('pack', 'candidate', '--version', version).code).toBe(0);
    root = join(cwd, 'candidate/catalog');
    const help = cli('--help');
    expect(help.code).toBe(0);
    expect(help.output).toContain('iex-ui mcp');
    expect(help.output).not.toContain('iex-ui pack');
    const result = cli('pack', 'another-package');
    expect(result.code).toBe(1);
    expect(result.output).toContain('checkout');
    expect(result.output).not.toContain('ENOENT');
    expect(existsSync(join(cwd, 'another-package'))).toBe(false);
    const lines: string[] = [];
    const code = runCli(['--version'], root, {
        stdout: (line) => lines.push(line),
        stderr: (line) => lines.push(line),
    });
    expect(code).toBe(0);
    expect(lines).toEqual([version]);
});

it('binds an explicit release version to the archive and its catalog without changing source', () => {
    preparePackage();
    write(join(root, 'docs/components/demo.md'), '# Demo\n');
    write(join(root, 'docs/components/unlisted.md'), '# Internal\n');
    const version = '1.2.0-rc.4';
    const originalInfo = cli('info', '--json').output;
    const preview = cli('pack', 'candidate', '--version', version, '--dry-run');
    expect(preview.code, preview.output).toBe(0);
    expect(existsSync(join(cwd, 'candidate'))).toBe(false);
    const staged = cli('pack', 'candidate', '--version', version);
    expect(staged.code, staged.output).toBe(0);
    expect(staged.output).toBe(preview.output);
    const report = JSON.parse(staged.output);
    expect(report.version).toBe(version);
    const destination = join(cwd, 'candidate');
    expect(JSON.parse(readFileSync(join(destination, 'package.json'), 'utf8'))).toMatchObject({
        version,
        private: true,
        iexRegistryRevision: report.revision,
    });
    expect(cli('info', '--json').output).toBe(originalInfo);
    root = join(destination, 'catalog');
    expect(JSON.parse(cli('info', '--json').output)).toMatchObject({
        version,
        revision: report.revision,
    });
    expect(readFileSync(join(root, 'docs/components/demo.md'), 'utf8')).toBe('# Demo\n');
    expect(existsSync(join(root, 'docs/components/unlisted.md'))).toBe(false);
});

it.each(['next', 'v1.0.0', '1.0.0+ci.1', '1.0.0-01', '../escape'])(
    'rejects the ambiguous package identity %s before writing a release',
    (version: string) => {
        preparePackage();
        expect(cli('pack', 'candidate', '--version', version).code).toBe(1);
        expect(existsSync(join(cwd, 'candidate'))).toBe(false);
    },
);

it('identifies the implicit Angular application in the same pass as its compiler paths', () => {
    const store = {
        projectType: 'application',
        architect: { build: { options: { tsConfig: 'tsconfig.app.json' } } },
    };
    write(join(cwd, 'angular.json'), JSON.stringify({ projects: { store } }));
    expect(JSON.parse(cli('info', '--json').output)).toMatchObject({
        project: 'store',
        tsConfigs: ['tsconfig.app.json'],
    });
    write(join(cwd, 'angular.json'), JSON.stringify({ projects: { store, admin: store } }));
    expect(JSON.parse(cli('info', '--json').output)).toMatchObject({
        project: null,
        tsConfigs: [],
    });
});

it('reports the installed baseline separately from the available catalog and effective options', () => {
    const config = loadConfig(cwd);
    write(
        join(cwd, 'iex-ui.config.json'),
        JSON.stringify({ ...config, icons: 'none', naturalDates: false, importPrefix: '@kit' }),
    );
    expect(cli('add', 'demo').code).toBe(0);
    const installed = JSON.parse(cli('info', '--json').output);
    publish(revised);
    const updated = JSON.parse(cli('info', '--json').output);
    expect(updated).toMatchObject({
        installedItems: 1,
        installed: { items: ['demo'], revision: installed.revision, version: '1.0.0' },
        aliases: config.aliases,
        stylesheet: 'src/tailwind.css',
        importPrefix: '@kit',
        icons: 'none',
        naturalDates: false,
        project: null,
    });
    expect(updated.revision).not.toBe(installed.revision);
    expect(updated).not.toHaveProperty('registries');
});

it('keeps directory contents and all earlier destinations intact on an invalid write', () => {
    const folder = join(cwd, 'src/nested');
    const note = join(folder, 'note.md');
    write(note, 'local notes');
    write(target, edited);
    expect(() =>
        writeFilesAtomically([
            { targetPath: target, contents: revised },
            { targetPath: folder, contents: 'overwrite' },
        ]),
    ).toThrow();
    expect(readFileSync(note, 'utf8')).toBe('local notes');
    expect(readFileSync(target, 'utf8')).toBe(edited);
});

it('recognizes namespace decorators, JavaScript specifiers and inline template usage', () => {
    expect(cli('add', 'demo').code).toBe(0);
    const page = join(cwd, 'src/page.ts');
    for (const source of [
        'export * from "./ui/components/demo/demo.js";',
        'type Result = typeof import("@ui/components/demo/demo.js");',
        'import * as ng from "@angular/core"; @ng.Component({template:"<ui-demo />"}) class View {}',
    ]) {
        write(page, source);
        expect(JSON.parse(cli('inventory', '--json').output), source).toMatchObject({
            used: ['demo'],
            unused: [],
        });
    }
    write(
        page,
        'import * as ng from "@angular/core"; @ng.Component({template: dynamic}) class View {}',
    );
    expect(JSON.parse(cli('inventory', '--json').output)).toMatchObject({
        uncertain: ['demo'],
        unused: [],
        unresolvedFiles: ['src/page.ts'],
    });
});

it('migrates namespace component templates once without rewriting unrelated attributes', () => {
    const page = join(cwd, 'src/page.ts');
    write(
        page,
        'import * as ng from "@angular/core"; @ng.Component({template:"<ui-toggle />"}) class View {}',
    );
    const result = cli('codemod', 'src/page.ts', '--apply');
    expect(result.code, result.output).toBe(0);
    expect(readFileSync(page, 'utf8')).toContain("<button type='button' uiToggle");
    expect(cli('codemod', 'src/page.ts', '--apply').output).toMatch(/no changes/i);
});

it('refuses a lossy rewrite when any supplied file has invalid UTF-8', () => {
    const first = join(cwd, 'first.html');
    const other = join(cwd, 'other.html');
    const broken = Buffer.concat([
        Buffer.from('<ui-toggle>'),
        Buffer.from([0xff]),
        Buffer.from('</ui-toggle>'),
    ]);
    write(first, '<ui-toggle>Toggle</ui-toggle>');
    writeFileSync(other, broken);
    expect(cli('codemod', 'first.html', 'other.html', '--apply').code).toBe(1);
    expect(readFileSync(other)).toEqual(broken);
    expect(readFileSync(first, 'utf8')).toBe('<ui-toggle>Toggle</ui-toggle>');
});

it.runIf(process.platform !== 'win32')(
    'preserves POSIX file permissions through a merge and rejects later mode changes on rollback',
    () => {
        expect(cli('add', 'demo', '--save-base').code).toBe(0);
        write(target, edited);
        chmodSync(target, 0o600);
        publish(revised, true);
        const update = cli('update', '--merge', '--apply', '--backup', '--release');
        expect(update.code, update.output).toBe(0);
        expect(statSync(target).mode & 0o777).toBe(0o600);
        const journal = join(cwd, '.iex-ui/rollback.json');
        const initial = readFileSync(journal);
        expect(cli('update', '--merge', '--apply', '--backup', '--release').code).toBe(0);
        expect(readFileSync(journal)).toEqual(initial);
        chmodSync(target, 0o640);
        const rollback = cli('rollback', '--apply');
        expect(rollback.code, rollback.output).toBe(1);
        expect(readFileSync(journal)).toEqual(initial);
        expect(statSync(target).mode & 0o777).toBe(0o640);
        expect(existsSync(join(dirname(target), 'extra.ts'))).toBe(true);
        chmodSync(target, 0o600);
        expect(cli('rollback', '--apply').code).toBe(0);
        expect(readFileSync(target, 'utf8')).toBe(edited);
        expect(statSync(target).mode & 0o777).toBe(0o600);
    },
);

it.each(['update', 'rollback', 'codemod', 'pack'])(
    'keeps a concurrent edit made while %s displays its plan',
    (command) => {
        expect(cli('add', 'demo').code).toBe(0);
        publish(revised, true);
        const args = [command];
        let destination = target;
        if (command === 'rollback') {
            expect(cli('update', '--backup').code).toBe(0);
            args.push('--apply');
        } else if (command === 'codemod') {
            destination = join(cwd, 'src/view.html');
            write(destination, '<ui-toggle>Toggle</ui-toggle>');
            args.push('src/view.html', '--apply');
        } else if (command === 'pack') {
            preparePackage();
            destination = join(cwd, 'dist/cli/package.json');
            args.push('dist/cli');
        }
        const lock = readFileSync(join(cwd, 'iex-ui.lock.json'));
        let written = false;
        const errors: string[] = [];
        const code = runCli([...args, '--cwd', cwd], root, {
            stdout: () => {
                if (!written) write(destination, 'new local edit');
                written = true;
            },
            stderr: (message) => errors.push(message),
        });
        expect(written, errors.join('\n')).toBe(true);
        expect(code, errors.join('\n')).toBe(1);
        expect(readFileSync(destination, 'utf8')).toBe('new local edit');
        expect(readFileSync(join(cwd, 'iex-ui.lock.json'))).toEqual(lock);
    },
);

it('protects an unknown or damaged release record during preflight and apply', () => {
    expect(cli('add', 'demo', '--release').code).toBe(0);
    publish(revised);
    const path = join(cwd, '.iex-ui/release.json');
    const record = readFileSync(path, 'utf8');
    for (const invalid of [
        '{"schemaVersion":2,"comment":"local metadata"}',
        record.replace('demo/demo.ts', 'demo/renamed.ts'),
    ]) {
        write(path, invalid);
        expect(cli('update', '--release', '--dry-run').code).toBe(1);
        expect(cli('update', '--release').code).toBe(1);
        expect(cli('release', '--json').code).toBe(1);
        expect(readFileSync(path, 'utf8')).toBe(invalid);
        expect(readFileSync(target, 'utf8')).toBe(original);
    }
});

it('checks the saved rollback journal during a dry run', () => {
    expect(cli('add', 'demo').code).toBe(0);
    publish(revised);
    const path = join(cwd, '.iex-ui/rollback.json');
    write(path, '{"schemaVersion":2}');
    expect(cli('update', '--backup', '--dry-run').code).toBe(1);
    expect(readFileSync(target, 'utf8')).toBe(original);
    expect(readFileSync(path, 'utf8')).toBe('{"schemaVersion":2}');
});

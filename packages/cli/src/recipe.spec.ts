import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import {
    designProfile,
    extendProfile,
    getTheme,
    serializeThemeSource,
} from '@iexexchanger/iex-ui-schema';
import { runCli } from './index';
import { hashContents, readInstallManifest } from './installation';
import {
    createInstallOperations,
    loadConfig,
    loadRegistry,
    resolveRegistryItems,
} from './registry';

const directories: string[] = [];
const profile = extendProfile(designProfile(getTheme('graphite')), {
    density: 'compact',
    motion: 'reduced',
    light: { '--font-heading': 'Georgia, serif' },
});
const catalog = loadRegistry(process.cwd()).registry;
const sample = {
    schemaVersion: 1,
    template: 'angular-app',
    catalog: {
        name: catalog.name,
        version: catalog.version,
        revision: hashContents(JSON.stringify(catalog)),
    },
    components: ['button'],
    blocks: {
        'summary-card': hashContents(readFileSync('templates/blocks/summary-card.component.ts')),
    },
    icons: 'lucide',
    naturalDates: true,
    profile,
};

afterEach(() => {
    for (const directory of directories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});

/**
 * Captures the public CLI result so failures can be checked without intercepting process output.
 */
interface RunResult {
    readonly code: number;
    readonly output: string;
}

/**
 * Keeps the application and recipe in a temporary directory with a real Angular layout.
 * Tests can change the input without changing the expected library revision.
 */
function project(input: unknown = sample): {
    readonly cwd: string;
    readonly run: (...options: string[]) => RunResult;
} {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'iex-recipe-test-')));
    directories.push(cwd);
    writeFileSync(join(cwd, 'package.json'), '{"private":true,"dependencies":{}}');
    writeFileSync(
        join(cwd, 'iex-ui.config.json'),
        readFileSync('templates/angular-app/iex-ui.config.json'),
    );
    writeFileSync(join(cwd, 'iex-recipe.json'), JSON.stringify(input));
    mkdirSync(join(cwd, 'src'));
    writeFileSync(join(cwd, 'src/tailwind.css'), '/* Application styles */\n');

    /**
     * Runs the same parser and registry transaction as the installed command.
     */
    function run(...options: string[]): RunResult {
        const lines: string[] = [];
        const code = runCli(
            ['recipe', 'iex-recipe.json', '--cwd', cwd, ...options],
            process.cwd(),
            {
                stdout: (message: string) => lines.push(message),
                stderr: (message: string) => lines.push(message),
            },
        );
        return { code, output: lines.join('\n') };
    }

    return { cwd, run };
}

it('previews by default and atomically applies a pinned profile, block and its dependencies', () => {
    const { cwd, run } = project();
    const preview = run('--json');
    expect(preview.code, preview.output).toBe(0);
    expect(JSON.parse(preview.output)).toMatchObject({
        dryRun: true,
        revision: sample.catalog.revision,
        blocks: ['summary-card'],
        profileDigest: hashContents(serializeThemeSource(profile, 'json')),
    });
    expect(run('--dry-run', '--json')).toEqual(preview);
    expect(readdirSync(join(cwd, 'src'))).toEqual(['tailwind.css']);
    expect(readInstallManifest(cwd)).toBeNull();
    expect(existsSync(join(cwd, 'iex-profile.json'))).toBe(false);
    const applied = run('--apply');
    expect(applied.code, applied.output).toBe(0);
    expect(readInstallManifest(cwd)?.items).toEqual(
        expect.arrayContaining(['button', 'badge', 'card']),
    );
    const css = join(cwd, 'src/tailwind.css');
    const original = readFileSync(css, 'utf8');
    expect(original).toContain('/* Application styles */');
    expect(original).toContain(serializeThemeSource(profile, 'css'));
    expect(readFileSync(join(cwd, 'iex-profile.json'), 'utf8')).toBe(
        serializeThemeSource(profile, 'json'),
    );
    expect(existsSync(join(cwd, 'src/ui/components/blocks/summary-card.component.ts'))).toBe(true);
    expect(existsSync(join(cwd, '.iex-ui/bases'))).toBe(true);
    expect(run('--apply').code).toBe(0);
    expect(readFileSync(css, 'utf8')).toBe(original);
    const modified = original.replace('Georgia, serif', 'Verdana, serif');
    writeFileSync(css, modified);
    expect(run('--apply').output).toMatch(/theme conflict/i);
    expect(readFileSync(css, 'utf8')).toBe(modified);
});

it.each([
    [
        { catalog: { ...sample.catalog, revision: '0'.repeat(64) } },
        /revision.*CLI version or archive/i,
    ],
    [{ blocks: { 'summary-card': '0'.repeat(64) } }, /block.*hash/i],
    [{ icons: 'none' }, /icons/i],
    [{ naturalDates: false }, /naturalDates/i],
    [{ components: ['../outside'] }, /component/i],
    [{ profile: { ...profile, motion: 'unknown' } }, /profile/i],
    [{ unknown: true }, /recipe/i],
] as const)('refuses mismatched recipe data %o without partial writes', (changes, diagnostic) => {
    const { cwd, run } = project({ ...sample, ...changes });
    const result = run('--apply');
    expect(result.code).toBe(1);
    expect(result.output).toMatch(diagnostic);
    expect(readInstallManifest(cwd)).toBeNull();
    expect(readdirSync(join(cwd, 'src'))).toEqual(['tailwind.css']);
    expect(readFileSync(join(cwd, 'src/tailwind.css'), 'utf8')).toBe('/* Application styles */\n');
});

it('copies the pinned source even if the checkout differs and rejects an incomplete snapshot', () => {
    const { cwd } = project();
    const config = loadConfig(cwd);
    const loaded = loadRegistry(process.cwd());
    const verifiedSources = new Map<string, Buffer>();
    for (const item of resolveRegistryItems(loaded, sample.components, config)) {
        for (const file of item.files) {
            verifiedSources.set(file.path, readFileSync(file.path));
        }
    }
    const source = 'packages/ui/components/button/button.component.ts';
    const pinned = Buffer.from('export const verifiedRevision = 1;\n');
    verifiedSources.set(source, pinned);
    const snapshot = { ...loaded, verifiedSources };
    const operations = createInstallOperations(snapshot, config, cwd, sample.components);
    const button = operations.find((file) => file.sourcePath === join(process.cwd(), source));
    expect(button?.contents).toEqual(pinned);

    verifiedSources.delete(source);
    expect(() => createInstallOperations(snapshot, config, cwd, sample.components)).toThrow(
        /missing verified source/i,
    );
});

it('requires a single application before previewing or writing a workspace recipe', () => {
    const { cwd, run } = project({ ...sample, template: 'angular-workspace' });
    const projects = {
        web: {
            projectType: 'application',
            architect: { build: { options: { tsConfig: 'tsconfig.web.json' } } },
        },
        admin: {
            projectType: 'application',
            architect: { build: { options: { tsConfig: 'tsconfig.admin.json' } } },
        },
    };
    writeFileSync(join(cwd, 'angular.json'), JSON.stringify({ projects }));
    writeFileSync(join(cwd, 'tsconfig.web.json'), '{}');
    writeFileSync(join(cwd, 'tsconfig.admin.json'), '{}');

    const preview = run('--dry-run');
    expect(preview.code, preview.output).toBe(1);
    expect(preview.output).toContain('--project');
    expect(run('--apply').code).toBe(1);
    expect(run('--project', 'missing', '--apply').code).toBe(1);
    expect(readdirSync(join(cwd, 'src'))).toEqual(['tailwind.css']);
    expect(readInstallManifest(cwd)).toBeNull();
    expect(existsSync(join(cwd, 'iex-profile.json'))).toBe(false);

    const selected = run('--project', 'web', '--apply');
    expect(selected.code, selected.output).toBe(0);
    expect(readFileSync(join(cwd, 'tsconfig.web.json'), 'utf8')).toContain('@ui/*');
    expect(readFileSync(join(cwd, 'tsconfig.admin.json'), 'utf8')).toBe('{}');
});

it('does not silently ignore a project name outside an Angular workspace', () => {
    const { cwd, run } = project();
    const result = run('--apply', '--project', 'web');
    expect(result.code, result.output).toBe(1);
    expect(result.output).toContain('--project');
    expect(readInstallManifest(cwd)).toBeNull();
});

it('keeps an existing local profile and stops before installing unrelated files', () => {
    const { cwd, run } = project();
    const existing = join(cwd, 'iex-profile.json');
    writeFileSync(existing, 'unrelated local content');
    expect(run('--apply').output).toMatch(/profile conflict/i);
    expect(readFileSync(existing, 'utf8')).toBe('unrelated local content');
    expect(readInstallManifest(cwd)).toBeNull();
    expect(readdirSync(join(cwd, 'src'))).toEqual(['tailwind.css']);
});

it('allows a linked project root while refusing to follow a linked profile destination', () => {
    const { cwd, run } = project();
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'iex-recipe-parent-')));
    directories.push(root);
    const linked = join(root, 'linked');
    symlinkSync(cwd, linked, 'junction');
    const result = run('--cwd', linked, '--dry-run');
    expect(result.code, result.output).toBe(0);
    const local = join(cwd, 'unrelated.json');
    writeFileSync(local, serializeThemeSource(profile, 'json'));
    symlinkSync(local, join(cwd, 'iex-profile.json'));
    expect(run('--apply').output).toMatch(/profile conflict/i);
    expect(readInstallManifest(cwd)).toBeNull();
});

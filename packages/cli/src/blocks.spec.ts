import {
    existsSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { CliContext, CommandOptions } from './commands';
import { getBlock, listBlocks, runBlocks } from './blocks';
import { readInstallManifest } from './installation';

const temporary: string[] = [];
afterEach(() => {
    for (const project of temporary.splice(0)) {
        rmSync(project, { recursive: true, force: true });
    }
});

/**
 * Creates a separate project with different roots for components and shared UI files. Each test
 * uses only its own project and regular registry files.
 */
function createBlockProject() {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'iex-block-')));
    temporary.push(cwd);
    const config = readFileSync('templates/angular-app/iex-ui.config.json', 'utf8');
    writeFileSync(
        join(cwd, 'iex-ui.config.json'),
        config.replace('src/ui/components', 'src/widgets'),
    );
    writeFileSync(join(cwd, 'package.json'), '{"private":true,"dependencies":{}}');

    /**
     * Runs public subcommands with isolated output streams.
     */
    function run(values: readonly string[], options: Partial<CommandOptions> = {}): string {
        const lines: string[] = [];
        const context: CliContext = {
            cwd,
            rootDir: process.cwd(),
            stdout: (line) => lines.push(line),
            stderr: (line) => lines.push(line),
        };
        runBlocks(context, values, {
            json: false,
            dryRun: false,
            force: false,
            template: 'angular-app',
            ...options,
        });
        return lines.join('\n');
    }
    return { cwd, run };
}

describe('CLI blocks', () => {
    it.each([
        ['records-workspace', ['data-table', 'drawer', 'button']],
        ['amount-form', ['decimal-field', 'button']],
        ['account-settings', ['dialog', 'input-primitive', 'button']],
        ['verification-code', ['input-otp', 'button']],
        ['member-invite', ['input-primitive', 'native-select', 'button']],
        ['file-import', ['file-picker', 'button']],
        ['notification-preferences', ['switch', 'button']],
        ['activity-feed', ['load-more', 'button']],
        ['date-range-filter', ['input-primitive', 'button']],
    ] as const)(
        'installs %s independently and leaves the application in charge of its template',
        (name, dependencies) => {
            const { cwd, run } = createBlockProject();
            const path = 'src/widgets/blocks/' + name + '.component.ts';
            const command = ['add', name];
            const result = run(command, { dryRun: true });
            expect(result).toContain('create ' + path);
            expect(existsSync(join(cwd, 'src'))).toBe(false);
            run(command);
            const contents = readFileSync(join(cwd, path), 'utf8');
            expect(contents).toContain("selector: 'iex-" + name + "'");
            expect(contents).not.toContain('@ui/');
            expect(contents).not.toContain('@demo/');
            expect(readInstallManifest(cwd)?.items).toEqual(
                expect.arrayContaining([...dependencies]),
            );
            expect(run(command)).toContain('unchanged ' + path);
            writeFileSync(join(cwd, path), contents + '\n// Keep this local edit.\n');
            expect(() => run(command)).toThrow(/local block conflict/i);
            expect(readFileSync(join(cwd, path), 'utf8')).toContain('Keep this local edit.');
        },
    );

    it('shows the catalog and actual source files without changing the project', () => {
        const { cwd, run } = createBlockProject();
        expect(listBlocks().length).toBeGreaterThanOrEqual(6);
        expect(JSON.parse(run(['list'], { json: true }))).toEqual(listBlocks());
        for (const block of listBlocks()) {
            expect(getBlock(block.name)).toEqual(block);
            const source = run(['view', block.name]);
            expect(source).toContain(block.selector);
            expect(source).toContain('ChangeDetectionStrategy.OnPush');
        }
        expect(() => run(['add', 'not-a-block'])).toThrow(/unknown/i);
        expect(existsSync(join(cwd, 'src'))).toBe(false);
    });

    it('previews the plan without writing files and rewrites imports for the full dependency set', () => {
        const { cwd, run } = createBlockProject();
        const command = ['add', 'search-toolbar', 'empty-state', 'search-toolbar'];
        const path = 'src/widgets/blocks/search-toolbar.component.ts';
        expect(run(command, { dryRun: true })).toContain('create ' + path);
        expect(existsSync(join(cwd, 'src'))).toBe(false);
        run(command);
        const source = readFileSync(join(cwd, path), 'utf8');
        expect(source).toContain('../input/input.directive');
        expect(source).toContain('../button');
        expect(source).not.toContain('@ui/');
        expect(existsSync(join(cwd, 'src/widgets/input/input.directive.ts'))).toBe(true);
        expect(existsSync(join(cwd, 'src/widgets/input/text-input.component.ts'))).toBe(false);
        expect(existsSync(join(cwd, 'src/widgets/blocks/empty-state.component.ts'))).toBe(true);
        expect(readInstallManifest(cwd)?.items).toEqual(
            expect.arrayContaining(['button', 'input-primitive', 'empty']),
        );
        expect(readInstallManifest(cwd)?.items).not.toContain('search-toolbar');
        expect(run(command)).toContain('unchanged ' + path);
    });

    it('a conflict with a locally edited block prevents partial installation of new components', () => {
        const { cwd, run } = createBlockProject();
        run(['add', 'search-toolbar']);
        const file = join(cwd, 'src/widgets/blocks/search-toolbar.component.ts');
        writeFileSync(file, 'local');
        const beforeManifest = readFileSync(join(cwd, 'iex-ui.lock.json'), 'utf8');
        const beforePackage = readFileSync(join(cwd, 'package.json'), 'utf8');
        const next = ['add', 'search-toolbar', 'summary-card'];
        expect(() => run(next)).toThrow(/conflict/i);
        expect(readFileSync(file, 'utf8')).toBe('local');
        expect(existsSync(join(cwd, 'src/widgets/card'))).toBe(false);
        expect(readFileSync(join(cwd, 'iex-ui.lock.json'), 'utf8')).toBe(beforeManifest);
        expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toBe(beforePackage);
        run(next, { force: true });
        expect(readFileSync(file, 'utf8')).toContain('UiButtonComponent');
        expect(existsSync(join(cwd, 'src/widgets/card'))).toBe(true);
    });
});

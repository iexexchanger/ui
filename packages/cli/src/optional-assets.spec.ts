import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { runCli } from './index';
import { readJsonFile } from './fs';
import { requireJsonObject } from './json';

const projects: string[] = [];

afterEach(() => {
    for (const project of projects.splice(0)) {
        rmSync(project, { recursive: true, force: true });
    }
});

/**
 * Uses the same aliases and minimal dependency declarations as a new consumer.
 * @param settings Installation switches to merge with a local project template.
 * @returns Disposable root with utilities outside the component directory.
 */
function project(settings: Readonly<Record<string, unknown>>): string {
    const cwd = mkdtempSync(join(tmpdir(), 'iex-options-'));
    projects.push(cwd);
    const template = requireJsonObject(
        readJsonFile('templates/angular-app/iex-ui.config.json'),
        'template',
    );
    const aliases = requireJsonObject(template['aliases'], 'template aliases');
    const config = { ...template, ...settings, aliases: { ...aliases, utils: 'shared/helpers' } };
    writeFileSync(join(cwd, 'iex-ui.config.json'), JSON.stringify(config));
    writeFileSync(join(cwd, 'package.json'), '{"private":true}');
    return cwd;
}

/**
 * Calls the actual installer, including import rewriting, dependency planning and lock checks.
 * Returns command output for diagnostic assertions.
 */
function install(cwd: string, ...args: string[]): string {
    const lines: string[] = [];
    const result = runCli([...args, '--cwd', cwd], process.cwd(), {
        stdout: (message) => lines.push(message),
        stderr: (message) => lines.push(message),
    });
    expect(result, lines.join('\n')).toBe(0);
    return lines.join('\n');
}

describe('optional assets in consumer installations', () => {
    it('retires the managed parser on opt-out while protecting edits and supporting rollback', () => {
        const cwd = project({ icons: 'none' });
        install(cwd, 'add', 'date-picker');
        const parser = join(cwd, 'src/ui/components/date-picker/natural-date.ts');
        const barrel = join(cwd, 'src/ui/components/date-picker/public-api.ts');
        const config = join(cwd, 'iex-ui.config.json');
        const settings = requireJsonObject(readJsonFile(config), 'application');
        const original = readFileSync(parser, 'utf8');
        expect(original).toContain('chrono-node');
        writeFileSync(config, JSON.stringify({ ...settings, naturalDates: false }));
        const custom = original + '\n// Consumer customization\n';
        writeFileSync(parser, custom);
        expect(install(cwd, 'update', '--dry-run')).toContain(
            'conflict src/ui/components/date-picker/natural-date.ts',
        );
        expect(readFileSync(parser, 'utf8')).toBe(custom);
        writeFileSync(parser, original);
        install(cwd, 'update', '--backup');
        expect(readFileSync(parser, 'utf8')).not.toContain('chrono-node');
        expect(readFileSync(barrel, 'utf8')).not.toContain('./natural-date');
        expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toContain('chrono-node');
        install(cwd, 'rollback', '--apply');
        expect(readFileSync(parser, 'utf8')).toBe(original);
        install(cwd, 'update');
        writeFileSync(config, JSON.stringify(settings));
        install(cwd, 'update');
        expect(readFileSync(parser, 'utf8')).toBe(original);
        expect(readFileSync(barrel, 'utf8')).toContain('./natural-date');
    });

    it.each(['none', 'fontawesome', 'lucide', 'both'])(
        'keeps source and package planning in sync for %s',
        (icons) => {
            const cwd = project({ icons });
            const lucide = icons === 'lucide' || icons === 'both';
            const manifest = join(cwd, 'package.json');
            const source = join(cwd, 'src/ui/components/accordion/accordion.icons.ts');
            const before = readFileSync(manifest, 'utf8');
            const output = install(cwd, 'add', 'accordion', '--dry-run');
            expect(output.includes('@lucide/icons')).toBe(lucide);
            expect(readFileSync(manifest, 'utf8')).toBe(before);
            expect(existsSync(source)).toBe(false);

            install(cwd, 'add', 'accordion');
            const contents = readFileSync(source, 'utf8');
            const dependencies = readFileSync(manifest, 'utf8');
            expect(dependencies.includes('@lucide/icons')).toBe(lucide);
            expect(dependencies).not.toContain('@fortawesome/');
            expect(contents.includes('@lucide/icons')).toBe(lucide);
            expect(contents.includes('../../../../shared/helpers/control-symbols')).toBe(!lucide);
            expect(existsSync(join(cwd, 'shared/helpers/control-symbols.ts'))).toBe(!lucide);

            const lock = join(cwd, 'iex-ui.lock.json');
            const first = readFileSync(lock, 'utf8');
            install(cwd, 'update');
            expect(readFileSync(lock, 'utf8')).toBe(first);
            expect(readFileSync(source, 'utf8')).toBe(contents);
        },
    );

    it('switches existing installations without overwriting local edits or package declarations', () => {
        const cwd = project({});
        install(cwd, 'add', 'accordion');
        const path = join(cwd, 'src/ui/components/accordion/accordion.icons.ts');
        const original = readFileSync(path, 'utf8');
        expect(original).toContain('@lucide/icons');
        const config = join(cwd, 'iex-ui.config.json');
        const settings = requireJsonObject(readJsonFile(config), 'application');
        writeFileSync(config, JSON.stringify({ ...settings, icons: 'none' }));
        const custom = original + '\n// Application override\n';
        writeFileSync(path, custom);
        expect(install(cwd, 'update', '--dry-run')).toContain('conflict ');
        expect(readFileSync(path, 'utf8')).toBe(custom);

        writeFileSync(path, original);
        install(cwd, 'update');
        expect(readFileSync(path, 'utf8')).toContain('shared/helpers/control-symbols');
        expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toContain('@lucide/icons');
        writeFileSync(config, JSON.stringify(settings));
        install(cwd, 'update');
        expect(readFileSync(path, 'utf8')).toBe(original);
    });

    it('skips list and forms internals when Button only uses basic utilities', () => {
        const cwd = project({});
        install(cwd, 'add', 'button');
        const utilities = join(cwd, 'shared/helpers');
        expect(existsSync(join(utilities, 'index.ts'))).toBe(true);
        expect(existsSync(join(utilities, 'native-form-name.ts'))).toBe(false);
        expect(existsSync(join(utilities, 'virtual-list.ts'))).toBe(false);
        expect(readFileSync(join(cwd, 'package.json'), 'utf8')).not.toContain('@angular/forms');
        install(cwd, 'add', 'select');
        expect(existsSync(join(utilities, 'native-form-name.ts'))).toBe(true);
        expect(existsSync(join(utilities, 'virtual-list.ts'))).toBe(true);
    });

    it('installs the date picker without its parser or direct and transitive icon imports', () => {
        const cwd = project({ icons: 'none', naturalDates: false });
        install(cwd, 'add', 'date-picker');
        const date = join(cwd, 'src/ui/components/date-picker');
        expect(existsSync(join(date, 'natural-date.ts'))).toBe(false);
        expect(readFileSync(join(date, 'public-api.ts'), 'utf8')).not.toContain('natural-date');
        expect(readFileSync(join(cwd, 'package.json'), 'utf8')).not.toMatch(/chrono-node|@lucide/);
        expect(readFileSync(join(date, '../calendar/calendar.component.ts'), 'utf8')).toContain(
            'shared/helpers/control-symbols',
        );
    });
});

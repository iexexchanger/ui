import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compileString } from 'sass';
import { getTheme, parseTheme, serializeTheme } from '@iexexchanger/iex-ui-schema';
import { afterEach, describe, expect, it } from 'vitest';
import type { CliContext, CommandOptions } from './commands';
import { runTheme } from './theme';

const projects: string[] = [];
const css = '@import "tailwindcss";\n\n:root { --external: red; }\n';

afterEach(() => {
    for (const project of projects.splice(0)) {
        rmSync(project, { recursive: true, force: true });
    }
});

/**
 * Creates a local project with its own CSS and captures only public CLI output.
 */
function createThemeProject() {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'iex-theme-')));
    projects.push(cwd);
    mkdirSync(join(cwd, 'src'));
    const stylesheet = join(cwd, 'src/tailwind.css');
    writeFileSync(stylesheet, css);
    writeFileSync(
        join(cwd, 'iex-ui.config.json'),
        readFileSync('templates/angular-app/iex-ui.config.json'),
    );

    /**
     * Runs a command with normal arguments without modifying the test process.
     */
    function run(values: readonly string[], options: Partial<CommandOptions> = {}): string {
        const lines: string[] = [];
        const context: CliContext = {
            cwd,
            rootDir: process.cwd(),
            stdout: (line) => lines.push(line),
            stderr: (line) => lines.push(line),
        };
        runTheme(context, values, {
            json: false,
            dryRun: false,
            force: false,
            template: 'angular-app',
            ...options,
        });
        return lines.join('\n');
    }
    return { cwd, stylesheet, run };
}

describe('CLI theme', () => {
    it('lists presets and emits compilable SCSS without writing files', () => {
        const { stylesheet, run } = createThemeProject();
        expect(JSON.parse(run(['list'], { json: true }))).toContain('teal');
        expect(parseTheme(run(['show', 'teal']))).toEqual(getTheme('teal'));
        const scss = run(['export', 'indigo', 'scss']);
        expect(compileString(scss).css).toContain('--primary: #4338ca;');
        expect(readFileSync(stylesheet, 'utf8')).toBe(css);
        expect(() => run(['apply', 'missing'])).toThrow(/unknown/i);
        expect(() => run(['export', 'teal', 'js'])).toThrow(/format/i);
    });

    it('replaces only the managed section and avoids duplicate styles on reapplication', () => {
        const { stylesheet, run } = createThemeProject();
        expect(run(['apply', 'teal'], { dryRun: true })).toContain('src/tailwind.css');
        expect(readFileSync(stylesheet, 'utf8')).toBe(css);
        run(['apply', 'teal']);
        const first = readFileSync(stylesheet, 'utf8');
        expect(first.startsWith(css)).toBe(true);
        expect(first).toContain(serializeTheme(getTheme('teal'), 'css'));
        run(['apply', 'teal']);
        expect(readFileSync(stylesheet, 'utf8')).toBe(first);
        const extra = 'footer { margin: 0; }\n';
        writeFileSync(stylesheet, first + extra);
        run(['apply', 'violet']);
        const next = readFileSync(stylesheet, 'utf8');
        expect(next).toContain(serializeTheme(getTheme('violet'), 'css'));
        expect(next).not.toContain(serializeTheme(getTheme('teal'), 'css'));
        expect(next.endsWith(extra)).toBe(true);
        const edited = next.replace('#6d28d9', '#000000');
        writeFileSync(stylesheet, edited);
        expect(() => run(['apply', 'indigo'])).toThrow(/conflict/i);
        expect(readFileSync(stylesheet, 'utf8')).toBe(edited);
        run(['apply', 'indigo'], { force: true });
        expect(readFileSync(stylesheet, 'utf8').startsWith(css)).toBe(true);
        expect(readFileSync(stylesheet, 'utf8').endsWith(extra)).toBe(true);
        expect(readFileSync(stylesheet, 'utf8')).toContain(
            serializeTheme(getTheme('indigo'), 'css'),
        );
    });

    it('loads a validated custom theme, rejects incomplete input, and protects unrelated exports', () => {
        const { run, cwd, stylesheet } = createThemeProject();
        const path = join(cwd, 'custom.json');
        run(['export', 'teal', 'json', 'custom.json'], { dryRun: true });
        expect(existsSync(path)).toBe(false);
        run(['export', 'teal', 'json', 'custom.json']);
        const original = readFileSync(path, 'utf8');
        expect(parseTheme(original)).toEqual(getTheme('teal'));
        expect(() => run(['export', 'violet', 'json', 'custom.json'])).toThrow(/conflict/i);
        expect(readFileSync(path, 'utf8')).toBe(original);
        writeFileSync(path, '{}');
        expect(() => run(['import', 'custom.json'])).toThrow();
        expect(readFileSync(stylesheet, 'utf8')).toBe(css);
        writeFileSync(path, original.replace('#0f766e', '#276795'));
        run(['import', 'custom.json']);
        expect(readFileSync(stylesheet, 'utf8')).toContain('--primary: #276795;');
        expect(() => run(['export', 'teal', 'css', 'src/tailwind.css'], { force: true })).toThrow();
    });
});

describe('Portable design profiles', () => {
    it('applies an extended profile and preserves its recipe outside the stylesheet', () => {
        const { cwd, run, stylesheet } = createThemeProject();
        const profile = {
            ...getTheme('teal'),
            schemaVersion: 2,
            light: {
                ...getTheme('teal').light,
                '--chart-1': '#224466',
                '--font-heading': 'Georgia, serif',
                '--primary-button-bg-color': '{primary}',
            },
            density: 'compact',
            motion: 'reduced',
            editor: { create: { fontHeading: 'georgia' } },
        };
        const file = join(cwd, 'profile.json');
        writeFileSync(file, JSON.stringify(profile));
        run(['import', 'profile.json'], { dryRun: true });
        expect(readFileSync(stylesheet, 'utf8')).toBe(css);
        run(['import', 'profile.json']);
        const result = readFileSync(stylesheet, 'utf8');
        expect(result).toContain('--chart-1: #224466;');
        expect(result).toContain('--font-heading: Georgia, serif;');
        expect(result).toContain('--primary-button-bg-color: #0f766e;');
        expect(result).toContain('--motion-duration-normal: 0ms;');
        expect(result).not.toContain('fontHeading');
        expect(JSON.parse(run(['show', 'profile.json']))).toEqual(profile);
        run(['import', 'profile.json']);
        expect(readFileSync(stylesheet, 'utf8')).toBe(result);
        writeFileSync(
            file,
            JSON.stringify({
                ...profile,
                dark: { ...profile.dark, '--font-sans': 'x; color: red' },
            }),
        );
        expect(() => run(['import', 'profile.json'])).toThrow();
        expect(readFileSync(stylesheet, 'utf8')).toBe(result);
    });
});

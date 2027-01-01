import { parseTheme, UI_THEME_TOKENS } from '@iexexchanger/iex-ui-schema';
import { describe, expect, it } from 'vitest';

import { DEFAULT_DESIGN } from '../create-design';
import { createTheme } from '../create-theme';
import { projectCommands, projectFile, validProjectName } from './export-plan';
import type { ExportPlan } from './export-plan';

const design = {
    ...DEFAULT_DESIGN,
    theme: 'emerald',
    chartColor: 'blue',
    dir: 'rtl',
    mode: 'dark',
    fontHeading: 'georgia',
} as const;
const plan: ExportPlan = {
    name: 'demo-app',
    layout: 'app',
    manager: 'pnpm',
    design,
    theme: createTheme(design),
    shareUrl: 'https://example.test/create?theme=emerald',
};

describe('Angular project export', () => {
    it('records optional packages independently of the preview glyph style', () => {
        for (const icons of ['none', 'lucide', 'both', 'fontawesome'] as const) {
            const selected: ExportPlan = { ...plan, icons, naturalDates: false };
            const steps = projectCommands(selected, 'recipe').split('\n');
            expect(steps[3]).toBe('pnpm install');
            expect(steps[4]).toBe(
                `# Check iex-ui.config.json for "icons": "${icons}", "naturalDates": false`,
            );
            expect(steps[5]).toContain('recipe iex-recipe.json --dry-run');
            const recipe: unknown = JSON.parse(projectFile(selected, 'recipe').content);
            expect(recipe).toMatchObject({
                icons,
                naturalDates: false,
                profile: { editor: { create: { iconLibrary: plan.design.iconLibrary } } },
            });
        }
    });

    it('provides a review step for the selected workspace blocks and pinned design', () => {
        const selected: ExportPlan = {
            ...plan,
            layout: 'workspace',
            blocks: ['summary-card'],
        };
        const command = projectCommands(selected, 'recipe');
        expect(command).toContain('iex-ui init --template angular-workspace --project web');
        expect(command).toContain('iex-ui recipe iex-recipe.json --project web --dry-run');
        expect(command).not.toContain('--apply');
        const file = projectFile(selected, 'recipe');
        expect(file.name).toBe('iex-recipe.json');
        expect(JSON.parse(file.content)).toMatchObject({
            template: 'angular-workspace',
            blocks: { 'summary-card': expect.stringMatching(/^[a-f0-9]{64}$/) },
        });
        expect(() => projectFile({ ...plan, blocks: ['unknown'] }, 'recipe')).toThrow();
    });

    it('installs the public CLI by name and runs it locally in the receiving project with the selected package manager', () => {
        for (const [manager, install, cli] of [
            ['npm', 'npm install --save-dev', 'npm exec -- iex-ui'],
            ['pnpm', 'pnpm add -D', 'pnpm exec iex-ui'],
            ['yarn', 'yarn add -D', 'yarn iex-ui'],
            ['bun', 'bun add --dev', 'bun run iex-ui'],
        ] as const) {
            const selected = { ...plan, manager };
            const setup = ['cd demo-app', install + ' @iexexchanger/ui-cli'];
            const theme = cli + ' theme import iex-theme.json';
            expect(projectCommands(selected, 'install').split('\n')).toEqual([
                ...setup,
                cli + ' init --template angular-app',
                ...(manager === 'pnpm' ? ['pnpm install'] : []),
                cli + ' add button',
                theme,
                manager + ' install',
            ]);
            expect(projectCommands(selected, 'theme')).toBe('cd demo-app\n' + theme);
            const recipe = projectCommands(selected, 'recipe').split('\n');
            expect(recipe.slice(0, 3)).toEqual([...setup, cli + ' init --template angular-app']);
            expect(recipe.at(-1)).toBe(cli + ' recipe iex-recipe.json --dry-run');
        }
    });

    it('selects the workspace app for both setup and component installation', () => {
        const selected = { ...plan, layout: 'workspace' } as const;
        for (const checkout of [true, false]) {
            const commands = projectCommands({ ...selected, checkout }, 'install');
            expect(commands).toMatch(/init .*--template angular-workspace --project web/);
            expect(commands).toMatch(/add button .*--project web/);
        }
    });

    it('does not apply light-only button overrides to a dark project', () => {
        const light = { ...plan.theme.light, '--primary-button-bg-color': '#345678' };
        const css = projectFile({ ...plan, theme: { ...plan.theme, light } }, 'css').content;
        expect(css.match(/^:root \{[^}]*\}/)?.[0]).not.toContain('--primary-button-bg-color');
        expect(css).toMatch(
            /:root:where\(:not\(\.dark\)\) \{[^}]*--primary-button-bg-color: #345678/,
        );
    });

    it('exports dark-only Typeset properties without overriding the other mode', () => {
        const dark = { ...plan.theme.dark, '--ui-text-size': '18px', '--ui-text-leading': '1.9' };
        const css = projectFile({ ...plan, theme: { ...plan.theme, dark } }, 'css').content;
        expect(css).toContain('font-size: var(--ui-text-size');
        expect(css).toContain('line-height: var(--ui-text-leading');
    });

    it('exports 13 CLI tokens per scheme, the remaining variables as CSS, and options in the recipe', () => {
        const cli = parseTheme(projectFile(plan, 'cli').content);
        const css = projectFile(plan, 'css').content;
        expect(css).toMatch(/^:root \{/);
        expect(css).toContain('.dark {');
        expect(css).not.toContain('https://');
        for (const mode of ['light', 'dark'] as const) {
            expect(Object.keys(cli[mode])).toHaveLength(UI_THEME_TOKENS.length);
            expect(cli[mode]['--primary']).toBe(plan.theme[mode]['--primary']);
            expect(css).toContain('--chart-1: ' + plan.theme[mode]['--chart-1'] + ';');
        }
        expect(JSON.parse(projectFile(plan, 'settings').content)).toMatchObject({
            schemaVersion: 1,
            design,
            shareUrl: plan.shareUrl,
        });
        const fonts = projectFile(plan, 'fonts').content;
        expect(fonts).toContain('--font-heading: Georgia');
        expect(fonts).not.toContain('--primary:');
    });

    it('separates commands for the downloaded application from commands run in the iEX UI checkout', () => {
        for (const manager of ['pnpm', 'npm', 'yarn', 'bun'] as const) {
            const selected = { ...plan, manager, checkout: true };
            expect(projectCommands(selected, 'start')).toBe(
                'cd demo-app\n' + manager + ' install\n' + manager + ' run start',
            );
            const command = projectCommands(selected, 'install');
            expect(command).toContain('pnpm run cli init --cwd ../demo-app --template angular-app');
            expect(command).toContain('pnpm run cli add button --cwd ../demo-app');
            expect(command).toContain('pnpm run cli theme import iex-theme.json --cwd ../demo-app');
            expect(command).toContain('cd ../demo-app\n' + manager + ' install');
        }
        expect(projectCommands({ ...plan, layout: 'workspace' }, 'install')).toContain(
            '--template angular-workspace --project web',
        );
        expect(projectCommands({ ...plan, checkout: true }, 'theme')).toBe(
            'pnpm run cli theme import iex-theme.json --cwd ../demo-app',
        );
        expect(projectCommands({ ...plan, checkout: true }, 'recipe')).toContain(
            'pnpm run cli recipe iex-recipe.json --cwd ../demo-app --dry-run',
        );
        const settings = projectFile(plan, 'settings');
        expect(settings.name).toBe('iex-design.json');
        expect(JSON.parse(settings.content).shareUrl).toBe(plan.shareUrl);
        expect(projectCommands(plan, 'start')).not.toContain(plan.shareUrl);
    });

    it('validates folder names before using them in commands and ZIP paths', () => {
        expect(validProjectName('my-app-2')).toBe(true);
        for (const name of [
            '',
            '../path',
            'app;ls',
            'app\nwhoami',
            'con',
            '-foo',
            'a'.repeat(65),
        ]) {
            expect(validProjectName(name)).toBe(false);
            expect(() => projectCommands({ ...plan, name }, 'start')).toThrow();
        }
    });
});

it('retains both chart color and heading typeface in a profile without embedding the share link', () => {
    const file = projectFile(plan, 'profile');
    expect(file.name).toBe('iex-profile.json');
    expect(file.content).not.toContain('https:');
    expect(JSON.parse(file.content)).toMatchObject({
        schemaVersion: 2,
        editor: { create: { fontHeading: 'georgia', chartColor: 'blue' } },
        light: {
            '--chart-1': plan.theme.light['--chart-1'],
            '--font-heading': plan.theme.light['--font-heading'],
        },
    });
});

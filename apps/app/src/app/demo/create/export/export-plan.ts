import { parseTheme, serializeTheme, UI_THEME_TOKENS } from '@iexexchanger/iex-ui-schema';

import type { CreateDesign } from '../create-design';
import type { CreateTheme } from '../create-theme';

/**
 * Combines Angular settings and the preset snapshot at export time. Works independently of
 * browser state and the active editor panel.
 */
export interface ExportPlan {
    readonly name: string;
    readonly layout: 'app' | 'workspace';
    readonly manager: 'pnpm' | 'npm' | 'yarn' | 'bun';
    readonly design: CreateDesign;
    readonly theme: CreateTheme;
    readonly shareUrl: string;
}

/**
 * A file ready to copy or save. The same name identifies it in the downloaded archive.
 */
export interface ProjectFile {
    readonly name: string;
    readonly content: string;
}

export type FileKind = 'css' | 'cli' | 'settings' | 'fonts';
export type CommandKind = 'start' | 'install' | 'theme';

/**
 * Validates the name before using it in commands or as the ZIP root. Excludes relative paths,
 * shell metacharacters, and Windows device names.
 *
 * @param name Package and folder name without a parent path.
 * @returns Whether the name works on all supported platforms.
 */
export function validProjectName(name: string): boolean {
    return (
        name.length <= 64 &&
        /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name) &&
        !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(name)
    );
}

/**
 * Selects exactly the semantic tokens accepted by theme import. Shared schema validation keeps
 * the builder and CLI in sync.
 *
 * @param theme Both palettes, including dimensions, menu variables, and chart colors.
 * @returns JSON file ready for the theme import command.
 */
function cliTheme(theme: CreateTheme): string {
    const snapshot = parseTheme({
        schemaVersion: 1,
        light: Object.fromEntries(UI_THEME_TOKENS.map((key) => [key, theme.light[key]])),
        dark: Object.fromEntries(UI_THEME_TOKENS.map((key) => [key, theme.dark[key]])),
    });
    return serializeTheme(snapshot, 'json');
}

/**
 * Generates overrides for both color schemes to load after the foundation styles. Font stacks
 * use local typefaces with system fallbacks.
 *
 * @param theme Variables from the confirmed preview.
 * @param fontsOnly Whether to override only the existing page's typography.
 * @returns CSS to append to the global stylesheet.
 */
function stylesheet(theme: CreateTheme, fontsOnly: boolean): string {
    const css: string[] = [];
    for (const mode of ['light', 'dark'] as const) {
        css.push(mode === 'light' ? ':root {' : '.dark {');
        if (!fontsOnly) {
            css.push('    color-scheme: ' + mode + ';');
        }
        for (const [key, value] of Object.entries(theme[mode])) {
            if (!fontsOnly || key.startsWith('--font-')) {
                css.push('    ' + key + ': ' + value + ';');
            }
        }
        css.push('}', '');
    }
    css.push(
        'body { font-family: var(--font-sans); }',
        ':where(h1, h2, h3, h4, h5, h6) { font-family: var(--font-heading); }',
        ':where(pre, code, kbd, samp) { font-family: var(--font-mono); }',
    );
    if (!fontsOnly) {
        css.push(':where(button, [role="button"]):enabled { cursor: var(--cursor-pointer); }');
    }
    return css.join('\n') + '\n';
}

/**
 * Separates the extended theme, CLI tokens, and reproducible project recipe. The project URL
 * stays in the JSON data and never enters CSS or commands.
 *
 * @param plan Current editor snapshot.
 * @param kind Intended use of the file.
 * @returns Matching filename and contents for the export dialog and ZIP archive.
 */
export function projectFile(plan: ExportPlan, kind: FileKind): ProjectFile {
    switch (kind) {
        case 'cli':
            return { name: 'iex-theme.json', content: cliTheme(plan.theme) };
        case 'css':
            return { name: 'iex-theme.css', content: stylesheet(plan.theme, false) };
        case 'fonts':
            return { name: 'iex-fonts.css', content: stylesheet(plan.theme, true) };
        case 'settings':
            return {
                name: 'iex-design.json',
                content:
                    JSON.stringify(
                        { schemaVersion: 1, design: plan.design, shareUrl: plan.shareUrl },
                        null,
                        2,
                    ) + '\n',
            };
    }
}

/**
 * Separates application dependency installation from CLI commands run in the iEX UI checkout.
 * The CLI always uses the pinned pnpm version regardless of the application's package manager.
 *
 * @param plan Folder, package manager, and project structure settings.
 * @param kind Setup step for which to display commands.
 * @returns Commands to start the app or install the selected settings.
 * @throws Error if the project directory name is invalid.
 */
export function projectCommands(plan: ExportPlan, kind: CommandKind): string {
    const { name, manager, layout } = plan;
    if (!validProjectName(name)) {
        throw new Error('Choose a valid project name.');
    }
    const start = ['cd ' + name, manager + ' install', manager + ' run start'].join('\n');
    const cwd = ' --cwd ../' + name;
    const apply = 'pnpm run cli theme import iex-theme.json' + cwd;
    switch (kind) {
        case 'start':
            return start;
        case 'install': {
            const template =
                layout === 'workspace' ? 'angular-workspace --project web' : 'angular-app';
            return [
                'pnpm run cli init' + cwd + ' --template ' + template,
                'pnpm run cli add button' + cwd,
                apply,
                'cd ../' + name,
                manager + ' install',
            ].join('\n');
        }
        case 'theme':
            return apply;
    }
}

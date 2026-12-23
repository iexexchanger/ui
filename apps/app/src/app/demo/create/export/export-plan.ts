import {
    parseTheme,
    serializeTheme,
    UI_THEME_TOKENS,
    designProfile,
    serializeThemeSource,
    type UiDesignProfile,
} from '@iexexchanger/iex-ui-schema';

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
    /** Preserves source aliases and typography from the shared session when available. */
    readonly profile?: UiDesignProfile;
    readonly shareUrl: string;
}

/**
 * A file ready to copy or save. The same name identifies it in the downloaded archive.
 */
export interface ProjectFile {
    readonly name: string;
    readonly content: string;
}

export type FileKind = 'css' | 'cli' | 'settings' | 'fonts' | 'profile';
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
 * Uses the same palette and typography rules as CLI import. The starter also sets the
 * browser color scheme and the cursor selected in Create. A font-only download keeps
 * the project's existing sizes, spacing and colors.
 *
 * @param theme Resolved values from the current preview.
 * @param fontsOnly Limit the file to the three typeface selectors.
 */
function stylesheet(theme: CreateTheme, fontsOnly: boolean): string {
    if (!fontsOnly) {
        const profile = designProfile({
            ...theme,
            schemaVersion: 2,
            density: 'default',
            motion: 'system',
            editor: {},
        });
        return [
            serializeThemeSource(profile, 'css'),
            ':root { color-scheme: light; }',
            '.dark { color-scheme: dark; }',
            ':where(button, [role="button"]):enabled { cursor: var(--cursor-pointer); }',
            '',
        ].join('\n');
    }
    const css: string[] = [];
    for (const mode of ['light', 'dark'] as const) {
        css.push(mode === 'light' ? ':root {' : '.dark {');
        for (const [key, value] of Object.entries(theme[mode])) {
            if (key.startsWith('--font-')) css.push('    ' + key + ': ' + value + ';');
        }
        css.push('}', '');
    }
    css.push(
        'body { font-family: var(--font-sans); }',
        ':where(h1, h2, h3, h4, h5, h6) { font-family: var(--font-heading); }',
        ':where(pre, code, kbd, samp) { font-family: var(--font-mono); }',
    );
    return css.join('\n') + '\n';
}

/**
 * Separates resolved styles, the backward-compatible CLI palette, the editor recipe and the complete profile. The project URL
 * stays in the JSON data and never enters CSS or commands.
 *
 * @param plan Current editor snapshot.
 * @param kind Intended use of the file.
 * @returns Matching filename and contents for the export dialog and ZIP archive.
 */
export function projectFile(plan: ExportPlan, kind: FileKind): ProjectFile {
    switch (kind) {
        case 'profile': {
            const profile =
                plan.profile ??
                designProfile({
                    ...plan.theme,
                    schemaVersion: 2,
                    density: 'default',
                    motion: 'system',
                    editor: { create: { ...plan.design } },
                });
            return { name: 'iex-profile.json', content: serializeThemeSource(profile, 'json') };
        }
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

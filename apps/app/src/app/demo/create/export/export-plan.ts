import {
    parseTheme,
    serializeTheme,
    UI_THEME_TOKENS,
    designProfile,
    serializeThemeSource,
    type IexUiIconMode,
    type UiDesignProfile,
} from '@iexexchanger/iex-ui-schema';

import { BLOCK_HASHES, RECIPE_CATALOG } from '../../../recipe-catalog.generated';
import { UI_CLI_PACKAGE, UI_CLI_RUNNER } from '../../cli-package';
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
    /** Run commands from an adjacent iEX UI checkout instead of the target application. */
    readonly checkout?: boolean;
    readonly design: CreateDesign;
    readonly theme: CreateTheme;
    /** Preserves source aliases and typography from the shared session when available. */
    readonly profile?: UiDesignProfile;
    readonly shareUrl: string;
    /**
     * Optional application-owned templates. Each entry refers to a block packaged alongside
     * the current catalog. The default recipe installs only Button and the theme.
     */
    readonly blocks?: readonly string[];
    /**
     * Match the receiving application's optional packages. These settings are independent
     * of the appearance of the sample icons in Create.
     */
    readonly icons?: IexUiIconMode;
    readonly naturalDates?: boolean;
}

/**
 * A file ready to copy or save. The same name identifies it in the downloaded archive.
 */
export interface ProjectFile {
    readonly name: string;
    readonly content: string;
}

export type FileKind = 'css' | 'cli' | 'settings' | 'fonts' | 'profile' | 'recipe';
export type CommandKind = 'start' | 'install' | 'theme' | 'recipe' | 'reuse';

const installCli = {
    npm: 'npm install --save-dev --save-exact',
    pnpm: 'pnpm add -D -E',
    yarn: 'yarn add -D -E',
    bun: 'bun add --dev --exact',
} as const;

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
 * Preserves references when a profile exists. A caller with only rendered palettes still
 * receives a complete, validated document with the original Create settings.
 */
function projectProfile(plan: ExportPlan): UiDesignProfile {
    return designProfile(
        plan.profile ?? {
            ...plan.theme,
            schemaVersion: 2,
            density: 'default',
            motion: 'system',
            editor: { create: { ...plan.design } },
        },
    );
}

/**
 * Use the same optional dependencies in the downloaded file and setup instructions.
 * A fresh init uses the standard application defaults until the owner changes them.
 */
function recipeOptions(plan: ExportPlan): { icons: IexUiIconMode; naturalDates: boolean } {
    return { icons: plan.icons ?? 'lucide', naturalDates: plan.naturalDates ?? true };
}

/**
 * Records catalog identity and the source digest of each selected block. Keep the design
 * portable across project names, machines and package managers by excluding local paths.
 */
function installationRecipe(plan: ExportPlan): ProjectFile {
    const blocks: Record<string, string> = {};
    for (const name of [...new Set(plan.blocks)].sort()) {
        const digest = BLOCK_HASHES[name];
        if (!digest || !Object.hasOwn(BLOCK_HASHES, name)) {
            throw new Error('Unknown block in this catalog.');
        }
        blocks[name] = digest;
    }
    const recipe = {
        schemaVersion: 1,
        catalog: RECIPE_CATALOG,
        template: plan.layout === 'workspace' ? 'angular-workspace' : 'angular-app',
        components: ['button'],
        blocks,
        ...recipeOptions(plan),
        profile: projectProfile(plan),
    };
    return { name: 'iex-recipe.json', content: JSON.stringify(recipe, null, 2) + '\n' };
}

/**
 * Separates resolved styles, the backward-compatible CLI palette, the project settings and
 * the pinned installation recipe. Only the settings file contains the editor URL.
 *
 * @param plan Current editor snapshot.
 * @param kind Intended use of the file.
 * @returns Matching filename and contents for the export dialog and ZIP archive.
 */
export function projectFile(plan: ExportPlan, kind: FileKind): ProjectFile {
    switch (kind) {
        case 'profile':
            return {
                name: 'iex-profile.json',
                content: serializeThemeSource(projectProfile(plan), 'json'),
            };
        case 'recipe':
            return installationRecipe(plan);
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
 * Runs the published CLI inside the app or points the checkout CLI at the same directory.
 * Both resolve theme and recipe files relative to the app. The starter runs independently
 * and offers a separate recipe preview for another initialized application.
 *
 * @param plan Folder, package manager, and project structure settings.
 * @param kind Setup step for which to display commands.
 * @returns Commands to start the app or install the selected settings.
 * @throws Error if the project directory name is invalid.
 */
export function projectCommands(plan: ExportPlan, kind: CommandKind): string {
    const { name, manager, layout, checkout } = plan;
    if (!validProjectName(name)) {
        throw new Error('Choose a valid project name.');
    }
    const enter = 'cd ' + name;
    if (kind === 'start') {
        return [enter, manager + ' install', manager + ' run start'].join('\n');
    }

    const fromCheckout = checkout && kind !== 'reuse';
    const cli = fromCheckout ? 'pnpm run cli' : UI_CLI_RUNNER[manager];
    const cwd = fromCheckout ? ' --cwd ../' + name : '';
    const theme = cli + ' theme import iex-theme.json' + cwd;
    if (kind === 'theme') {
        return fromCheckout ? theme : enter + '\n' + theme;
    }

    const install = installCli[manager] + ' ' + UI_CLI_PACKAGE;
    const workspace = layout === 'workspace';
    const template = workspace ? 'angular-workspace' : 'angular-app';
    const project = workspace ? ' --project web' : '';
    const preview = cli + ' recipe iex-recipe.json' + cwd + project + ' --dry-run';
    if (kind === 'reuse') {
        return [install, preview].join('\n');
    }

    const setup = fromCheckout ? [] : [enter, install];
    setup.push(cli + ' init' + cwd + ' --template ' + template + project);
    if (kind === 'recipe') {
        const { icons, naturalDates } = recipeOptions(plan);
        return [
            ...setup,
            `# Check iex-ui.config.json for "icons": "${icons}", "naturalDates": ${naturalDates}`,
            preview,
        ].join('\n');
    }
    return [
        ...setup,
        cli + ' add button' + cwd + project,
        theme,
        ...(fromCheckout ? ['cd ../' + name] : []),
        manager + ' install',
    ].join('\n');
}

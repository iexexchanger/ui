import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import {
    getTheme,
    listThemes,
    parseThemeSource,
    serializeThemeSource,
    type IexUiConfig,
    type UiThemeSource,
    type UiThemeFormat,
} from '@iexexchanger/iex-ui-schema';
import type { CliContext, CommandOptions } from './commands.js';
import {
    assertRealPathInsideDirectory,
    relativePosix,
    resolveConfigPath,
    writeFilesAtomically,
} from './fs.js';
import { hashContents } from './installation.js';
import { loadConfig } from './registry.js';

export { getTheme, listThemes } from '@iexexchanger/iex-ui-schema';

const startMarker = '/* iex-ui:theme ';
const endMarker = '/* iex-ui:end-theme */';
const usage =
    'Usage: theme list | show <theme> | apply <theme> | import <file> | export <theme> [json|css|scss] [file]';

/**
 * Resolves existing symlinks and pending directories inside the current project.
 */
function projectFile(cwd: string, path: string): string {
    return assertRealPathInsideDirectory(cwd, resolve(cwd, path));
}

/**
 * Accepts a preset, a version 1 palette or a portable profile. Import accepts files only, so a misspelled path cannot
 * silently select a preset.
 */
function readTheme(cwd: string, name: string, fileOnly: boolean): UiThemeSource {
    if (!fileOnly && !extname(name)) {
        return getTheme(name);
    }
    const source = projectFile(cwd, name);
    if (!['.css', '.scss', '.json'].includes(extname(source))) {
        throw new Error('Expected a local .json, .css or .scss theme.');
    }
    return parseThemeSource(readFileSync(source, 'utf8'));
}

/**
 * Resolves the managed stylesheet inside the application even through symlinks.
 * Reject the shared foundation so its installation hash stays valid after a theme change.
 * A recipe passes its original configuration so the theme follows the same project aliases.
 */
export function applicationStylesheet(cwd: string, config: IexUiConfig = loadConfig(cwd)): string {
    const path = projectFile(cwd, config.tailwind.css);
    if (
        !['.css', '.scss'].includes(extname(path)) ||
        path === projectFile(cwd, config.aliases.styles + '/foundation.css')
    ) {
        throw new Error(
            'Choose a separate .css or .scss application stylesheet in iex-ui.config.json.',
        );
    }
    return path;
}

/**
 * Replaces only the marked section for a theme import, initialization or recipe. The hash detects
 * manual edits inside it while tolerating line ending changes.
 * @param current Original application stylesheet in UTF-8.
 * @param css Validated CSS for both palettes.
 * @returns Updated text and any conflict with local edits.
 */
export function replacePalette(
    current: string,
    css: string,
): { contents: string; conflict: boolean } {
    const newline = current.includes('\r\n') ? '\r\n' : '\n';
    const managed = (startMarker + hashContents(css) + ' */\n' + css + endMarker).replaceAll(
        '\n',
        newline,
    );
    const start = current.indexOf(startMarker);
    const end = current.indexOf(endMarker);
    if (start < 0 && end < 0) {
        const separator = !current || current.endsWith('\n') ? '' : newline;
        return { contents: current + separator + managed + newline, conflict: false };
    }
    const headerEnd = current.indexOf('\n', start);
    const hash = current
        .slice(start + startMarker.length, headerEnd)
        .trimEnd()
        .split(' ')[0];
    if (
        start < 0 ||
        end <= start ||
        headerEnd <= start ||
        headerEnd >= end ||
        current.lastIndexOf(startMarker) !== start ||
        current.lastIndexOf(endMarker) !== end ||
        !hash ||
        !/^[0-9a-f]{64}$/.test(hash) ||
        current.slice(start, headerEnd).trimEnd() !== startMarker + hash + ' */'
    ) {
        throw new Error(
            'Ambiguous iEX UI theme markers. Review the application stylesheet before applying.',
        );
    }
    const previous = current.slice(headerEnd + 1, end).replaceAll('\r\n', '\n');
    return {
        contents: current.slice(0, start) + managed + current.slice(end + endMarker.length),
        conflict: hashContents(previous) !== hash,
    };
}

/**
 * Reports the plan before committing it. Skip identical files and require an explicit flag to
 * overwrite a conflict.
 */
function writeTheme(
    context: CliContext,
    options: CommandOptions,
    targetPath: string,
    contents: string,
    current: string | null,
    conflict: boolean,
): void {
    const path = relativePosix(context.cwd, targetPath);
    let action = current === null ? 'create' : 'update';
    if (current === contents) {
        action = 'unchanged';
    } else if (conflict && !options.force) {
        action = 'conflict';
    }
    context.stdout(
        options.json
            ? JSON.stringify({ action, path, dryRun: options.dryRun })
            : action + ' ' + path,
    );
    if (action === 'unchanged' || options.dryRun) {
        return;
    }
    if (action === 'conflict') {
        throw new Error('Local theme conflict in ' + path + '. Review changes or use --force.');
    }
    writeFilesAtomically([
        {
            targetPath,
            contents,
            ...(current === null ? {} : { mode: statSync(targetPath).mode }),
        },
    ]);
}

/**
 * Preserves recipes in JSON and resolves references for stylesheets. Only apply can edit the application's full
 * stylesheet.
 */
function exportTheme(
    context: CliContext,
    options: CommandOptions,
    theme: UiThemeSource,
    format: UiThemeFormat,
    file: string | undefined,
): void {
    const contents = serializeThemeSource(theme, format);
    if (!file) {
        context.stdout(contents.trimEnd());
        return;
    }
    const target = projectFile(context.cwd, file);
    if (extname(target) !== '.' + format) {
        throw new Error('Theme export extension must match format ' + format + '.');
    }
    const reserved = ['package.json', 'angular.json', 'iex-ui.config.json', 'iex-ui.lock.json'];
    if (
        reserved.some((name) => target === projectFile(context.cwd, name)) ||
        (existsSync(resolveConfigPath(context.cwd)) &&
            target === applicationStylesheet(context.cwd))
    ) {
        throw new Error('Choose a separate output file for theme export.');
    }
    const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
    writeTheme(context, options, target, contents, current, current !== null);
}

/**
 * Exchanges profiles and legacy themes with the gallery editor and applies both palettes to the configured
 * stylesheet. Preview commands work before init.
 * @param context Application directory and CLI output.
 * @param values Subcommand, source, and optional export settings.
 * @param options CLI flags including dry run and overwrite permissions.
 */
export function runTheme(
    context: CliContext,
    values: readonly string[],
    options: CommandOptions,
): void {
    const [action, name, format = 'json', file] = values;
    if (action === 'list' && values.length === 1) {
        const themes = listThemes();
        context.stdout(options.json ? JSON.stringify(themes, null, 2) : themes.join('\n'));
        return;
    }
    if (
        !name ||
        !action ||
        !['show', 'apply', 'import', 'export'].includes(action) ||
        values.length > (action === 'export' ? 4 : 2)
    ) {
        throw new Error(usage);
    }
    const theme = readTheme(context.cwd, name, action === 'import');
    if (action === 'show') {
        context.stdout(serializeThemeSource(theme, 'json').trimEnd());
        return;
    }
    if (action === 'export') {
        if (format !== 'json' && format !== 'css' && format !== 'scss') {
            throw new Error('Unsupported theme format. Use json, css or scss.');
        }
        exportTheme(context, options, theme, format, file);
        return;
    }

    const path = applicationStylesheet(context.cwd);
    const current = existsSync(path) ? readFileSync(path, 'utf8') : null;
    const { contents, conflict } = replacePalette(
        current ?? '',
        serializeThemeSource(theme, 'css'),
    );
    writeTheme(context, options, path, contents, current, conflict);
}

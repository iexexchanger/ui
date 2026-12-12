/**
 * All editable semantic tokens in the order used by the editor, serializer, and import checks.
 */
export const UI_THEME_TOKENS = [
    '--primary',
    '--primary-foreground',
    '--foreground',
    '--background',
    '--card',
    '--card-foreground',
    '--muted-foreground',
    '--border',
    '--input',
    '--input-background',
    '--ring',
    '--radius',
    '--input-control-height',
] as const;
export type UiThemeToken = (typeof UI_THEME_TOKENS)[number];
export type UiThemeTokens = Readonly<Record<UiThemeToken, string>>;
export type UiThemeFormat = 'json' | 'css' | 'scss';

/**
 * Versioned snapshot of both palettes. Validate external values with parseTheme before applying
 * them to styles.
 */
export interface UiThemeDefinition {
    readonly schemaVersion: 1;
    readonly light: UiThemeTokens;
    readonly dark: UiThemeTokens;
}

/**
 * Each palette defines an accent and contrasting text. Presets share neutral colors without
 * mutable global state.
 */
interface AccentPalette {
    readonly light: string;
    readonly dark: string;
}

const palettes = new Map<string, AccentPalette>([
    ['indigo', { light: '#4338ca', dark: '#a5b4fc' }],
    ['teal', { light: '#0f766e', dark: '#5eead4' }],
    ['graphite', { light: '#27272a', dark: '#e4e4e7' }],
    ['violet', { light: '#6d28d9', dark: '#c4b5fd' }],
]);

const modes = ['light', 'dark'] as const;
type ThemeMode = (typeof modes)[number];

/**
 * Lists built-in presets without reading files or accessing the DOM.
 * @returns Preset identifiers in display order.
 */
export function listThemes(): readonly string[] {
    return [...palettes.keys()];
}

/**
 * Builds an immutable pair of palettes suitable for a single SSR request.
 * @param name Public preset identifier.
 * @throws If the preset name is unknown.
 */
export function getTheme(name: string): UiThemeDefinition {
    const accent = palettes.get(name);
    if (!accent) {
        throw new Error('Unknown theme: ' + name);
    }
    return Object.freeze({
        schemaVersion: 1,
        light: Object.freeze({
            '--primary': accent.light,
            '--primary-foreground': '#ffffff',
            '--foreground': '#18181b',
            '--background': '#ffffff',
            '--card': '#ffffff',
            '--card-foreground': '#18181b',
            '--muted-foreground': '#52525b',
            '--border': '#e4e4e7',
            '--input': '#a1a1aa',
            '--input-background': '#fafafa',
            '--ring': accent.light,
            '--radius': '0.75rem',
            '--input-control-height': '2.5rem',
        }),
        dark: Object.freeze({
            '--primary': accent.dark,
            '--primary-foreground': '#09090b',
            '--foreground': '#fafafa',
            '--background': '#09090b',
            '--card': '#18181b',
            '--card-foreground': '#fafafa',
            '--muted-foreground': '#d4d4d8',
            '--border': '#3f3f46',
            '--input': '#71717a',
            '--input-background': '#18181b',
            '--ring': accent.dark,
            '--radius': '0.75rem',
            '--input-control-height': '2.5rem',
        }),
    });
}

/**
 * Accepts only expected fields and rejects extra declarations.
 * @param value Parsed external document.
 * @param keys Required keys at this level.
 */
function hasFields<K extends string>(
    value: unknown,
    keys: readonly K[],
): value is Record<K, unknown> {
    return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.keys(value).length === keys.length &&
        keys.every((key) => Object.hasOwn(value, key))
    );
}

/**
 * Checks a color or dimension without evaluating CSS or calling browser APIs.
 * @param token Token key from the shared schema.
 * @param value Unchecked token value.
 */
function isValidToken(token: UiThemeToken, value: unknown): value is string {
    if (typeof value !== 'string' || value.length > 24) {
        return false;
    }
    if (token !== '--radius' && token !== '--input-control-height') {
        return /^#[0-9a-f]{6}$/i.test(value);
    }
    if (!/^(?:0|[1-9]\d*)(?:\.\d+)?rem$/.test(value)) {
        return false;
    }
    const rem = Number(value.slice(0, -3));
    return token === '--radius' ? rem >= 0 && rem <= 4 : rem >= 1.5 && rem <= 5;
}

/**
 * Verifies that a palette includes every token and that each value has the expected type.
 */
function isPalette(value: unknown): value is UiThemeTokens {
    return (
        hasFields(value, UI_THEME_TOKENS) &&
        UI_THEME_TOKENS.every((key) => isValidToken(key, value[key]))
    );
}

/**
 * Parses the exporter's limited declaration syntax. Reject duplicate properties before converting
 * them to an object.
 */
function readDeclarations(body: string): Record<string, string> {
    const tokens = new Map<string, string>();
    for (const line of body.split(';')) {
        if (!line.trim()) {
            continue;
        }
        const declaration = /^\s*(--[a-z-]+)\s*:\s*([^:;]+?)\s*$/.exec(line);
        const key = declaration?.[1];
        const value = declaration?.[2];
        if (!key || !value || tokens.has(key)) {
            throw new Error('Invalid or duplicate CSS theme declaration.');
        }
        tokens.set(key, value);
    }
    return Object.fromEntries(tokens);
}

/**
 * Reads only :root and .dark without nested rules or arbitrary code.
 */
function parseCss(source: string): unknown {
    const match = /^:root\s*\{([^{}]*)\}\s*\.dark\s*\{([^{}]*)\}$/.exec(source);
    if (!match) {
        throw new Error('Expected :root and .dark theme rules.');
    }
    return {
        schemaVersion: 1,
        light: readDeclarations(match[1] ?? ''),
        dark: readDeclarations(match[2] ?? ''),
    };
}

/**
 * Produces a predictable Sass variable name independent of the file layout.
 */
function sassName(mode: ThemeMode, key: UiThemeToken): string {
    return '$iex-' + mode + '-' + key.slice(2);
}

/**
 * Extracts SCSS values without running a compiler. Serialize them again to catch declarations and
 * variable bindings edited independently.
 */
function parseScss(source: string): UiThemeDefinition {
    const tokens = new Map<string, string>();
    for (const match of source.matchAll(/^\$iex-(light|dark)-([a-z-]+): ([^;\n]+);$/gm)) {
        const name = match[1] + '-' + match[2];
        tokens.set(name, match[3] ?? '');
    }

    /**
     * Builds one palette from explicitly supported SCSS names.
     */
    function values(mode: ThemeMode): Record<string, string | undefined> {
        return Object.fromEntries(
            UI_THEME_TOKENS.map((key) => [key, tokens.get(mode + '-' + key.slice(2))]),
        );
    }

    const theme = parseTheme({ schemaVersion: 1, light: values('light'), dark: values('dark') });
    if (serializeTheme(theme, 'scss').trim() !== source) {
        throw new Error('Expected an unmodified iEX UI SCSS theme structure.');
    }
    return theme;
}

/**
 * Imports an object, JSON, or one of the two stylesheet formats. Returns a validated copy and
 * leaves the input untouched.
 * @param value Local file contents or a theme editor object.
 * @throws If the version is unknown, fields are unexpected, or tokens are missing.
 */
export function parseTheme(value: unknown): UiThemeDefinition {
    let input = value;
    if (typeof input === 'string') {
        const source = input.trim().replaceAll('\r\n', '\n');
        if (source.startsWith('$iex-')) {
            return parseScss(source);
        }
        input = source.startsWith(':root') ? parseCss(source) : JSON.parse(source);
    }
    if (
        !hasFields(input, ['schemaVersion', 'light', 'dark'] as const) ||
        input.schemaVersion !== 1
    ) {
        throw new Error('Expected iEX UI theme schemaVersion 1 with light and dark palettes.');
    }
    if (!isPalette(input.light) || !isPalette(input.dark)) {
        throw new Error(
            'Expected 13 tokens per palette, #RRGGBB colors, radius 0–4rem and control height 1.5–5rem.',
        );
    }
    return Object.freeze({
        schemaVersion: 1,
        light: Object.freeze({ ...input.light }),
        dark: Object.freeze({ ...input.dark }),
    });
}

/**
 * Serializes both palettes independently of the platform or CSS engine.
 * @param theme Theme to validate again before export.
 * @param format Recipe or stylesheet format.
 * @returns Text ending in a newline.
 */
export function serializeTheme(theme: UiThemeDefinition, format: UiThemeFormat): string {
    const checked = parseTheme(theme);
    if (format === 'json') {
        return JSON.stringify(checked, null, 2) + '\n';
    }

    const lines: string[] = [];
    if (format === 'scss') {
        for (const mode of modes) {
            for (const key of UI_THEME_TOKENS) {
                lines.push(sassName(mode, key) + ': ' + checked[mode][key] + ';');
            }
            lines.push('');
        }
    }
    for (const mode of modes) {
        lines.push(mode === 'light' ? ':root {' : '.dark {');
        for (const key of UI_THEME_TOKENS) {
            const value = format === 'scss' ? '#{' + sassName(mode, key) + '}' : checked[mode][key];
            lines.push('    ' + key + ': ' + value + ';');
        }
        lines.push('}', '');
    }
    return lines.join('\n');
}

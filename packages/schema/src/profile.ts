import {
    UI_THEME_TOKENS,
    parseTheme,
    serializeTheme,
    type UiThemeDefinition,
    type UiThemeFormat,
    type UiThemeTokens,
} from './theme.js';

export const PROFILE_MODES = ['light', 'dark'] as const;
export type UiProfileMode = (typeof PROFILE_MODES)[number];
export type UiProfileValues = Readonly<Record<string, string>>;
export type UiProfilePalette = UiThemeTokens & UiProfileValues;

/**
 * Portable, validated settings. Editor choices are inert strings. Styles can only be
 * generated from validated palette declarations, never from editor metadata.
 */
export interface UiDesignProfile {
    readonly schemaVersion: 2;
    readonly light: UiProfilePalette;
    readonly dark: UiProfilePalette;
    readonly density: 'default' | 'compact' | 'comfortable';
    readonly motion: 'system' | 'reduced';
    readonly editor: Readonly<Partial<Record<'create' | 'typeset', UiProfileValues>>>;
}

export type UiThemeSource = UiThemeDefinition | UiDesignProfile;

const core = new Set<string>(UI_THEME_TOKENS);
const reference = /^\{([a-z][a-z0-9-]{0,62})\}$/;
const color = /^#[a-f0-9]{6}$/i;
const colorName =
    /^--(?:base-[a-z][a-z0-9-]{0,48}|(?:accent|secondary|popover|destructive|muted)(?:-foreground)?|chart-[1-5]|primary-button-(?:bg|text|hover-bg)-color|(?:success|info|warning|error)(?:-background|-foreground|-border)?|(?:sidebar|toolbar)(?:-(?:foreground|border|ring|(?:primary|muted|accent)(?:-foreground)?))?)$/;
const dimensionName =
    /^--(?:radius-(?:sm|md|lg|xl|2xl)|field-container-radius|(?:input-)?control-height(?:-xs|-sm|-lg|-xl)?|ui-space-(?:panel|field|section|menu))$/;
const fontFamily =
    /^(?:"[a-zA-Z0-9 -]+"|[a-zA-Z-][a-zA-Z0-9 -]*)(?:, *(?:"[a-zA-Z0-9 -]+"|[a-zA-Z-][a-zA-Z0-9 -]*))*$/;

/**
 * Checks JSON dictionaries before examining individual values. Prototype members must
 * never supply required values or token references.
 */
function dictionary(input: unknown): input is Record<string, unknown> {
    return (
        typeof input === 'object' &&
        input !== null &&
        !Array.isArray(input) &&
        (Object.getPrototypeOf(input) === Object.prototype || Object.getPrototypeOf(input) === null)
    );
}

/**
 * Limits declarations to the CSS vocabulary emitted by Create and Typeset. A semicolon,
 * URL, unexpected property or unsupported unit is rejected before the document is applied.
 */
function validExtension(key: string, value: string): boolean {
    if (colorName.test(key)) {
        return (
            color.test(value) ||
            (key === '--sidebar' &&
                /^color-mix\(in srgb, #[a-f0-9]{6} 85%, transparent\)$/i.test(value))
        );
    }
    if (dimensionName.test(key)) {
        return /^(?:0|[1-9]\d?)(?:\.\d+)?rem$/.test(value) && Number.parseFloat(value) <= 12;
    }
    if (/^--font-(?:sans|mono|heading)$/.test(key)) return fontFamily.test(value);
    if (
        /^--(?:motion-duration-(?:fast|normal)|ui-motion-(?:disclosure|dismissal|feedback|view)-duration)$/.test(
            key,
        )
    ) {
        return /^(?:0|[1-9]\d{0,3})ms$/.test(value);
    }
    switch (key) {
        case '--cursor-pointer':
            return value === 'pointer' || value === 'default';
        case '--ui-text-size':
            return /^(?:1[0-9]|2[0-4])px$/.test(value);
        case '--ui-text-leading':
            return /^1(?:\.\d{1,2})?$|^2$/.test(value);
        case '--ui-text-flow':
            return /^(?:1|1\.25|2)em$/.test(value);
        case '--ui-text-measure':
            return /^[6-9]0ch$/.test(value);
        default:
            return false;
    }
}

/**
 * Copies an external string dictionary. Limit counts and lengths before walking aliases.
 */
function strings(input: unknown, metadata = false): UiProfileValues {
    if (!dictionary(input) || Object.keys(input).length > 160) {
        throw new Error('Expected a profile dictionary with up to 160 entries.');
    }
    const result = new Map<string, string>();
    for (const [key, value] of Object.entries(input)) {
        const validKey = metadata ? /^[a-zA-Z][a-zA-Z0-9]{0,39}$/ : /^--[a-z][a-z0-9-]{0,62}$/;
        if (
            !validKey.test(key) ||
            typeof value !== 'string' ||
            value.length > 256 ||
            (metadata && !/^[a-zA-Z0-9_.-]{1,80}$/.test(value))
        ) {
            throw new Error('Invalid profile entry ' + key);
        }
        result.set(key, value);
    }
    return Object.freeze(Object.fromEntries(result));
}

/**
 * Resolves references within one palette. Each destination is validated against its
 * own role so referencing a valid length from a color cannot bypass validation.
 */
function resolvePalette(values: UiProfileValues): UiProfilePalette {
    const resolved = new Map<string, string>();
    const resolving = new Set<string>();

    /**
     * Memoizes a resolved branch and detects cycles before following another reference.
     */
    function lookup(key: string): string {
        const cached = resolved.get(key);
        if (cached !== undefined) return cached;
        if (resolving.has(key)) throw new Error('Circular token reference at ' + key);
        if (!Object.hasOwn(values, key)) throw new Error('Unknown token reference ' + key);
        resolving.add(key);
        const raw = values[key];
        const alias = reference.exec(raw);
        const value = alias ? lookup('--' + alias[1]) : raw;
        if (!core.has(key) && !validExtension(key, value)) {
            throw new Error('Unsupported profile token or value for ' + key);
        }
        resolving.delete(key);
        resolved.set(key, value);
        return value;
    }

    for (const key of Object.keys(values)) lookup(key);
    const required = Object.fromEntries(UI_THEME_TOKENS.map((key) => [key, lookup(key)]));
    const base = parseTheme({ schemaVersion: 1, light: required, dark: required }).light;
    return Object.freeze({ ...Object.fromEntries(resolved), ...base });
}

/**
 * Parses both generations without making the legacy 13-token reader more permissive.
 * Aliases remain in JSON and resolve only when a palette is consumed.
 *
 * @throws If an editor section, field, token, alias, or palette is invalid.
 */
export function parseThemeSource(value: unknown): UiThemeSource {
    let input = value;
    if (typeof input === 'string' && input.trimStart().startsWith('{')) input = JSON.parse(input);
    if (!dictionary(input) || input['schemaVersion'] !== 2) return parseTheme(input);
    const { light, dark, density, motion, editor } = input;
    if (
        Object.keys(input).length !== 6 ||
        !dictionary(editor) ||
        Object.keys(editor).some((key) => key !== 'create' && key !== 'typeset') ||
        (density !== 'default' && density !== 'compact' && density !== 'comfortable') ||
        (motion !== 'system' && motion !== 'reduced')
    ) {
        throw new Error('Expected a complete iEX UI design profile version 2.');
    }
    const recipe = Object.freeze({
        ...(Object.hasOwn(editor, 'create') ? { create: strings(editor['create'], true) } : {}),
        ...(Object.hasOwn(editor, 'typeset') ? { typeset: strings(editor['typeset'], true) } : {}),
    });

    /**
     * Preserve author references for JSON round trips after checking their full graph.
     */
    function checked(raw: unknown): UiProfilePalette {
        const palette = strings(raw);
        const resolved = resolvePalette(palette);
        return Object.freeze({ ...resolved, ...palette });
    }

    return Object.freeze({
        schemaVersion: 2,
        density,
        motion,
        editor: recipe,
        light: checked(light),
        dark: checked(dark),
    });
}

/**
 * Migrates a legacy theme without changing its dimensions or introducing a font override.
 */
export function designProfile(input: unknown): UiDesignProfile {
    const theme = parseThemeSource(input);
    if (theme.schemaVersion === 2) return theme;
    return Object.freeze({
        ...theme,
        schemaVersion: 2,
        density: 'default',
        motion: 'system',
        editor: Object.freeze({}),
    });
}

/**
 * Layers one customer's sparse overrides over an immutable parent. Recheck aliases after
 * merging so parent references automatically follow a changed brand color.
 */
export function extendProfile(
    parent: UiDesignProfile,
    changes: Partial<
        Record<UiProfileMode, UiProfileValues> &
            Pick<UiDesignProfile, 'density' | 'motion' | 'editor'>
    >,
): UiDesignProfile {
    return designProfile({
        ...parent,
        ...changes,
        light: { ...parent.light, ...changes.light },
        dark: { ...parent.dark, ...changes.dark },
        editor: { ...parent.editor, ...changes.editor },
    });
}

/**
 * Flattens references for a single preview. The control sizes follow the foundation's
 * compact and comfortable task scales. Explicit reduced motion takes precedence.
 */
export function profilePalette(profile: UiDesignProfile, mode: UiProfileMode): UiProfilePalette {
    const values = resolvePalette(profile[mode]);
    const sizes = {
        default: [],
        compact: [1.5, 1.75, 2, 1.5, 1.75, 2.25, 2.5, 3],
        comfortable: [2.5, 2.75, 3, 2, 2.5, 2.75, 3, 3.5],
    }[profile.density];
    const heightNames = [
        '--control-height-sm',
        '--control-height',
        '--control-height-lg',
        '--input-control-height-xs',
        '--input-control-height-sm',
        '--input-control-height',
        '--input-control-height-lg',
        '--input-control-height-xl',
    ];
    const overrides: Record<string, string> = {};
    sizes.forEach((size, index) => {
        overrides[heightNames[index]] = size + 'rem';
    });
    if (profile.motion === 'reduced') {
        overrides['--motion-duration-fast'] = '0ms';
        overrides['--motion-duration-normal'] = '0ms';
        for (const purpose of ['disclosure', 'dismissal', 'feedback', 'view']) {
            overrides['--ui-motion-' + purpose + '-duration'] = '0ms';
        }
    }
    return Object.freeze({ ...values, ...overrides });
}

/**
 * Projects a profile to the original palette contract. Keep editable dimensions intact
 * even while previewing a temporarily denser presentation.
 */
export function coreTheme(profile: UiDesignProfile): UiThemeDefinition {
    const { light, dark } = profile;
    const first = resolvePalette(light);
    const second = resolvePalette(dark);
    return parseTheme({
        schemaVersion: 1,
        light: Object.fromEntries(UI_THEME_TOKENS.map((key) => [key, first[key]])),
        dark: Object.fromEntries(UI_THEME_TOKENS.map((key) => [key, second[key]])),
    });
}

/**
 * Outputs a reversible JSON recipe or resolved stylesheet. CSS variables in the emitted
 * rules are valid in both CSS and SCSS. Source metadata stays outside the stylesheet.
 */
export function serializeThemeSource(value: UiThemeSource, format: UiThemeFormat): string {
    const profile = parseThemeSource(value);
    if (profile.schemaVersion === 1) return serializeTheme(profile, format);
    if (format === 'json') return JSON.stringify(profile, null, 2) + '\n';
    const light = profilePalette(profile, 'light');
    const dark = profilePalette(profile, 'dark');
    const lines: string[] = [];
    const shared: Record<string, string> = {};
    const lightOnly: Record<string, string> = {};
    for (const [key, token] of Object.entries(light)) {
        if (Object.hasOwn(dark, key)) shared[key] = token;
        else lightOnly[key] = token;
    }

    /**
     * Light-only declarations must stop matching when the root takes the dark class.
     * Preserve normal root specificity so an application can still override this file.
     */
    function rule(selector: string, declarations: UiProfileValues): void {
        const entries = Object.entries(declarations);
        if (!entries.length) return;
        lines.push(selector + ' {');
        for (const [key, token] of entries) {
            lines.push('    ' + key + ': ' + token + ';');
        }
        lines.push('}', '');
    }

    rule(':root', shared);
    rule(':root:where(:not(.dark))', lightOnly);
    rule('.dark', dark);
    const typography = [
        ['--font-sans', 'body', 'font-family', ''],
        ['--ui-text-size', 'body', 'font-size', ''],
        ['--ui-text-leading', 'body', 'line-height', ''],
        ['--font-heading', ':where(h1, h2, h3, h4, h5, h6)', 'font-family', ', inherit'],
        ['--font-mono', ':where(pre, code, kbd, samp)', 'font-family', ', monospace'],
    ];
    const rules = new Map<string, Record<string, string>>();
    for (const [key, selector, property, fallback] of typography) {
        const day = Object.hasOwn(light, key);
        const night = Object.hasOwn(dark, key);
        if (!day && !night) continue;
        let scope = '';
        if (!day) scope = ':where(:root.dark) ';
        if (!night) scope = ':where(:root:not(.dark)) ';
        const target = scope + selector;
        const declarations = rules.get(target) ?? {};
        declarations[property] = 'var(' + key + fallback + ')';
        rules.set(target, declarations);
    }
    for (const [selector, declarations] of rules) rule(selector, declarations);
    return lines.join('\n');
}

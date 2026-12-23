import {
    designProfile,
    type UiDesignProfile,
    type UiProfileMode,
    type UiProfileValues,
} from './profile.js';

/**
 * A portable subset of the 2025.10 Design Tokens format. Every token has an explicit
 * type, including references, to keep files independent of group-level defaults.
 */
interface ExchangeToken {
    readonly $type: 'color' | 'dimension' | 'duration';
    readonly $value:
        string | { value: number; unit: string } | { colorSpace: 'srgb'; components: number[] };
}

type TokenGroup = Readonly<Record<string, ExchangeToken>>;
const namespace = 'com.iexexchanger.ui';

/**
 * Non-standard settings and CSS-only values travel in a namespaced extension so other
 * tools can still consume both portable groups without interpreting editor recipes.
 */
interface ExchangeDocument {
    readonly light: TokenGroup;
    readonly dark: TokenGroup;
    readonly $extensions: Record<
        typeof namespace,
        Pick<UiDesignProfile, 'density' | 'motion' | 'editor'> & {
            light: UiProfileValues;
            dark: UiProfileValues;
        }
    >;
}

/**
 * Projects validated opaque sRGB, lengths and durations to typed DTCG tokens.
 * Cross-palette references would break independent light and dark edits, so the
 * profile contract permits references only within the current mode.
 */
export function toDesignTokens(input: UiDesignProfile): ExchangeDocument {
    const { light, dark, density, motion, editor } = designProfile(input);

    /**
     * Keeps CSS-only values out of the standard token groups. Aliases whose targets
     * have no portable representation stay with those targets in the extension.
     */
    function group(palette: UiProfileValues, mode: UiProfileMode): [TokenGroup, UiProfileValues] {
        const result = new Map<string, ExchangeToken>();
        const additional = new Map<string, string>();
        for (const [key, raw] of Object.entries(palette)) {
            const name = key.slice(2);
            let value = raw;
            while (value.startsWith('{')) value = palette['--' + value.slice(1, -1)];
            const alias = raw === value ? undefined : '{' + mode + '.' + raw.slice(1);
            if (/^#[0-9a-f]{6}$/i.test(value)) {
                const components = [1, 3, 5].map(
                    (index) => Number.parseInt(value.slice(index, index + 2), 16) / 255,
                );
                result.set(name, {
                    $type: 'color',
                    $value: alias ?? { colorSpace: 'srgb', components },
                });
                continue;
            }
            const measure = /^([\d.]+)(rem|px|ms)$/.exec(value);
            if (measure) {
                result.set(name, {
                    $type: measure[2] === 'ms' ? 'duration' : 'dimension',
                    $value: alias ?? { value: Number(measure[1]), unit: measure[2] },
                });
                continue;
            }
            additional.set(key, raw);
        }
        return [Object.fromEntries(result), Object.fromEntries(additional)];
    }

    const [day, extraLight] = group(light, 'light');
    const [night, extraDark] = group(dark, 'dark');
    return {
        light: day,
        dark: night,
        $extensions: {
            [namespace]: { density, motion, editor, light: extraLight, dark: extraDark },
        },
    };
}

/**
 * Narrows a JSON object and rejects arrays, which could otherwise introduce numeric keys.
 */
function record(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Converts one standard value to the exact role checked by the profile validator.
 * Unsupported color spaces and alpha are rejected rather than approximated.
 */
function tokenValue(mode: UiProfileMode, name: string, token: unknown): string {
    const error = new Error('Unsupported design token ' + mode + '.' + name);
    if (!record(token)) throw error;
    const type = token['$type'];
    const value = token['$value'];
    if (type !== 'dimension' && type !== 'duration' && type !== 'color') throw error;
    if (
        typeof value === 'string' &&
        value.startsWith('{' + mode + '.') &&
        /^\{[a-z]+\.[a-z0-9-]+\}$/.test(value)
    ) {
        return '{' + value.slice(mode.length + 2);
    }
    if (!record(value)) throw error;
    if (type === 'color') {
        const channels: unknown = value['components'];
        if (
            value['colorSpace'] !== 'srgb' ||
            (value['alpha'] !== undefined && value['alpha'] !== 1) ||
            !Array.isArray(channels) ||
            channels.length !== 3
        )
            throw error;
        let hex = '#';
        for (const channel of channels) {
            if (
                typeof channel !== 'number' ||
                !Number.isFinite(channel) ||
                channel < 0 ||
                channel > 1
            )
                throw error;
            hex += Math.round(channel * 255)
                .toString(16)
                .padStart(2, '0');
        }
        return hex;
    }
    const unit = value['unit'];
    const amount = value['value'];
    if (
        typeof amount !== 'number' ||
        !Number.isFinite(amount) ||
        (type === 'duration' ? unit !== 'ms' : unit !== 'px' && unit !== 'rem')
    )
        throw error;
    return String(amount) + String(unit);
}

/**
 * Imports two DTCG groups, rejecting collisions with CSS extensions. A tool may omit
 * the application extension when exchanging only the required colors and lengths.
 */
export function fromDesignTokens(document: unknown): UiDesignProfile {
    if (
        !record(document) ||
        Object.keys(document).some((key) => !['light', 'dark', '$extensions'].includes(key))
    ) {
        throw new Error('Expected light and dark design token groups.');
    }
    const extensions = document['$extensions'];
    if (extensions !== undefined && !record(extensions))
        throw new Error('Invalid design token extensions.');
    const settings = extensions?.[namespace];
    const extra = settings === undefined ? {} : settings;
    const allowed = new Set(['light', 'dark', 'editor', 'density', 'motion']);
    if (
        !record(extra) ||
        Object.entries(extra).some(([key, value]) => !allowed.has(key) || value === null)
    ) {
        throw new Error('Invalid iEX UI extension.');
    }

    /**
     * Validates group keys before translating the dotted reference path into a local name.
     */
    function palette(
        mode: UiProfileMode,
        group: unknown,
        additional: unknown,
    ): Record<string, unknown> {
        if (!record(group) || !record(additional)) throw new Error('Invalid token group ' + mode);
        const result = { ...additional };
        for (const [name, token] of Object.entries(group)) {
            const key = '--' + name;
            if (Object.hasOwn(result, key)) throw new Error('Duplicate token ' + name);
            result[key] = tokenValue(mode, name, token);
            const value = result[key];
            if (typeof value === 'string' && value.startsWith('{') && record(token)) {
                const target = group[value.slice(1, -1)];
                if (!record(target) || target['$type'] !== token['$type']) {
                    throw new Error('Incompatible token reference ' + name);
                }
            }
        }
        return result;
    }

    return designProfile({
        schemaVersion: 2,
        editor: extra['editor'] ?? {},
        density: extra['density'] ?? 'default',
        motion: extra['motion'] ?? 'system',
        light: palette('light', document['light'], extra['light'] ?? {}),
        dark: palette('dark', document['dark'], extra['dark'] ?? {}),
    });
}

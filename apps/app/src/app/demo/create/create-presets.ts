import { CREATE_STYLES, DEFAULT_DESIGN, type CreateDesign } from './create-design';
import { CREATE_CHOICES, DESIGN_KEYS } from './create-options';

type Appearance = Pick<CreateDesign, (typeof DESIGN_KEYS)[number]>;

/**
 * Keeps field structure, text direction, and preview mode separate. Presets transfer appearance
 * settings alone. Full links restore the entire project.
 *
 * @param design Complete, validated project snapshot.
 * @returns The ten appearance settings.
 */
function appearance(design: CreateDesign): Appearance {
    const {
        style,
        baseColor,
        theme,
        chartColor,
        fontHeading,
        font,
        iconLibrary,
        radius,
        menuColor,
        menuAccent,
    } = design;
    return {
        style,
        baseColor,
        theme,
        chartColor,
        fontHeading,
        font,
        iconLibrary,
        radius,
        menuColor,
        menuAccent,
    };
}

const presets: Record<CreateDesign['style'], Partial<Appearance>> = {
    rhea: {},
    vega: {
        baseColor: 'zinc',
        theme: 'blue',
        chartColor: 'blue',
        font: 'system',
        iconLibrary: 'outline',
    },
    nova: { baseColor: 'mist', theme: 'indigo', chartColor: 'violet', menuColor: 'inverted' },
    maia: {
        baseColor: 'mauve',
        theme: 'rose',
        chartColor: 'pink',
        menuAccent: 'bold',
        iconLibrary: 'solid',
    },
    lyra: {
        baseColor: 'zinc',
        theme: 'zinc',
        chartColor: 'lime',
        font: 'geist-mono',
        iconLibrary: 'outline',
    },
    mira: {
        baseColor: 'olive',
        theme: 'green',
        chartColor: 'teal',
        menuColor: 'inverted-translucent',
        font: 'system',
    },
    luma: {
        baseColor: 'mist',
        theme: 'sky',
        chartColor: 'cyan',
        menuColor: 'default-translucent',
        iconLibrary: 'outline',
    },
    sera: {
        baseColor: 'taupe',
        theme: 'taupe',
        chartColor: 'amber',
        font: 'system',
        fontHeading: 'georgia',
    },
};

export const CREATE_PRESETS = CREATE_STYLES.map((style) => ({
    value: style,
    label: style[0].toUpperCase() + style.slice(1),
    design: appearance({ ...DEFAULT_DESIGN, ...presets[style], style }),
}));

/**
 * Detects custom settings by comparison so undo and shared links cannot leave a stale flag.
 *
 * @param design Saved project settings.
 * @returns Name of the matching preset, or null for a custom combination.
 */
export function matchingPreset(design: CreateDesign): string | null {
    const preset = CREATE_PRESETS.find((entry) => entry.value === design.style);
    if (!preset || DESIGN_KEYS.some((key) => preset.design[key] !== design[key])) {
        return null;
    }
    return preset.value;
}

/**
 * Each position in an iex1 code stores a base-36 option index. Append new options to preserve
 * existing codes. Reordering a list requires a new version prefix.
 *
 * @param design Selection of supported builder options.
 * @returns Compact iEX UI code without the application URL.
 * @throws RangeError if an option has no entry in the code table.
 */
export function encodeDesign(design: CreateDesign): string {
    let code = 'iex1-';
    for (const key of DESIGN_KEYS) {
        const options: readonly string[] = CREATE_CHOICES[key];
        const index = options.indexOf(design[key]);
        if (index < 0 || index >= 36) {
            throw new RangeError('Unsupported preset option: ' + key);
        }
        code += index.toString(36);
    }
    return code;
}

/**
 * Parses iEX UI codes. Rejects an unknown version, an extra character, or an out-of-range index
 * before any settings reach the editor history.
 *
 * @param code Copied code, optionally surrounded by whitespace.
 * @returns Validated appearance settings, or null to report an invalid code.
 */
export function decodeDesign(code: string): Appearance | null {
    const data = /^iex1-([a-z0-9]+)$/.exec(code.trim())?.[1];
    if (!data || data.length !== DESIGN_KEYS.length) {
        return null;
    }
    let design = DEFAULT_DESIGN;
    for (const [position, key] of DESIGN_KEYS.entries()) {
        const value = CREATE_CHOICES[key][parseInt(data[position], 36)];
        if (value === undefined) {
            return null;
        }
        design = { ...design, [key]: value };
    }
    return appearance(design);
}

import { CATALOG } from '../catalog';
import type { DesignerChoices } from '../designer';
import { DESIGNER_FONTS } from '../designer/fonts';
import {
    BASE_COLORS,
    CREATE_RADII,
    CREATE_STYLES,
    THEME_COLORS,
    type CreateDesign,
} from './create-design';
import { ACCENTS, type AccentPair } from './create-theme';

/** Preserve collection IDs used in existing project links. */
export const PREVIEW_MODES = [
    { value: 'preview-02', label: 'Dashboard', icon: 'dashboard' },
    { value: 'preview', label: 'Styles', icon: 'styles' },
] as const;

export const SAMPLE_OPTIONS = CATALOG.map(({ name, title }) => ({ value: name, label: title }));

const fontIds = DESIGNER_FONTS.map((font) => font.id);

export const CREATE_CHOICES: DesignerChoices<CreateDesign> = {
    style: CREATE_STYLES,
    baseColor: BASE_COLORS,
    theme: THEME_COLORS,
    chartColor: THEME_COLORS,
    font: fontIds,
    fontHeading: ['inherit', ...fontIds],
    iconLibrary: ['regular', 'outline', 'solid'],
    radius: CREATE_RADII,
    menuColor: ['default', 'inverted', 'default-translucent', 'inverted-translucent'],
    menuAccent: ['subtle', 'bold'],
    base: ['components', 'native'],
    mode: ['light', 'dark'],
    dir: ['ltr', 'rtl'],
    pointer: ['default', 'pointer'],
    sample: [...PREVIEW_MODES, ...SAMPLE_OPTIONS].map(({ value }) => value),
};

export const DESIGN_KEYS = [
    'style',
    'baseColor',
    'theme',
    'chartColor',
    'fontHeading',
    'font',
    'iconLibrary',
    'radius',
    'menuColor',
    'menuAccent',
] as const;

export type DesignKey = (typeof DESIGN_KEYS)[number] | 'base';

const labels: Record<DesignKey, string> = {
    style: 'Style',
    baseColor: 'Base color',
    theme: 'Theme',
    chartColor: 'Chart',
    fontHeading: 'Heading',
    font: 'Font',
    iconLibrary: 'Icons',
    radius: 'Radius',
    menuColor: 'Menu color',
    menuAccent: 'Menu accent',
    base: 'Base',
};

const names = new Map([
    ['inherit', 'Same as body'],
    ['components', 'iEX UI'],
    ['native', 'Native controls'],
    ['regular', 'Lucide'],
    ['default-translucent', 'Translucent'],
    ['inverted-translucent', 'Inverted glass'],
]);

/**
 * Keep labels and thumbnails separate from URL values. Font options show the actual typeface
 * and color options show an accent swatch.
 */
interface DesignOption {
    readonly value: string;
    readonly label: string;
    readonly swatch: AccentPair | null;
    readonly family: string | null;
}

/**
 * Prepares labels, colors, and typefaces once for all renders.
 * @param key Setting that determines the thumbnail format.
 * @param value String from the builder's list of allowed values.
 * @returns Option ready for the trigger and dropdown.
 */
function toOption(key: DesignKey, value: string): DesignOption {
    const font = DESIGNER_FONTS.find((item) => item.id === value);
    const color = THEME_COLORS.find((name) => name === value);
    const label = font?.name ?? names.get(value) ?? value[0].toUpperCase() + value.slice(1);
    return {
        value,
        label,
        swatch: color ? ACCENTS[color] : null,
        family: key === 'font' || key === 'fontHeading' ? (font?.family ?? null) : null,
    };
}

const fieldKeys: readonly DesignKey[] = ['base', ...DESIGN_KEYS];
const groupTitles: Partial<Record<DesignKey, string>> = {
    baseColor: 'Colors',
    fontHeading: 'Typography',
    iconLibrary: 'Details',
};
export const DESIGN_FIELDS = fieldKeys.map((key) => ({
    key,
    label: labels[key],
    options: CREATE_CHOICES[key].map((value) => toOption(key, value)),
    heading: groupTitles[key],
}));

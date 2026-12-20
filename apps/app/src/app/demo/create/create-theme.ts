import type { UiThemeTokens } from '@iexexchanger/iex-ui-schema';
import { designerFontStack } from '../designer/fonts';
import type { CreateDesign } from './create-design';

/**
 * Includes all editor variables and required CLI theme tokens. The local preview and project
 * generator use the same pair of palettes.
 */
export interface CreateTheme {
    readonly light: UiThemeTokens & Readonly<Record<string, string>>;
    readonly dark: UiThemeTokens & Readonly<Record<string, string>>;
}

/**
 * Use explicit reference colors for required theme values. The CLI accepts only six-digit hex
 * RGB color tokens.
 */
interface BasePair {
    readonly paper: string;
    readonly ink: string;
}

const surfaces: Readonly<Record<CreateDesign['baseColor'], BasePair>> = {
    neutral: { paper: '#ffffff', ink: '#0a0a0a' },
    stone: { paper: '#fafaf9', ink: '#161412' },
    zinc: { paper: '#fafafa', ink: '#09090b' },
    mauve: { paper: '#fcf9fc', ink: '#171319' },
    olive: { paper: '#f9fbf6', ink: '#12150e' },
    mist: { paper: '#f6fafb', ink: '#101719' },
    taupe: { paper: '#fcfaf7', ink: '#1b1714' },
};

/**
 * The project stylesheet and color picker both need two shades per accent. Preview settings
 * determine which shade to show independently of the site theme.
 */
export type AccentPair = Readonly<Record<CreateDesign['mode'], string>>;

export const ACCENTS: Readonly<Record<CreateDesign['theme'], AccentPair>> = {
    neutral: { light: '#171717', dark: '#e5e5e5' },
    stone: { light: '#292524', dark: '#e7e5e4' },
    zinc: { light: '#27272a', dark: '#e4e4e7' },
    mauve: { light: '#352d3b', dark: '#e8ddeb' },
    olive: { light: '#303825', dark: '#e0e6d8' },
    mist: { light: '#26383e', dark: '#dbe8ec' },
    taupe: { light: '#40352e', dark: '#eae1da' },
    amber: { light: '#b45309', dark: '#fbbf24' },
    blue: { light: '#1d4ed8', dark: '#93c5fd' },
    cyan: { light: '#0e7490', dark: '#67e8f9' },
    emerald: { light: '#047857', dark: '#6ee7b7' },
    fuchsia: { light: '#a21caf', dark: '#f0abfc' },
    green: { light: '#15803d', dark: '#86efac' },
    indigo: { light: '#4338ca', dark: '#a5b4fc' },
    lime: { light: '#4d7c0f', dark: '#bef264' },
    orange: { light: '#c2410c', dark: '#fdba74' },
    pink: { light: '#be185d', dark: '#f9a8d4' },
    purple: { light: '#7e22ce', dark: '#d8b4fe' },
    red: { light: '#b91c1c', dark: '#fca5a5' },
    rose: { light: '#be123c', dark: '#fda4af' },
    sky: { light: '#0369a1', dark: '#7dd3fc' },
    teal: { light: '#0f766e', dark: '#5eead4' },
    violet: { light: '#6d28d9', dark: '#c4b5fd' },
    yellow: { light: '#854d0e', dark: '#fde047' },
};

/** Dimensions use rem. Compact styles also reduce input size. */
const styles = {
    rhea: { radius: 0.875, control: 2, input: 2.25 },
    vega: { radius: 0.625, control: 2.25, input: 2.5 },
    nova: { radius: 0.625, control: 2, input: 2.25 },
    maia: { radius: 1.25, control: 2.5, input: 2.75 },
    lyra: { radius: 0, control: 2, input: 2.25 },
    mira: { radius: 0.375, control: 1.875, input: 2 },
    luma: { radius: 1, control: 2.375, input: 2.625 },
    sera: { radius: 0.5, control: 2.375, input: 2.625 },
} as const;

const radii = { none: 0, small: 0.45, medium: 0.625, large: 0.875 } as const;

/**
 * Blends the channels of two local colors to generate intermediate palette shades.
 *
 * @param start Starting color in hex.
 * @param end Target color.
 * @param weight Fraction of the target color, from zero to one.
 * @returns RGB string accepted by the CLI and browser.
 */
function mix(start: string, end: string, weight: number): string {
    let result = '#';
    for (const index of [1, 3, 5]) {
        const first = parseInt(start.slice(index, index + 2), 16);
        const second = parseInt(end.slice(index, index + 2), 16);
        const value = Math.round(first + (second - first) * weight);
        result += value.toString(16).padStart(2, '0');
    }
    return result;
}

/**
 * Computes local dimensions for the selected radius. A radius of zero gives even xl cards
 * square corners.
 *
 * @param design Applied design or temporary preview.
 * @returns CSS variables shared by both color schemes.
 */
function geometry(design: CreateDesign) {
    const style = styles[design.style];
    const radius = design.radius === 'default' ? style.radius : radii[design.radius];
    const body = designerFontStack(design.font);
    const heading = design.fontHeading === 'inherit' ? body : designerFontStack(design.fontHeading);
    return {
        '--font-sans': body,
        '--font-heading': heading,
        '--font-mono': designerFontStack('system-mono'),
        '--cursor-pointer': design.pointer,
        '--radius': radius + 'rem',
        '--radius-sm': Math.max(0, radius - 0.25) + 'rem',
        '--radius-md': Math.max(0, radius - 0.125) + 'rem',
        '--radius-lg': radius + 'rem',
        '--radius-xl': (radius ? radius + 0.25 : 0) + 'rem',
        '--radius-2xl': (radius ? radius + 0.5 : 0) + 'rem',
        '--field-container-radius': radius + 'rem',
        '--control-height-sm': style.control - 0.25 + 'rem',
        '--control-height': style.control + 'rem',
        '--control-height-lg': style.control + 0.25 + 'rem',
        '--input-control-height-xs': style.input - 0.75 + 'rem',
        '--input-control-height-sm': style.input - 0.5 + 'rem',
        '--input-control-height': style.input + 'rem',
        '--input-control-height-lg': style.input + 0.5 + 'rem',
        '--input-control-height-xl': style.input + 1 + 'rem',
    };
}

/**
 * Sets the accent and base surface independently of the five chart colors. Changing the primary
 * action leaves the chart intact.
 *
 * @param design Source of built-in palette names.
 * @param mode Color scheme to generate.
 * @returns Colors for surfaces, text, actions, and data visualization.
 */
function palette(design: CreateDesign, mode: CreateDesign['mode']) {
    const { paper, ink } = surfaces[design.baseColor];
    const dark = mode === 'dark';
    const background = dark ? ink : paper;
    const foreground = dark ? paper : ink;
    const card = dark ? mix(ink, paper, 0.055) : '#ffffff';
    const muted = mix(background, foreground, dark ? 0.115 : 0.05);
    const primary = ACCENTS[design.theme][mode];
    const onPrimary = dark ? '#09090b' : '#ffffff';
    const chart = ACCENTS[design.chartColor][mode];
    const bold = design.menuAccent === 'bold';
    return {
        '--background': background,
        '--foreground': foreground,
        '--card': card,
        '--card-foreground': foreground,
        '--popover': card,
        '--popover-foreground': foreground,
        '--muted': muted,
        '--muted-foreground': mix(foreground, background, 0.35),
        '--primary': primary,
        '--primary-foreground': onPrimary,
        '--secondary': muted,
        '--secondary-foreground': foreground,
        '--accent': bold ? primary : muted,
        '--accent-foreground': bold ? onPrimary : foreground,
        '--border': mix(background, foreground, dark ? 0.17 : 0.115),
        '--input': mix(background, foreground, dark ? 0.24 : 0.16),
        '--input-background': card,
        '--ring': primary,
        '--destructive': dark ? '#fca5a5' : '#b91c1c',
        '--destructive-foreground': onPrimary,
        '--chart-1': chart,
        '--chart-2': mix(chart, background, 0.24),
        '--chart-3': mix(chart, background, 0.42),
        '--chart-4': mix(chart, background, 0.58),
        '--chart-5': mix(chart, background, 0.72),
    };
}

/**
 * Builds both palettes without changing the global theme. Inverted menus use contrast pairs
 * from the opposite scheme.
 *
 * @param design Validated editor settings.
 * @returns Complete CSS variables for light and dark surfaces.
 */
export function createTheme(design: CreateDesign): CreateTheme {
    const layout = geometry(design);
    const light = palette(design, 'light');
    const dark = palette(design, 'dark');
    const inverted = design.menuColor.startsWith('inverted');
    const translucent = design.menuColor.endsWith('translucent');

    /**
     * Adds menu and toolbar variables to an existing scheme.
     *
     * @param current Main content colors.
     * @param opposite Colors from the opposite scheme for inverted menus.
     */
    function complete(current: typeof light, opposite: typeof light): CreateTheme['light'] {
        const menu = inverted ? opposite : current;
        const surface = menu['--card'];
        return {
            ...layout,
            ...current,
            '--sidebar': translucent
                ? 'color-mix(in srgb, ' + surface + ' 85%, transparent)'
                : surface,
            '--sidebar-foreground': menu['--foreground'],
            '--sidebar-primary': menu['--primary'],
            '--sidebar-primary-foreground': menu['--primary-foreground'],
            '--sidebar-accent': menu['--accent'],
            '--sidebar-accent-foreground': menu['--accent-foreground'],
            '--sidebar-border': menu['--border'],
            '--sidebar-ring': menu['--ring'],
            '--toolbar': current['--card'],
            '--toolbar-foreground': current['--foreground'],
            '--toolbar-muted': current['--muted'],
            '--toolbar-muted-foreground': current['--muted-foreground'],
            '--toolbar-primary': current['--primary'],
            '--toolbar-primary-foreground': current['--primary-foreground'],
            '--toolbar-accent': current['--accent'],
            '--toolbar-accent-foreground': current['--accent-foreground'],
            '--toolbar-border': current['--border'],
            '--toolbar-ring': current['--ring'],
        };
    }

    return { light: complete(light, dark), dark: complete(dark, light) };
}

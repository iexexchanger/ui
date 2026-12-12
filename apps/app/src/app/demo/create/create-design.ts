/**
 * Base colors define surfaces. The remaining colors are available for accents and charts. The
 * option list and compact preset code use the same name order.
 */
export const BASE_COLORS = ['neutral', 'stone', 'zinc', 'mauve', 'olive', 'mist', 'taupe'] as const;
export const THEME_COLORS = [
    ...BASE_COLORS,
    'amber',
    'blue',
    'cyan',
    'emerald',
    'fuchsia',
    'green',
    'indigo',
    'lime',
    'orange',
    'pink',
    'purple',
    'red',
    'rose',
    'sky',
    'teal',
    'violet',
    'yellow',
] as const;

export const CREATE_STYLES = [
    'rhea',
    'vega',
    'nova',
    'maia',
    'lyra',
    'mira',
    'luma',
    'sera',
] as const;
export const CREATE_RADII = ['default', 'none', 'small', 'medium', 'large'] as const;

/**
 * The URL, history, live examples, and export share a flat settings snapshot. Palette mode
 * affects only the preview. The selected base determines which fields appear in examples and in
 * the generated project.
 */
export interface CreateDesign {
    readonly style: (typeof CREATE_STYLES)[number];
    readonly baseColor: (typeof BASE_COLORS)[number];
    readonly theme: (typeof THEME_COLORS)[number];
    readonly chartColor: (typeof THEME_COLORS)[number];
    readonly font: string;
    readonly fontHeading: string;
    readonly iconLibrary: 'regular' | 'outline' | 'solid';
    readonly radius: (typeof CREATE_RADII)[number];
    readonly menuColor: 'default' | 'inverted' | 'default-translucent' | 'inverted-translucent';
    readonly menuAccent: 'subtle' | 'bold';
    readonly base: 'components' | 'native';
    readonly pointer: 'default' | 'pointer';
    readonly mode: 'light' | 'dark';
    readonly dir: 'ltr' | 'rtl';
    readonly sample: string;
}

export const DEFAULT_DESIGN: CreateDesign = {
    style: 'rhea',
    baseColor: 'neutral',
    theme: 'neutral',
    chartColor: 'neutral',
    font: 'geist',
    fontHeading: 'inherit',
    iconLibrary: 'regular',
    radius: 'default',
    menuColor: 'default',
    menuAccent: 'subtle',
    base: 'components',
    pointer: 'default',
    mode: 'light',
    dir: 'ltr',
    sample: 'preview-02',
};

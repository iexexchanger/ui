import { DESIGNER_FONTS, designerFontStack } from '../designer/fonts';
import type { TypesetSample } from './samples/typeset-sample.component';

/**
 * Typography snapshot for links and history. Numeric settings stay in string form to preserve
 * units. The content ID can change independently of styling.
 */
export interface TypesetSettings {
    readonly body: string;
    readonly heading: string;
    readonly mono: string;
    readonly scale: string;
    readonly leading: string;
    readonly flow: string;
    readonly measure: string;
    readonly item: TypesetSample;
}

/**
 * Editable type and spacing settings. Shuffling excludes the content ID even when the current
 * document differs from the default.
 */
export type TypesetField = Exclude<keyof TypesetSettings, 'item'>;

/**
 * Menu option showing a typeface in its own font or a numeric value labeled with units.
 */
interface Option {
    readonly value: string;
    readonly label: string;
    readonly family?: string;
}

/**
 * Option group. Numeric settings use one untitled group.
 */
interface OptionGroup {
    readonly name: string;
    readonly options: readonly Option[];
}

/**
 * Settings row with an accessible name and a list of choices.
 */
interface Field {
    readonly key: TypesetField;
    readonly label: string;
    readonly groups: readonly OptionGroup[];
}

export const TYPESET_DEFAULTS: TypesetSettings = {
    body: 'geist',
    heading: 'inherit',
    mono: 'geist-mono',
    scale: '15',
    leading: '1.75',
    flow: '1.25em',
    measure: '80',
    item: 'docs',
};

export const SAMPLES = [
    { id: 'docs', label: 'Docs' },
    { id: 'chat', label: 'Chat' },
    { id: 'article', label: 'Article' },
    { id: 'changelog', label: 'Changelog' },
    { id: 'notes', label: 'Notes' },
    { id: 'recipe', label: 'Recipe' },
    { id: 'elements', label: 'Elements' },
    { id: 'tailwind', label: 'Tailwind' },
] as const satisfies readonly { id: TypesetSample; label: string }[];

const sizes = ['14', '15', '16', '18'].map((value) => ({ value, label: value + 'px' }));
const leading = [
    { value: '1.6', label: 'Tight (1.6)' },
    { value: '1.75', label: 'Regular (1.75)' },
    { value: '1.9', label: 'Loose (1.9)' },
];
const flow = [
    { value: '1em', label: 'Compact (1em)' },
    { value: '1.25em', label: 'Regular (1.25em)' },
    { value: '2em', label: 'Airy (2em)' },
];
const measures = [
    { value: '60', label: '60ch', width: '28em' },
    { value: '70', label: '70ch', width: '33em' },
    { value: '80', label: '80ch', width: '37em' },
    { value: '90', label: '90ch', width: '42em' },
];

const fonts = DESIGNER_FONTS.map((font) => font.id);
const textFonts = DESIGNER_FONTS.filter((font) => font.kind !== 'mono').map((font) => font.id);
const families = [
    { name: 'Sans serif', kind: 'sans' },
    { name: 'Serif', kind: 'serif' },
    { name: 'Monospace', kind: 'mono' },
].map(({ name, kind }) => ({
    name,
    options: DESIGNER_FONTS.filter((font) => font.kind === kind).map((font) => ({
        label: font.name,
        family: font.family,
        value: font.id,
    })),
}));

const inherit = { name: '', options: [{ value: 'inherit', label: 'Same as body' }] };

export const FIELDS: readonly Field[] = [
    { key: 'heading', label: 'Heading', groups: [inherit, ...families] },
    { key: 'body', label: 'Body', groups: families },
    { key: 'mono', label: 'Mono', groups: families },
    { key: 'scale', label: 'Size', groups: [{ name: '', options: sizes }] },
    { key: 'leading', label: 'Leading', groups: [{ name: '', options: leading }] },
    { key: 'flow', label: 'Flow', groups: [{ name: '', options: flow }] },
    { key: 'measure', label: 'Measure', groups: [{ name: '', options: measures }] },
];

export const TYPESET_CHOICES = {
    body: fonts,
    heading: ['inherit', ...fonts],
    mono: fonts,
    scale: sizes.map((item) => item.value),
    leading: leading.map((item) => item.value),
    flow: flow.map((item) => item.value),
    measure: measures.map((item) => item.value),
    item: SAMPLES.map((sample) => sample.id),
};

export const SHUFFLE_LIMITS = {
    body: textFonts,
    heading: ['inherit', ...textFonts],
    mono: DESIGNER_FONTS.filter((font) => font.kind === 'mono').map((font) => font.id),
};

/**
 * Angular's style map and the exported CSS share these properties. Width applies to the
 * document wrapper. Other properties set the typographic rhythm.
 */
type TypesetStyles = Readonly<
    Record<
        | '--typeset-font-body'
        | '--typeset-font-heading'
        | '--typeset-font-mono'
        | '--typeset-size'
        | '--typeset-leading'
        | '--typeset-flow'
        | 'max-width',
        string
    >
>;

/**
 * Resolves inherited fonts and computes style values so preview and export use the same units
 * and fallback typefaces.
 * @param settings Validated editor settings or temporary preview values.
 * @returns Container properties and the line width for its wrapper.
 */
export function typesetStyles(settings: TypesetSettings): TypesetStyles {
    const heading = settings.heading === 'inherit' ? settings.body : settings.heading;
    return {
        '--typeset-font-body': designerFontStack(settings.body),
        '--typeset-font-heading': designerFontStack(heading),
        '--typeset-font-mono': designerFontStack(settings.mono),
        '--typeset-size': settings.scale + 'px',
        '--typeset-leading': settings.leading,
        '--typeset-flow': settings.flow,
        'max-width': measures.find((option) => option.value === settings.measure)?.width ?? '37em',
    };
}

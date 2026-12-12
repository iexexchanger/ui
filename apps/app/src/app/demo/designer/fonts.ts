/**
 * Describes a font in the editor and its portable CSS representation. Only exported code for
 * external applications needs an import.
 */
export interface DesignerFont {
    readonly id: string;
    readonly name: string;
    readonly family: string;
    readonly kind: 'sans' | 'serif' | 'mono';
    readonly cssImport?: string;
}

const sans = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const mono = 'ui-monospace, Menlo, Consolas, monospace';
const geist = `"Geist", ${sans}`;

/**
 * The site serves Geist from its own assets. Other typefaces resolve through the user's system
 * with a fallback for missing fonts. Use cssImport only when generating export text.
 */
export const DESIGNER_FONTS: readonly DesignerFont[] = [
    {
        id: 'geist',
        name: 'Geist',
        kind: 'sans',
        family: geist,
        cssImport:
            '@import url("https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap");',
    },
    { id: 'system', name: 'System UI', kind: 'sans', family: sans },
    { id: 'arial', name: 'Arial', kind: 'sans', family: 'Arial, Helvetica, sans-serif' },
    { id: 'verdana', name: 'Verdana', kind: 'sans', family: 'Verdana, Geneva, sans-serif' },
    {
        id: 'trebuchet',
        name: 'Trebuchet MS',
        kind: 'sans',
        family: '"Trebuchet MS", "Lucida Sans", sans-serif',
    },
    { id: 'serif', name: 'System Serif', kind: 'serif', family: 'ui-serif, serif' },
    { id: 'georgia', name: 'Georgia', kind: 'serif', family: 'Georgia, "Times New Roman", serif' },
    {
        id: 'times',
        name: 'Times New Roman',
        kind: 'serif',
        family: '"Times New Roman", Times, serif',
    },
    {
        id: 'palatino',
        name: 'Palatino',
        kind: 'serif',
        family: 'Palatino, "Palatino Linotype", "Book Antiqua", serif',
    },
    {
        id: 'geist-mono',
        name: 'Geist Mono',
        kind: 'mono',
        family: `"Geist Mono", ${mono}`,
        cssImport:
            '@import url("https://fonts.googleapis.com/css2?family=Geist+Mono:wght@100..900&display=swap");',
    },
    { id: 'system-mono', name: 'System Mono', kind: 'mono', family: mono },
    {
        id: 'courier',
        name: 'Courier New',
        kind: 'mono',
        family: '"Courier New", Courier, monospace',
    },
];

/**
 * Looks up a CSS font stack by the editor setting's ID.
 *
 * @param id Selected typeface ID, or inherit for headings.
 * @returns A supported stack, defaulting to Geist for an unknown key.
 */
export function designerFontStack(id: string): string {
    if (id === 'inherit') {
        return 'inherit';
    }
    return DESIGNER_FONTS.find((font) => font.id === id)?.family ?? geist;
}

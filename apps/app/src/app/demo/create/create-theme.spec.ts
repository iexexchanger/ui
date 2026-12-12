import { parseTheme, UI_THEME_TOKENS } from '@iexexchanger/iex-ui-schema';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../theme-builder.model';
import { BASE_COLORS, CREATE_STYLES, DEFAULT_DESIGN, THEME_COLORS } from './create-design';
import { createTheme } from './create-theme';

describe('New project palettes', () => {
    it('generates independent light and dark accents with readable text and CLI tokens', () => {
        const selected = new Set<string>();
        for (const theme of THEME_COLORS) {
            const pair = createTheme({ ...DEFAULT_DESIGN, theme });
            selected.add(pair.light['--primary']);
            const cli = { schemaVersion: 1, light: {}, dark: {} };
            for (const mode of ['light', 'dark'] as const) {
                const palette = pair[mode];
                expect(
                    contrastRatio(palette['--primary'], palette['--primary-foreground']),
                ).toBeGreaterThanOrEqual(4.5);
                cli[mode] = Object.fromEntries(UI_THEME_TOKENS.map((key) => [key, palette[key]]));
            }
            expect(parseTheme(cli)).toEqual(cli);
        }
        expect(selected.size).toBe(THEME_COLORS.length);
    });

    it('changes only chart colors and preserves the primary action and both surfaces', () => {
        const baseline = createTheme(DEFAULT_DESIGN);
        const chart = createTheme({ ...DEFAULT_DESIGN, chartColor: 'teal' });
        for (const mode of ['light', 'dark'] as const) {
            const colors = new Set<string>();
            for (const index of [1, 2, 3, 4, 5]) {
                const key = '--chart-' + index;
                const color = chart[mode][key];
                expect(color).toMatch(/^#[0-9a-f]{6}$/i);
                expect(color).not.toBe(baseline[mode][key]);
                colors.add(color);
            }
            expect(colors.size).toBe(5);
            for (const token of UI_THEME_TOKENS) {
                expect(chart[mode][token]).toBe(baseline[mode][token]);
            }
        }
    });

    it('inverts the menu independently of the page and highlights the selected item', () => {
        const theme = createTheme({
            ...DEFAULT_DESIGN,
            menuColor: 'inverted',
            menuAccent: 'bold',
            theme: 'violet',
        });
        expect(theme.light['--sidebar']).toBe(theme.dark['--card']);
        expect(theme.light['--sidebar-accent']).toBe(theme.dark['--primary']);
        expect(theme.light['--sidebar-accent-foreground']).toBe(theme.dark['--primary-foreground']);
        const translucent = createTheme({ ...DEFAULT_DESIGN, menuColor: 'default-translucent' });
        expect(translucent.light['--sidebar']).toContain('transparent');
    });

    it('changes neutrals, dimensions, heading font, and cursor without reading CSS from the URL', () => {
        const color = BASE_COLORS.map(
            (baseColor) => createTheme({ ...DEFAULT_DESIGN, baseColor }).dark['--background'],
        );
        expect(new Set(color).size).toBe(BASE_COLORS.length);
        const presets = CREATE_STYLES.map(
            (style) => createTheme({ ...DEFAULT_DESIGN, style }).light,
        );
        expect(
            new Set(presets.map((tokens) => tokens['--radius'] + tokens['--control-height'])).size,
        ).toBe(CREATE_STYLES.length);
        const design = createTheme({
            ...DEFAULT_DESIGN,
            fontHeading: 'georgia',
            font: 'system',
            radius: 'none',
            pointer: 'pointer',
        });
        expect(design.light['--font-heading']).toContain('Georgia');
        expect(design.light['--font-sans']).toContain('system-ui');
        expect(design.light['--cursor-pointer']).toBe('pointer');
        for (const token of ['--radius', '--radius-sm', '--radius-lg', '--radius-xl']) {
            expect(design.dark[token]).toBe('0rem');
        }
        const inherited = createTheme({ ...DEFAULT_DESIGN, font: 'not-a-css-value' }).light;
        expect(inherited['--font-heading']).toBe(inherited['--font-sans']);
        expect(inherited['--font-sans']).not.toContain('not-a-css-value');
    });
});

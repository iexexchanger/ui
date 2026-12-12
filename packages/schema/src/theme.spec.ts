import { describe, expect, it } from 'vitest';
import { UI_THEME_TOKENS, getTheme, listThemes, parseTheme, serializeTheme } from './theme';

describe('iEX UI theme exchange', () => {
    it('returns four independent presets with complete light and dark palettes', () => {
        expect(listThemes()).toEqual(['indigo', 'teal', 'graphite', 'violet']);
        for (const name of listThemes()) {
            const theme = getTheme(name);
            expect(Object.keys(theme.light).sort()).toEqual([...UI_THEME_TOKENS].sort());
            expect(Object.keys(theme.dark).sort()).toEqual([...UI_THEME_TOKENS].sort());
            expect(theme.light['--background']).not.toBe(theme.dark['--background']);
            expect(Object.isFrozen(theme.light)).toBe(true);
        }
        expect(() => getTheme('unknown')).toThrow(/unknown/i);
    });

    it.each(['json', 'css', 'scss'] as const)('reads a %s export without losing tokens', (format) => {
        const theme = getTheme('indigo');
        const custom = {
            ...theme,
            dark: { ...theme.dark, '--radius': '1.75rem', '--primary': '#12Ab34' },
        };
        const text = serializeTheme(custom, format);
        expect(text).toContain('#12Ab34');
        expect(parseTheme(text)).toEqual(custom);
        expect(parseTheme(text.replaceAll('\n', '\r\n'))).toEqual(custom);
        if (format !== 'json') {
            expect(text).toContain(':root {');
            expect(text).toContain('.dark {');
            expect(() => parseTheme(text + '\nbody { display: none; }')).toThrow();
        }
    });

    it('rejects unrecognized schemas, incomplete palettes, and unsupported CSS values', () => {
        const base = getTheme('graphite');
        expect(() => parseTheme({ ...base, schemaVersion: 2 })).toThrow();
        expect(() => parseTheme({ ...base, unrelated: 10 })).toThrow();
        expect(() => parseTheme({ ...base, dark: {} })).toThrow();
        for (const [key, value] of [
            ['--primary', '#123'],
            ['--primary', '#000000; background: red'],
            ['--radius', '5rem'],
            ['--radius', '2px'],
            ['--input-control-height', '0rem'],
            ['--input-control-height', '6rem'],
            ['--unknown', '#000000'],
        ]) {
            const invalid = { ...base, light: { ...base.light, [key]: value } };
            expect(() => parseTheme(invalid)).toThrow();
            expect(() => serializeTheme(invalid, 'css')).toThrow();
        }
    });

    it('rejects duplicate CSS properties and changes to SCSS variable bindings', () => {
        const base = getTheme('teal');
        const css = serializeTheme(base, 'css');
        const scss = serializeTheme(base, 'scss');
        expect(() => parseTheme(css.replace(':root {', ':root { --primary: #ffffff;'))).toThrow();
        expect(() =>
            parseTheme(scss.replace('#{$iex-light-primary}', '#{$iex-dark-primary}')),
        ).toThrow();
    });
});

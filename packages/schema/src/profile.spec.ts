import { describe, expect, it } from 'vitest';
import * as schema from './index';

describe('Portable palette contracts', () => {
    it('resolves inherited tokens per palette without modifying siblings', () => {
        const base = schema.designProfile(schema.getTheme('teal'));
        expect(schema.coreTheme(base)).toEqual(schema.getTheme('teal'));
        const product = schema.extendProfile(base, {
            light: {
                '--base-brand': '#526885',
                '--primary': '{base-brand}',
                '--primary-button-bg-color': '{primary}',
            },
        });
        const client = schema.extendProfile(product, { light: { '--base-brand': '#123456' } });
        expect(schema.profilePalette(client, 'light')['--primary-button-bg-color']).toBe('#123456');
        expect(schema.profilePalette(product, 'light')['--primary']).toBe('#526885');
        expect(schema.profilePalette(client, 'dark')).toEqual(base.dark);
        expect(schema.designProfile(schema.serializeThemeSource(client, 'json'))).toEqual(client);
        expect(() =>
            schema.extendProfile(product, { light: { '--primary': '{primary-button-bg-color}' } }),
        ).toThrow(/circular/i);
        expect(() =>
            schema.extendProfile(product, { light: { '--primary': '{missing}' } }),
        ).toThrow(/unknown/i);
    });

    it('keeps exact zero durations, CSS dimensions and aliases in design token exchange', () => {
        const profile = schema.extendProfile(schema.designProfile(schema.getTheme('teal')), {
            dark: {
                '--primary-button-bg-color': '{primary}',
                '--motion-duration-fast': '0ms',
                '--radius': '0rem',
            },
        });
        const tokens = schema.toDesignTokens(profile);
        expect(tokens.dark['primary-button-bg-color'].$value).toBe('{dark.primary}');
        expect(tokens.dark['radius'].$value).toEqual({ value: 0, unit: 'rem' });
        expect(schema.fromDesignTokens(JSON.parse(JSON.stringify(tokens)))).toEqual(profile);
        expect(() =>
            schema.fromDesignTokens({
                ...tokens,
                dark: { ...tokens.dark, bad: { $type: 'shadow', $value: 'anything' } },
            }),
        ).toThrow(/bad/);
    });

    it('keeps light-only overrides out of the dark root and scopes typography to its mode', () => {
        const profile = schema.extendProfile(schema.designProfile(schema.getTheme('teal')), {
            light: { '--primary-button-bg-color': '#ffffff', '--ui-text-size': '18px' },
            dark: { '--ui-text-leading': '1.9' },
        });
        for (const format of ['css', 'scss'] as const) {
            const css = schema.serializeThemeSource(profile, format);
            expect(css.match(/^:root \{[^}]*\}/)?.[0]).not.toContain('--primary-button-bg-color');
            expect(css).toMatch(
                /:root:where\(:not\(\.dark\)\) \{[^}]*--primary-button-bg-color: #ffffff/,
            );
            expect(css).toMatch(
                /:where\(:root:not\(\.dark\)\) body \{[^}]*font-size: var\(--ui-text-size/,
            );
            expect(css).toMatch(
                /:where\(:root\.dark\) body \{[^}]*line-height: var\(--ui-text-leading/,
            );
        }
    });

    it('distinguishes a missing design token extension from invalid settings', () => {
        const original = schema.designProfile(schema.getTheme('teal'));
        const { light, dark } = schema.toDesignTokens(original);
        expect(schema.fromDesignTokens({ light, dark })).toEqual(original);
        const namespace = 'com.iexexchanger.ui';
        for (const value of [
            null,
            { density: null },
            { motion: null },
            { editor: null },
            { light: null },
            { dark: null },
            { densitiy: 'compact' },
        ]) {
            expect(() =>
                schema.fromDesignTokens({ light, dark, $extensions: { [namespace]: value } }),
            ).toThrow();
        }
        expect(schema.fromDesignTokens({ light, dark, $extensions: { unrelated: null } })).toEqual(
            original,
        );
    });

    it('applies density only to the effective palette and rejects unknown style fields', () => {
        const base = schema.designProfile(schema.getTheme('indigo'));
        const dense = schema.extendProfile(base, { density: 'compact' });
        expect(schema.profilePalette(dense, 'dark')['--input-control-height']).toBe('2.25rem');
        expect(schema.coreTheme(dense).dark['--input-control-height']).toBe('2.5rem');
        for (const value of ['url(example)', 'x;--other:red', '"broken', 'var(--font)']) {
            expect(() => schema.extendProfile(base, { light: { '--font-sans': value } })).toThrow();
        }
        expect(() => schema.designProfile({ ...base, extra: true })).toThrow();
    });
});

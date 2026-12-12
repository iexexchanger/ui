import { describe, expect, it } from 'vitest';
import { CREATE_STYLES, DEFAULT_DESIGN, type CreateDesign } from './create-design';
import { CREATE_CHOICES, DESIGN_KEYS } from './create-options';
import { CREATE_PRESETS, decodeDesign, encodeDesign, matchingPreset } from './create-presets';

describe('Sharing iEX UI appearance settings', () => {
    it('round-trips every appearance setting through a standalone code', () => {
        const known = new Set<string>();
        for (const field of DESIGN_KEYS) {
            for (const value of CREATE_CHOICES[field]) {
                const design: CreateDesign = { ...DEFAULT_DESIGN, [field]: value };
                const code = encodeDesign(design);
                const decoded = decodeDesign('  ' + code + '  ');
                expect(code).toMatch(/^iex1-[a-z0-9]+$/);
                expect(decoded).toEqual(
                    Object.fromEntries(DESIGN_KEYS.map((key) => [key, design[key]])),
                );
                if (value !== DEFAULT_DESIGN[field]) {
                    expect(known.has(code)).toBe(false);
                    known.add(code);
                }
            }
        }
    });

    it('excludes environment settings even when exporting from a single example', () => {
        const code = encodeDesign({
            ...DEFAULT_DESIGN,
            sample: 'calendar',
            base: 'native',
            dir: 'rtl',
            mode: 'dark',
            pointer: 'pointer',
        });
        expect(code).toBe(encodeDesign(DEFAULT_DESIGN));
        expect(Object.keys(decodeDesign(code) ?? {}).sort()).toEqual([...DESIGN_KEYS].sort());
    });

    it('rejects incomplete or unknown formats in full', () => {
        const code = encodeDesign(DEFAULT_DESIGN);
        for (const invalid of [
            '',
            'https://example.org/',
            'iex0-0000000000',
            'iex1-zzzzzzzzzz',
            code + 'x',
            code.slice(1),
            code.slice(0, -1),
        ]) {
            expect(decodeDesign(invalid)).toBeNull();
        }
    });

    it('gives each style a distinct configuration and marks other combinations as custom', () => {
        expect(CREATE_PRESETS.map((preset) => preset.value)).toEqual(CREATE_STYLES);
        for (const preset of CREATE_PRESETS) {
            const design = { ...DEFAULT_DESIGN, ...preset.design, sample: 'input' };
            expect(matchingPreset(design)).toBe(preset.value);
            expect({ ...design, ...decodeDesign(encodeDesign(design)) }).toEqual(design);
        }
        expect(matchingPreset({ ...DEFAULT_DESIGN, theme: 'pink' })).toBeNull();
    });
});

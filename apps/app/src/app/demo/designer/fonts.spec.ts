import { DESIGNER_FONTS, designerFontStack } from './fonts';

describe('Editor fonts', () => {
    it('uses local Geist and Geist Mono fonts with system fallbacks', () => {
        expect(designerFontStack('geist')).toMatch(/^"Geist", .*sans-serif$/);
        expect(designerFontStack('geist-mono')).toMatch(/^"Geist Mono", .*monospace$/);
        const imports = DESIGNER_FONTS.filter((font) => font.cssImport);
        expect(imports.map((font) => font.id)).toEqual(['geist', 'geist-mono']);
        for (const font of imports) {
            expect(font.cssImport).toMatch(
                /^@import url\("https:\/\/fonts\.googleapis\.com\/css2\?family=Geist/,
            );
        }
    });

    it('lists unique choices across all three families and rejects arbitrary CSS', () => {
        const ids = new Set(DESIGNER_FONTS.map((font) => font.id));
        expect(ids.size).toBe(DESIGNER_FONTS.length);
        expect(new Set(DESIGNER_FONTS.map((font) => font.kind))).toEqual(
            new Set(['sans', 'serif', 'mono']),
        );
        for (const font of DESIGNER_FONTS) {
            expect(designerFontStack(font.id)).toBe(font.family);
            expect(font.family).not.toContain('url(');
        }
        expect(designerFontStack('inherit')).toBe('inherit');
        expect(designerFontStack('unknown; color: red')).toBe(designerFontStack('geist'));
    });
});

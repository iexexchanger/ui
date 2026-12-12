import {
    fromHsl,
    fromRgb,
    normalizeHsva,
    parseHex,
    toHex,
    toHsl,
    toRgb,
} from './color-picker-color';

/**
 * Keep fractional channel values across pointer moves. An empty number field must never pass NaN to
 * a gradient or model.
 */
describe('HSVA normalization', () => {
    it('preserves fractional values and both hue endpoints', () => {
        const color = { h: 360, s: 20.25, v: 70.5, a: 0.75 };
        expect(normalizeHsva(color)).toEqual(color);
        expect(normalizeHsva({ h: -1, s: 110, v: -5, a: 2 })).toEqual({ h: 0, s: 100, v: 0, a: 1 });
        expect(normalizeHsva({ h: 450, s: -1, v: 120, a: -1 })).toEqual({
            h: 360,
            s: 0,
            v: 100,
            a: 0,
        });
    });

    it('defaults invalid channels to opaque black', () => {
        expect(normalizeHsva({ h: NaN, s: NaN, v: NaN, a: NaN })).toEqual({
            h: 0,
            s: 0,
            v: 0,
            a: 1,
        });
    });
});

/**
 * Cover all six hue segments and rounding after channel mixing. Keep alpha independent of byte
 * conversion.
 */
describe('sRGB conversions', () => {
    it.each([
        [0, 255, 0, 0],
        [30, 255, 128, 0],
        [60, 255, 255, 0],
        [120, 0, 255, 0],
        [180, 0, 255, 255],
        [240, 0, 0, 255],
        [300, 255, 0, 255],
        [330, 255, 0, 128],
        [360, 255, 0, 0],
    ])('recovers channels for hue %i°', (h, r, g, b) => {
        const rgba = { r, g, b, a: 0.372 };
        expect(toRgb({ h, s: 100, v: 100, a: rgba.a })).toEqual(rgba);
        expect(toRgb(fromRgb(rgba))).toEqual(rgba);
    });

    it('preserves the selected hue for white, gray, and black', () => {
        for (const value of [0, 127, 255]) {
            const rgba = { r: value, g: value, b: value, a: 0 };
            const color = fromRgb(rgba, 251.2);
            expect(color.h).toBe(251.2);
            expect(color.s).toBe(0);
            expect(toRgb(color)).toEqual(rgba);
        }
    });

    it('accepts individual channel inputs outside the scale', () => {
        expect(fromRgb({ r: -10, g: NaN, b: 300, a: 2 }, 20)).toEqual({
            h: 240,
            s: 100,
            v: 100,
            a: 1,
        });
        expect(toRgb({ h: 0, s: 50, v: 50, a: -1 })).toEqual({ r: 128, g: 64, b: 64, a: 0 });
    });

    it('rounds exact half-byte values up after HSV and HSL conversion', () => {
        // Both examples place the red channel halfway between adjacent byte values.
        expect(toRgb({ h: 292, s: 75, v: 100, a: 1 }).r).toBe(230);
        expect(toRgb(fromHsl({ h: 245, s: 80, l: 58, a: 1 })).r).toBe(77);
        expect(toRgb({ h: 292, s: 75, v: 99.99999, a: 1 }).r).toBe(229);
    });
});

/**
 * Pasted values may use shorthand, surrounding spaces, or mixed case. Always preserve leading zeros
 * in field output.
 */
describe('Hex color parsing and formatting', () => {
    it.each([
        ['#0aF', '#00aaffff'],
        ['0aF', '#00aaffff'],
        ['  #03F8  ', '#0033ff88'],
        ['bEE0', '#bbeeee00'],
        ['be00', '#bbee0000'],
        ['#123456', '#123456ff'],
        ['00ABFF', '#00abffff'],
        ['#00102080', '#00102080'],
        [' ABCDEF00 ', '#abcdef00'],
    ])('expands %j to %s', (value, expected) => {
        const color = parseHex(value);
        if (!color) throw new Error(`Could not parse the color "${value}".`);
        expect(toHex(color, true)).toBe(expected);
        expect(toHex(color)).toBe(expected.slice(0, 7));
    });

    it('carries hue over only for achromatic colors', () => {
        expect(parseHex('#444444', 214)?.h).toBe(214);
        expect(parseHex('#00ff00', 214)?.h).toBe(120);
        expect(toHex({ h: 240, s: 100, v: 100, a: 0.5 }, true)).toBe('#0000ff80');
    });

    it('accepts an empty value after form reset', () => {
        expect(parseHex(null)).toBeNull();
        expect(parseHex(undefined)).toBeNull();
    });

    it.each([
        '',
        '#',
        '00',
        '#12345',
        'abcdefg',
        '#1234567',
        '123456789',
        '#abcdzz',
        '##fff',
        '12 3',
        'rgb(0 0 0)',
    ])('rejects incomplete or malformed input %j', (input) =>
        expect(parseHex(input)).toBeNull(),
    );
});

/**
 * Convert directly between HSL and HSV without rounding through 8-bit sRGB. Include endpoints where
 * saturation is undefined.
 */
describe('HSL conversions', () => {
    it('distinguishes brightness from lightness for saturated and tinted colors', () => {
        expect(toHsl({ h: 150, s: 100, v: 100, a: 0.5 })).toEqual({
            h: 150,
            s: 100,
            l: 50,
            a: 0.5,
        });
        expect(fromHsl({ h: 31, s: 100, l: 75, a: 0.3 })).toEqual({ h: 31, s: 50, v: 100, a: 0.3 });
        expect(fromHsl({ h: -1, s: 120, l: 25, a: 2 })).toEqual({ h: 0, s: 100, v: 50, a: 1 });
    });

    it.each([0, 100])('retains hue at lightness %i', (l) => {
        const color = { h: 360, s: 0, l, a: 0 };
        const hsva = fromHsl({ ...color, s: 52 });
        expect(hsva).toEqual({ h: 360, s: 0, v: l, a: 0 });
        expect(toHsl(hsva)).toEqual(color);
    });

    it('preserves fractional channels across a mode round trip', () => {
        const original = { h: 134.9, s: 41.234, v: 75.123, a: 0.457 };
        const result = fromHsl(toHsl(original));
        expect(result.h).toBe(original.h);
        expect(result.s).toBeCloseTo(original.s, 10);
        expect(result.v).toBeCloseTo(original.v, 10);
        expect(result.a).toBe(original.a);
    });
});

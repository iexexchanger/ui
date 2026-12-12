import { clampNumber as clamp } from '../../utils/number';

export { clamp };

/**
 * Internal picker color. Hue ranges from 0 to 360 degrees, saturation and brightness are
 * percentages, and opacity ranges from 0 to 1.
 */
export interface Hsva {
    readonly h: number;
    readonly s: number;
    readonly v: number;
    readonly a: number;
}

/**
 * sRGB channels for numeric inputs and hex output. Each color channel occupies one byte. Alpha
 * stays fractional until hex serialization.
 */
export interface Rgba {
    readonly r: number;
    readonly g: number;
    readonly b: number;
    readonly a: number;
}

/**
 * Hue and alpha use the HSVA scales. Saturation and lightness accept fractional percentages.
 */
export interface Hsla {
    readonly h: number;
    readonly s: number;
    readonly l: number;
    readonly a: number;
}

/**
 * Replaces `NaN` from an empty numeric input before clamping the channel.
 * @param value Current channel value.
 * @param max Upper bound of the scale. The lower bound is always zero.
 * @param fallback Value for an empty field, or one for the alpha channel.
 * @returns Clamped value without rounding.
 */
function channel(value: number, max: number, fallback = 0): number {
    return Number.isNaN(value) ? fallback : clamp(value, 0, max);
}

/**
 * Preserves intermediate precision and the 360° endpoint of the hue scale.
 * @param color Values from the palette or channel inputs.
 * @returns Color with each channel clamped to its valid range.
 */
export function normalizeHsva(color: Hsva): Hsva {
    return {
        h: channel(color.h, 360),
        s: channel(color.s, 100),
        v: channel(color.v, 100),
        a: channel(color.a, 1, 1),
    };
}

/**
 * Derives hue from the dominant sRGB channel.
 * @param color Red, green, blue, and opacity values.
 * @param fallbackHue Current hue to preserve for grayscale colors.
 * @returns Picker color with the original brightness and opacity precision.
 */
export function fromRgb(color: Rgba, fallbackHue = 0): Hsva {
    const r = channel(color.r, 255);
    const g = channel(color.g, 255);
    const b = channel(color.b, 255);
    const max = Math.max(r, g, b);
    const spread = max - Math.min(r, g, b);
    let h = fallbackHue;
    if (spread > 0) {
        if (max === r) {
            h = (60 * (g - b)) / spread;
        } else if (max === g) {
            h = 120 + (60 * (b - r)) / spread;
        } else {
            h = 240 + (60 * (r - g)) / spread;
        }
        // Red spans both sides of the zero-degree boundary.
        if (h < 0) h += 360;
    }
    return normalizeHsva({
        h,
        s: max === 0 ? 0 : (100 * spread) / max,
        v: (100 * max) / 255,
        a: color.a,
    });
}

/**
 * Corrects floating-point drift at half-byte increments during HSL → HSV → sRGB conversion. The
 * tolerance uses the 0–255 channel scale.
 * @param value Channel value before the final rounding step.
 * @returns Byte rounded to the nearest integer, with ties rounded up.
 */
function roundByte(value: number): number {
    return Math.round(value + 2 * Number.EPSILON * 255);
}

/**
 * Computes sRGB channels within one of six sectors of the color wheel.
 * @param color Current picker color.
 * @returns One byte per color channel and the original opacity.
 */
export function toRgb(color: Hsva): Rgba {
    const { h, s, v, a } = normalizeHsva(color);
    const sector = h / 60;
    const maximum = (255 * v) / 100;
    const minimum = maximum * (1 - s / 100);
    const high = roundByte(maximum);
    const low = roundByte(minimum);
    // The intermediate channel rises in even sectors and falls in odd sectors.
    const fraction = 1 - Math.abs((sector % 2) - 1);
    const middle = roundByte(minimum + (maximum - minimum) * fraction);
    switch (Math.floor(sector) % 6) {
        case 0:
            return { r: high, g: middle, b: low, a };
        case 1:
            return { r: middle, g: high, b: low, a };
        case 2:
            return { r: low, g: high, b: middle, a };
        case 3:
            return { r: low, g: middle, b: high, a };
        case 4:
            return { r: middle, g: low, b: high, a };
        default:
            return { r: high, g: low, b: middle, a };
    }
}

/**
 * Parses a hex color without accessing the DOM.
 * @param value Three, four, six, or eight digits with an optional `#` and surrounding whitespace.
 * @param fallbackHue Hue to retain for grayscale input.
 * @returns Picker color, or `null` after a form reset or for incomplete or invalid input.
 */
export function parseHex(value: string | null | undefined, fallbackHue = 0): Hsva | null {
    if (typeof value !== 'string') return null;
    const digits = value.trim().replace(/^#/, '');
    if (!/^(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(digits)) return null;
    const hex = digits.length <= 4 ? Array.from(digits, (digit) => digit + digit).join('') : digits;
    return fromRgb(
        {
            r: Number.parseInt(hex.slice(0, 2), 16),
            g: Number.parseInt(hex.slice(2, 4), 16),
            b: Number.parseInt(hex.slice(4, 6), 16),
            a: hex.length === 8 ? Number.parseInt(hex.slice(6), 16) / 255 : 1,
        },
        fallbackHue,
    );
}

/**
 * Serializes the color as lowercase hex with leading zeros.
 * @param color Picker color before channel rounding.
 * @param alpha Whether to include the alpha byte even for fully opaque colors.
 * @returns Full `#rrggbb` or `#rrggbbaa` color code.
 */
export function toHex(color: Hsva, alpha = false): string {
    const { r, g, b, a } = toRgb(color);
    const channels = [r, g, b];
    if (alpha) channels.push(roundByte(a * 255));
    return '#' + channels.map((value) => value.toString(16).padStart(2, '0')).join('');
}

/**
 * Calculates HSV brightness and saturation directly from HSL to avoid rounding through sRGB.
 * @param color Current HSL inputs and opacity.
 * @returns Picker color retaining the specified hue even for grayscale values.
 */
export function fromHsl(color: Hsla): Hsva {
    const lightness = channel(color.l, 100);
    const halfChroma = (Math.min(lightness, 100 - lightness) * channel(color.s, 100)) / 100;
    const v = lightness + halfChroma;
    const s = v === 0 ? 0 : (200 * halfChroma) / v;
    return normalizeHsva({ h: color.h, s, v, a: color.a });
}

/**
 * Computes HSL lightness and saturation without discarding fractional values.
 * @param color Current picker state.
 * @returns HSL inputs with the original opacity.
 */
export function toHsl(color: Hsva): Hsla {
    const { h, s, v, a } = normalizeHsva(color);
    const halfChroma = (v * s) / 200;
    const l = v - halfChroma;
    const limit = Math.min(l, 100 - l);
    const saturation = limit === 0 ? 0 : channel((100 * halfChroma) / limit, 100);
    return { h, s: saturation, l, a };
}

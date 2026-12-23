/**
 * Keep all significant digits by default. Truncate discards digits toward zero, half-up rounds
 * ties away from zero, and half-even rounds ties to the nearest even retained digit.
 */
export type UiDecimalRounding = 'reject' | 'truncate' | 'half-up' | 'half-even';

/**
 * Precision includes digits on both sides of the point. Scale reserves fractional digits even
 * when the entered value has fewer decimal places. Bounds are inclusive exact decimal strings.
 */
export interface UiDecimalRules {
    readonly precision?: number;
    readonly scale?: number;
    readonly rounding?: UiDecimalRounding;
    readonly minimum?: string | null;
    readonly maximum?: string | null;
}

/**
 * A valid result is the canonical native submission value. An empty draft is distinct from
 * zero and from an unfinished sign or separator.
 */
export type UiDecimalResult =
    | { readonly kind: 'valid'; readonly value: string }
    | {
          readonly kind:
              | 'empty'
              | 'incomplete'
              | 'invalid'
              | 'configuration'
              | 'scale'
              | 'precision'
              | 'minimum'
              | 'maximum';
      };

const decimal = /^-?(?:\d+|\d*\.\d+)$/;

/**
 * Compares two valid decimal strings by sign and magnitude. Right padding the fractional
 * parts avoids conversion through a floating-point value.
 */
function compareDecimal(left: string, right: string): number {
    const [a, af = ''] = left.replace(/^-?0*/, '').split('.');
    const [b, bf = ''] = right.replace(/^-?0*/, '').split('.');
    const negativeA = left.startsWith('-') && /[1-9]/.test(left);
    const negativeB = right.startsWith('-') && /[1-9]/.test(right);
    if (negativeA !== negativeB) return negativeA ? -1 : 1;
    const places = Math.max(af.length, bf.length);
    const x = a + af.padEnd(places, '0');
    const y = b + bf.padEnd(places, '0');
    if (x === y) return 0;
    const magnitude = x.length === y.length ? x > y : x.length > y.length;
    return magnitude === negativeA ? -1 : 1;
}

/**
 * Validates ASCII text and computes a canonical decimal without rounding an intermediate
 * binary number. A trailing decimal point stays incomplete until another digit arrives.
 *
 * @param text The complete input string, including any unfinished edit.
 * @param rules Default precision is 38 digits with up to 18 fractional places.
 * @returns The accepted value or a reason that the draft cannot be submitted.
 */
export function parseUiDecimal(text: string, rules: UiDecimalRules = {}): UiDecimalResult {
    const { precision = 38, scale = 18, rounding = 'reject', minimum, maximum } = rules;
    if (
        !Number.isInteger(precision) ||
        precision < 1 ||
        precision > 1000 ||
        !Number.isInteger(scale) ||
        scale < 0 ||
        scale > precision ||
        !['reject', 'truncate', 'half-up', 'half-even'].includes(rounding) ||
        (minimum != null && !decimal.test(minimum)) ||
        (maximum != null && !decimal.test(maximum)) ||
        (minimum != null && maximum != null && compareDecimal(minimum, maximum) > 0)
    ) {
        return { kind: 'configuration' };
    }
    if (!text) return { kind: 'empty' };
    if (text === '-' || /^-?\d*\.$/.test(text)) return { kind: 'incomplete' };
    if (!decimal.test(text)) return { kind: 'invalid' };
    const [whole, fraction = ''] = text.replace(/^-/, '').split('.');
    let integer = whole.replace(/^0+/, '');
    if (integer.length > precision - scale) return { kind: 'precision' };
    let retained = fraction.slice(0, scale);
    if (fraction.length > scale) {
        if (rounding === 'reject') return { kind: 'scale' };
        const discarded = fraction.slice(scale);
        const digits = (integer || '0') + retained;
        const odd = /[13579]$/.test(digits);
        const aboveHalf =
            discarded[0] > '5' || (discarded[0] === '5' && /[1-9]/.test(discarded.slice(1)));
        const upOnTie = discarded[0] === '5' && (rounding === 'half-up' || odd);
        if (rounding !== 'truncate' && (aboveHalf || upOnTie)) {
            const carry = (BigInt(digits) + 1n).toString().padStart(scale + 1, '0');
            integer = carry.slice(0, carry.length - scale).replace(/^0+/, '');
            retained = carry.slice(carry.length - scale);
        }
    }
    if (integer.length > precision - scale) return { kind: 'precision' };
    const sign = text.startsWith('-') && /[1-9]/.test(integer + retained) ? '-' : '';
    const value = sign + (integer || '0') + (retained ? '.' + retained : '');
    if (minimum != null && compareDecimal(value, minimum) < 0) return { kind: 'minimum' };
    if (maximum != null && compareDecimal(value, maximum) > 0) return { kind: 'maximum' };
    return { kind: 'valid', value };
}

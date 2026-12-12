import type { UiNumberFieldFormatOptions, UiNumberFieldParseResult } from './number-field.types';

/**
 * Integer decimal coefficient and number of fractional places derived from a finite JavaScript
 * number. A negative scale represents trailing zeros.
 */
interface DecimalNumber {
    readonly coefficient: bigint;
    readonly scale: number;
}

/**
 * Removes only the direction marks that `Intl` adds to Arabic numbers. Leave letters and other
 * characters for strict validation.
 */
function withoutDirectionMarks(value: string): string {
    return value.replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '');
}

/**
 * Shifts the decimal point in text to avoid numeric overflow in intermediate calculations. Keeps
 * very large or small magnitudes in exponent notation the field can parse.
 */
function shiftDecimalText(text: string, power: number): string {
    const match = /^([+-]?)(\d*)(?:\.(\d+))?(?:e([+-]?\d+))?$/iu.exec(text);
    if (!match) {
        return text;
    }
    const sign = match[1] ?? '';
    const integer = match[2] || '0';
    const fraction = match[3] ?? '';
    const exponent = Number(match[4] ?? 0) + power;
    const digits = integer + fraction;
    const point = integer.length + exponent;
    if (point < -20 || point > digits.length + 20) {
        return `${sign}${integer}${fraction ? `.${fraction}` : ''}e${exponent}`;
    }
    let shifted: string;
    if (point <= 0) {
        shifted = `0.${'0'.repeat(-point)}${digits}`;
    } else if (point >= digits.length) {
        shifted = digits + '0'.repeat(point - digits.length);
    } else {
        shifted = `${digits.slice(0, point)}.${digits.slice(point)}`;
    }
    shifted = shifted.replace(/^0+(?=\d)/u, '');
    if (shifted.includes('.')) {
        shifted = shifted.replace(/0+$/u, '').replace(/\.$/u, '');
    }
    return sign + shifted;
}

/**
 * Collects known `Intl` affixes and adjacent grammatical literals. Breton currency names, for
 * example, use a separate ` a ` literal before the name. Also retain the bare symbol for editing
 * and pasted text without those literals.
 */
function collectFormatAffixes(parts: readonly Intl.NumberFormatPart[]): readonly string[] {
    const result = new Set<string>();
    for (let index = 0; index < parts.length; index++) {
        const part = parts[index];
        if (!part || !['currency', 'percentSign', 'unit'].includes(part.type)) continue;
        result.add(withoutDirectionMarks(part.value));
        let start = index;
        let end = index;
        while (start > 0 && parts[start - 1]?.type === 'literal') start--;
        while (end + 1 < parts.length && parts[end + 1]?.type === 'literal') end++;
        const decorated = withoutDirectionMarks(
            parts
                .slice(start, end + 1)
                .map((entry) => entry.value)
                .join(''),
        ).trim();
        if (decorated) result.add(decorated);
    }
    return Array.from(result);
}

/**
 * Formats and parses localized numbers with a separate editing representation. Accept only finite
 * numbers, valid locale grouping, and recognized currency, percent, or unit affixes at the edges.
 */
export class UiNumberFieldNumberFormat {
    private readonly formatter: Intl.NumberFormat;
    private readonly decimal: string;
    private readonly group: string;
    private readonly minus: string;
    private readonly plus: string;
    private readonly digits: readonly (readonly [string, string])[];
    private readonly affixes: readonly string[];
    private readonly primaryGroupSize: number;
    private readonly secondaryGroupSize: number;
    private readonly percent: boolean;
    private readonly accounting: boolean;

    /**
     * Creates the formatter for an explicit locale without browser globals.
     *
     * @throws RangeError If `Intl` does not support the locale or format.
     */
    constructor(locale: string, options: UiNumberFieldFormatOptions = {}) {
        this.formatter = new Intl.NumberFormat(locale, { ...options, notation: 'standard' });
        const numberingSystem = this.formatter.resolvedOptions().numberingSystem;
        const decimalFormat = new Intl.NumberFormat(locale, {
            numberingSystem,
            useGrouping: true,
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
        });
        const parts = decimalFormat.formatToParts(123456789.5);
        this.decimal = parts.find((part) => part.type === 'decimal')?.value ?? '.';
        this.group = parts.find((part) => part.type === 'group')?.value ?? ',';
        this.minus =
            decimalFormat.formatToParts(-1).find((part) => part.type === 'minusSign')?.value ?? '-';
        this.plus =
            new Intl.NumberFormat(locale, { numberingSystem, signDisplay: 'always' })
                .formatToParts(1)
                .find((part) => part.type === 'plusSign')?.value ?? '+';
        const digitFormat = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false });
        this.digits = Array.from({ length: 10 }, (_, digit): readonly [string, string] => [
            withoutDirectionMarks(digitFormat.format(digit)),
            String(digit),
        ]).sort((left, right) => right[0].length - left[0].length);
        const groups = parts
            .filter((part) => part.type === 'integer')
            .map((part) => Array.from(part.value).length);
        this.primaryGroupSize = groups.at(-1) ?? 3;
        this.secondaryGroupSize = groups.at(-2) ?? this.primaryGroupSize;
        this.percent = options.style === 'percent';
        this.accounting = options.style === 'currency' && options.currencySign === 'accounting';
        const affixes = new Set<string>();
        const samples = new Set([1, -1, 2, 0.1]);
        if (
            options.style === 'unit' ||
            (options.style === 'currency' && options.currencyDisplay === 'name')
        ) {
            // Sample each plural category. Some locales use `many` only at large magnitudes and
            // `other` only for fractions.
            const pluralRules = new Intl.PluralRules(locale);
            const categories = new Set(pluralRules.resolvedOptions().pluralCategories);
            const candidates = [
                ...Array.from({ length: 201 }, (_, index) => index),
                1000,
                1000000,
                0.1,
                1.1,
                2.1,
            ];
            for (const candidate of candidates) {
                if (categories.delete(pluralRules.select(candidate))) samples.add(candidate);
                if (categories.size === 0) break;
            }
        }
        for (const sample of samples) {
            for (const affix of collectFormatAffixes(this.formatter.formatToParts(sample)))
                affixes.add(affix);
        }
        this.affixes = Array.from(affixes).sort((left, right) => right.length - left.length);
    }

    /**
     * Formats the value for display without applying `Intl` rounding to the model.
     */
    format(value: number): string {
        return this.formatter.format(value);
    }

    /**
     * Returns localized text without grouping, currency symbols, or precision loss. Edit
     * percentages in percentage points, so a model value of 0.125 displays as 12.5.
     */
    formatEditable(value: number): string {
        const canonical = shiftDecimalText(String(value), this.percent ? 2 : 0);
        return Array.from(canonical)
            .map((character) => {
                if (character === '.') return this.decimal;
                if (character === '-') return this.minus;
                const digit = this.digits.find((entry) => entry[1] === character);
                return digit?.[0] ?? character;
            })
            .join('');
    }

    /**
     * Parses the entire string rather than a numeric prefix. Incomplete input neither becomes zero
     * nor updates the model.
     */
    parse(text: string, commit = false): UiNumberFieldParseResult {
        let normalized = withoutDirectionMarks(text).trim();
        if (!normalized) return { kind: 'empty', value: null };
        for (const [localized, canonical] of this.digits)
            normalized = normalized.split(localized).join(canonical);
        normalized = normalized.split(this.minus).join('-').split(this.plus).join('+');
        let sign = '';
        if (this.accounting && normalized.startsWith('(') && normalized.endsWith(')')) {
            sign = '-';
            normalized = normalized.slice(1, -1).trim();
        }
        if (normalized.startsWith('-') || normalized.startsWith('+')) {
            sign += normalized[0];
            normalized = normalized.slice(1).trim();
        }
        const unadorned = this.stripAffixes(normalized);
        if (unadorned === null) return { kind: 'invalid', value: null };
        normalized = sign + unadorned;
        if (/\s/u.test(this.group))
            normalized = normalized.replace(/[\u0020\u00a0\u202f]/gu, this.group);
        let canonical = this.normalizeSeparators(normalized);
        if (canonical === null) return { kind: 'invalid', value: null };
        if (commit && /^[+-]?\d+\.$/u.test(canonical)) canonical += '0';
        if (/^[+-]?(?:\.?|\d+\.|(?:\d+(?:\.\d+)?|\.\d+)[eE][+-]?)$/u.test(canonical)) {
            return { kind: 'incomplete', value: null };
        }
        if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/u.test(canonical)) {
            return { kind: 'invalid', value: null };
        }
        const value = Number(this.percent ? shiftDecimalText(canonical, -2) : canonical);
        return Number.isFinite(value) ? { kind: 'valid', value } : { kind: 'invalid', value: null };
    }

    /**
     * Removes a recognized affix only at a string boundary and rejects repetition.
     */
    private stripAffixes(value: string): string | null {
        let result = value;
        const consumed = new Set<string>();
        for (;;) {
            const affix = this.affixes.find(
                (candidate) => result.startsWith(candidate) || result.endsWith(candidate),
            );
            if (!affix) return result.trim();
            if (consumed.has(affix)) return null;
            consumed.add(affix);
            result = result.startsWith(affix)
                ? result.slice(affix.length).trim()
                : result.slice(0, -affix.length).trim();
        }
    }

    /**
     * Validates separators before converting to JavaScript number syntax. Grouping is valid only in
     * the integer part, including Indian grouping patterns.
     *
     * @param value ASCII digits with locale-specific separators.
     * @returns A number with a decimal point, or `null` for invalid syntax.
     */
    private normalizeSeparators(value: string): string | null {
        const exponentStart = value.search(/[eE]/u);
        const mantissa = exponentStart < 0 ? value : value.slice(0, exponentStart);
        const exponent = exponentStart < 0 ? '' : value.slice(exponentStart);
        const point = mantissa.indexOf(this.decimal);
        const integer = point < 0 ? mantissa : mantissa.slice(0, point);
        const fraction = point < 0 ? '' : mantissa.slice(point + this.decimal.length);
        if (!/^\d*$/u.test(fraction)) return null;

        const sign = /^[+-]/u.exec(integer)?.[0] ?? '';
        const groups = integer.slice(sign.length).split(this.group);
        if (groups.length === 1) {
            if (!/^\d*$/u.test(groups[0])) return null;
        } else {
            if (groups.some((group) => !/^\d+$/u.test(group))) return null;
            if (groups.at(-1)?.length !== this.primaryGroupSize) return null;
            if (groups[0].length > this.secondaryGroupSize) return null;
            if (groups.slice(1, -1).some((group) => group.length !== this.secondaryGroupSize))
                return null;
        }
        const decimalPart = point < 0 ? '' : '.' + fraction;
        return sign + groups.join('') + decimalPart + exponent;
    }
}

/**
 * Converts a finite JavaScript number to a decimal integer representation without further rounding.
 */
function decimalNumber(value: number): DecimalNumber {
    const [mantissa = '0', exponent = '0'] = String(value).toLowerCase().split('e');
    const point = mantissa.indexOf('.');
    return {
        coefficient: BigInt(mantissa.replace('.', '')),
        scale: (point < 0 ? 0 : mantissa.length - point - 1) - Number(exponent),
    };
}

/**
 * Aligns the coefficient to a shared decimal scale without floating-point addition.
 */
function coefficientAtScale(value: DecimalNumber, scale: number): bigint {
    return value.coefficient * 10n ** BigInt(scale - value.scale);
}

/**
 * Performs floor division even for negative offsets from the step base.
 */
function floorDivide(value: bigint, divisor: bigint): bigint {
    const quotient = value / divisor;
    return value < 0n && value % divisor !== 0n ? quotient - 1n : quotient;
}

/**
 * Checks whether a finite number falls on the step grid anchored at `min` or zero.
 */
export function numberFieldStepMismatch(value: number, step: number, min = 0): boolean {
    const values = [decimalNumber(value), decimalNumber(step), decimalNumber(min)];
    const scale = Math.max(0, ...values.map((entry) => entry.scale));
    const [current = 0n, increment = 1n, base = 0n] = values.map((entry) =>
        coefficientAtScale(entry, scale),
    );
    return increment > 0n && (current - base) % increment !== 0n;
}

/**
 * Finds the nearest step in the requested direction using decimal arithmetic. `BigInt` is internal
 * only. The result retains standard finite JavaScript number precision and overflow preserves the
 * previous value. With `step=any`, `alignToStep=false` retains the fractional offset while still
 * enforcing `min` and `max`.
 */
export function stepNumberFieldValue(
    value: number | null,
    direction: 1 | -1,
    step: number,
    min?: number,
    max?: number,
    count = 1,
    alignToStep = true,
): number | null {
    if (!Number.isFinite(step) || step <= 0 || !Number.isFinite(count) || count < 1) return value;
    if (min !== undefined && max !== undefined && min > max) return value;
    const currentValue = value !== null && Number.isFinite(value) ? value : 0;
    const baseValue = alignToStep ? (min ?? 0) : currentValue;
    const values = [decimalNumber(currentValue), decimalNumber(step), decimalNumber(baseValue)];
    const scale = Math.max(0, ...values.map((entry) => entry.scale));
    const [current = 0n, increment = 1n, base = 0n] = values.map((entry) =>
        coefficientAtScale(entry, scale),
    );
    const relative = current - base;
    let index = floorDivide(relative, increment);
    if (direction < 0 && relative % increment !== 0n) index++;
    index += BigInt(direction) * BigInt(Math.floor(count));
    const result = Number(`${base + index * increment}e-${scale}`);
    if (!Number.isFinite(result)) return value;
    return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, result));
}

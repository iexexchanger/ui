import { describe, expect, it } from 'vitest';
import { UiNumberFieldNumberFormat, stepNumberFieldValue } from './number-field.utils';

/**
 * Check locale and precision behavior independently of the Angular DOM.
 */
describe('NumberField formatting', () => {
    it('parses localized digits, grouping, and decimals without guessing the locale', () => {
        expect(new UiNumberFieldNumberFormat('en-US').parse('1,234.5')).toEqual({
            kind: 'valid',
            value: 1234.5,
        });
        expect(new UiNumberFieldNumberFormat('de-DE').parse('1.234,5')).toEqual({
            kind: 'valid',
            value: 1234.5,
        });
        expect(new UiNumberFieldNumberFormat('fr-FR').parse('1\u202f234,5')).toEqual({
            kind: 'valid',
            value: 1234.5,
        });
        expect(new UiNumberFieldNumberFormat('ar-EG').parse('١٬٢٣٤٫٥')).toEqual({
            kind: 'valid',
            value: 1234.5,
        });
        expect(new UiNumberFieldNumberFormat('hi-IN').parse('12,34,567.5')).toEqual({
            kind: 'valid',
            value: 1234567.5,
        });
    });

    it('distinguishes empty, incomplete, malformed, and nonfinite drafts', () => {
        const format = new UiNumberFieldNumberFormat('en-US');
        expect(format.parse('  ')).toEqual({ kind: 'empty', value: null });
        for (const draft of ['-', '+', '.', '-.', '1.', '1e', '1e-']) {
            expect(format.parse(draft), draft).toEqual({ kind: 'incomplete', value: null });
        }
        for (const draft of [
            'NaN',
            'Infinity',
            '1e999',
            '1,23',
            '1,,234',
            '1,234.5.6',
            '1$2',
            '12cats',
        ]) {
            expect(format.parse(draft), draft).toEqual({ kind: 'invalid', value: null });
        }
        expect(format.parse('-1.25e2')).toEqual({ kind: 'valid', value: -125 });
    });

    it.each([
        ['en-US', '1|234'],
        ['fr-FR', '2.5'],
        ['ar-EG', '١.٥'],
    ])('rejects an unexpected separator in locale %s for %s', (locale, draft) => {
        expect(new UiNumberFieldNumberFormat(locale).parse(draft)).toEqual({
            kind: 'invalid',
            value: null,
        });
    });

    it('converts currency, accounting, and percentage input to model units exactly once', () => {
        const currency = new UiNumberFieldNumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            currencySign: 'accounting',
        });
        expect(currency.parse('($1,234.50)')).toEqual({ kind: 'valid', value: -1234.5 });
        expect(currency.parse('1234.50')).toEqual({ kind: 'valid', value: 1234.5 });
        const percent = new UiNumberFieldNumberFormat('de-DE', { style: 'percent' });
        expect(percent.parse('12,5 %')).toEqual({ kind: 'valid', value: 0.125 });
        expect(percent.parse('12,5')).toEqual({ kind: 'valid', value: 0.125 });
        expect(percent.formatEditable(0.125)).toBe('12,5');
    });

    it('scales percentages starting with a decimal point and completes only trailing decimals on commit', () => {
        const percent = new UiNumberFieldNumberFormat('en-US', { style: 'percent' });
        expect(percent.parse('.5')).toEqual({ kind: 'valid', value: 0.005 });
        expect(percent.parse('-.5e2')).toEqual({ kind: 'valid', value: -0.5 });
        const decimal = new UiNumberFieldNumberFormat('de-DE');
        expect(decimal.parse('12,', true)).toEqual({ kind: 'valid', value: 12 });
        expect(decimal.parse('-', true)).toEqual({ kind: 'incomplete', value: null });
    });

    it('accepts numeric unit text for every locale plural category and rejects units without numbers', () => {
        const format = new UiNumberFieldNumberFormat('ru-RU', {
            style: 'unit',
            unit: 'meter',
            unitDisplay: 'long',
        });
        for (const value of [0, 1, 2, 3, 5, 11, 21, 100]) {
            expect(format.parse(format.format(value)), String(value)).toEqual({
                kind: 'valid',
                value,
            });
        }
        expect(
            new UiNumberFieldNumberFormat('ar-EG', {
                style: 'unit',
                unit: 'meter',
                unitDisplay: 'long',
            }).parse('متر').kind,
        ).not.toBe('valid');
    });

    it('accepts plural currency names and their grammatical affixes', () => {
        for (const [locale, value] of [
            ['sl-SI', 3],
            ['br-FR', 1000000],
        ] as const) {
            const format = new UiNumberFieldNumberFormat(locale, {
                style: 'currency',
                currency: 'USD',
                currencyDisplay: 'name',
                maximumFractionDigits: 0,
            });
            expect(format.parse(format.format(value)), locale).toEqual({ kind: 'valid', value });
        }
    });

    it('preserves full precision on focus for finite values, including very small and large percentages', () => {
        const decimal = new UiNumberFieldNumberFormat('de-DE', { maximumFractionDigits: 2 });
        expect(decimal.parse(decimal.formatEditable(1.23456789012345))).toEqual({
            kind: 'valid',
            value: 1.23456789012345,
        });
        expect(decimal.parse(decimal.formatEditable(1e-100))).toEqual({
            kind: 'valid',
            value: 1e-100,
        });
        const percent = new UiNumberFieldNumberFormat('en-US', { style: 'percent' });
        expect(percent.parse(percent.formatEditable(Number.MAX_VALUE))).toEqual({
            kind: 'valid',
            value: Number.MAX_VALUE,
        });
    });
});

/**
 * Calculate steps on a decimal grid to avoid accumulating binary floating-point errors.
 */
describe('NumberField stepping', () => {
    it('uses the nearest step in the requested direction and clamps to finite bounds', () => {
        expect(stepNumberFieldValue(0.2, 1, 0.1)).toBe(0.3);
        expect(stepNumberFieldValue(1.2, 1, 1)).toBe(2);
        expect(stepNumberFieldValue(1.2, -1, 1)).toBe(1);
        expect(stepNumberFieldValue(-1.2, 1, 1)).toBe(-1);
        expect(stepNumberFieldValue(-1.2, -1, 1)).toBe(-2);
        expect(stepNumberFieldValue(0.25, 1, 0.2, 0.05)).toBe(0.45);
        expect(stepNumberFieldValue(9, 1, 2, 0, 10)).toBe(10);
        expect(stepNumberFieldValue(null, 1, 1, 5, 10)).toBe(5);
    });

    it('supports page steps without producing infinity or reversing direction at numeric limits', () => {
        expect(stepNumberFieldValue(10, 1, 0.5, undefined, undefined, 10)).toBe(15);
        expect(stepNumberFieldValue(Number.MAX_VALUE, 1, 1e308)).toBe(Number.MAX_VALUE);
        expect(stepNumberFieldValue(-Number.MAX_VALUE, -1, 1e308)).toBe(-Number.MAX_VALUE);
    });
});

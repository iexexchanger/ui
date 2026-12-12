import {clampNumber, normalizePositiveInteger} from './number';

describe('number utilities', () => {
    it('clamps values to the supplied range', () => {
        expect(clampNumber(-1, 0, 10)).toBe(0);
        expect(clampNumber(4, 0, 10)).toBe(4);
        expect(clampNumber(11, 0, 10)).toBe(10);
    });

    it('normalizes positive integers with a fallback', () => {
        expect(normalizePositiveInteger(3.9, 1)).toBe(3);
        expect(normalizePositiveInteger(0, 2)).toBe(2);
        expect(normalizePositiveInteger(Number.NaN, 2)).toBe(2);
    });
});

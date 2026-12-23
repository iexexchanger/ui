// @ts-check
import { describe, expect, it } from 'vitest';
import { percentileSummary, workerCrossover } from './verify-runtime-budgets.mjs';

describe('Runtime budget reports', () => {
    it('reports median and nearest-rank p95 without mixing cold starts into warm samples', () => {
        const warm = [20, ...Array.from({ length: 19 }, (_, index) => index + 1)];
        expect(percentileSummary(warm)).toEqual({ count: 20, median: 10.5, p95: 19 });
        expect(warm[0]).toBe(20);
        expect(() => percentileSummary([])).toThrow();
        expect(() => percentileSummary([Number.NaN])).toThrow();
    });

    it('rejects incomplete timings and unordered runs before recommending a crossover', () => {
        const sample = { size: 1000, localMs: 1, workerMs: 0.8, workerMainMs: 0.4 };
        expect(() => workerCrossover([{ ...sample, workerMs: Number.NaN }])).toThrow(RangeError);
        expect(() => workerCrossover([{ ...sample, workerMainMs: -1 }])).toThrow(RangeError);
        expect(() => workerCrossover([sample, { ...sample, size: 100 }])).toThrow(RangeError);
        expect(() => workerCrossover([sample, sample])).toThrow(RangeError);
    });

    it('requires sustained transfer-inclusive and main-thread wins before recommending a worker', () => {
        const fast = { size: 1000, localMs: 1, workerMs: 0.8, workerMainMs: 0.4 };
        const slow = { size: 10_000, localMs: 8, workerMs: 12, workerMainMs: 2 };
        const larger = { size: 100_000, localMs: 90, workerMs: 60, workerMainMs: 12 };
        expect(workerCrossover([fast, slow])).toBeNull();
        expect(workerCrossover([fast, slow, larger])).toBe(100_000);
        expect(workerCrossover([{ ...fast, workerMainMs: 1.2 }])).toBeNull();
        expect(workerCrossover([fast, larger])).toBe(1000);
    });
});

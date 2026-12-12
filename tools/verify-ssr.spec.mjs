import { describe, expect, it } from 'vitest';
import { validateBrowserArguments, validateBrowserReport } from './verify-ssr.mjs';

/** @returns {import('./verify-ssr.mjs').BrowserReport} */
function successfulReport() {
    return {
        stats: { expected: 1, unexpected: 0, flaky: 0, skipped: 0 },
        errors: [],
        suites: [
            {
                specs: [],
                suites: [
                    {
                        specs: [
                            {
                                tests: [
                                    {
                                        projectName: 'chromium',
                                        expectedStatus: 'passed',
                                        status: 'expected',
                                        results: [{ status: 'passed', errors: [] }],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            },
        ],
    };
}

describe('SSR verification of completed browser tests', () => {
    it('preserves the fixture and reporter when filtering browser projects', () => {
        expect(() =>
            validateBrowserArguments(['--project=chromium', '--grep', 'hydration']),
        ).not.toThrow();
        for (const args of [
            ['--config', 'other.ts'],
            ['--config=other.ts'],
            ['-c', 'other.ts'],
            ['-cother.ts'],
            ['--reporter=list'],
        ]) {
            expect(() => validateBrowserArguments(args)).toThrow('fixed fixture configuration');
        }
    });
    it('accepts a real result and records the projects covered', () => {
        expect(validateBrowserReport(successfulReport())).toEqual({
            status: 'passed',
            tests: 1,
            projects: ['chromium'],
        });
    });

    it('rejects --list and empty selections even with exit code zero', () => {
        const report = successfulReport();
        report.stats.expected = 0;
        report.suites = [];
        expect(() => validateBrowserReport(report)).toThrow('ran no tests');
    });

    it.each(
        /** @type {('unexpected' | 'flaky' | 'skipped')[]} */ (['unexpected', 'flaky', 'skipped']),
    )('rejects %s as evidence of successful hydration', (kind) => {
        const report = successfulReport();
        report.stats[kind] = 1;
        expect(() => validateBrowserReport(report)).toThrow(kind);
    });

    it('checks actual results in addition to the expected count', () => {
        const report = successfulReport();
        report.suites = [];
        expect(() => validateBrowserReport(report)).toThrow('The result count');
    });

    it('rejects expected failures and tests that never ran', () => {
        for (const result of ['failed', 'not-run']) {
            const report = successfulReport();
            const test = report.suites[0].suites?.[0].specs[0].tests[0];
            if (!test) throw new Error('The test fixture is missing.');
            if (result === 'failed') {
                test.expectedStatus = 'failed';
                test.results[0].status = 'failed';
            } else {
                test.results = [];
            }
            expect(() => validateBrowserReport(report)).toThrow();
        }
    });

    it('rejects runner errors outside individual test results', () => {
        const report = successfulReport();
        report.errors.push({ message: 'Server stopped' });
        expect(() => validateBrowserReport(report)).toThrow('runner');
    });
});

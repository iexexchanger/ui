// @ts-check
import { readFileSync, writeFileSync } from 'node:fs';

/**
 * Summarize the most recent functional and showcase runs. Refuse to claim coverage
 * when an unrelated suite has replaced one of the two Playwright reports.
 * @param {string} path Playwright JSON report.
 * @param {RegExp} files Included spec paths.
 */
function collect(path, files) {
    /** @type {import('@playwright/test/reporter').JSONReport} */
    const report = JSON.parse(readFileSync(path, 'utf8'));
    /** @type {{file:string, title:string, browser:string, status:string}[]} */
    const cases = [];
    /**
     * Preserve grouped tests and project identities across nested describe blocks.
     * @param {import('@playwright/test/reporter').JSONReportSuite} suite Current branch.
     */
    function visit(suite) {
        for (const spec of suite.specs) {
            if (!files.test(spec.file)) continue;
            for (const run of spec.tests)
                cases.push({
                    file: spec.file,
                    title: spec.title,
                    browser: run.projectName,
                    status: run.status,
                });
        }
        suite.suites?.forEach(visit);
    }
    report.suites.forEach(visit);
    if (!cases.length)
        throw new Error('No adaptive results in ' + path + '. Run pnpm run adaptive:check.');
    return { started: report.stats.startTime, cases };
}

const fixture = collect(
    'dist/verification/e2e-summary.json',
    /(adaptive-controls|mobile-workspace|controls-touch|drawer-touch)\.spec/,
);
const gallery = collect('dist/verification/showcase-summary.json', /(devices|mobile-layout)\.spec/);
const path = 'dist/verification/adaptive.json';
const results = [...fixture.cases, ...gallery.cases];
const totals = Object.fromEntries(
    ['expected', 'unexpected', 'flaky', 'skipped'].map((status) => [
        status,
        results.filter((row) => row.status === status).length,
    ]),
);
writeFileSync(path, JSON.stringify({ totals, fixture, gallery }, null, 2) + '\n');
console.log(path, totals);
if (totals['unexpected']) process.exitCode = 1;

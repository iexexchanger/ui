// @ts-check
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const entry = join(root, 'dist/apps/verification/server/server.mjs');
const outputDirectory = join(root, 'dist/verification');

/** @typedef {{ status: string, expectedStatus: string, projectName: string, results: { status?: string, error?: unknown, errors?: unknown[] }[] }} BrowserTest */
/** @typedef {{ specs: { tests: BrowserTest[] }[], suites?: BrowserSuite[] }} BrowserSuite */
/** @typedef {{ stats: { expected: number, unexpected: number, flaky: number, skipped: number }, errors: unknown[], suites: BrowserSuite[] }} BrowserReport */

/**
 * Require a fresh JSON report with actual passing browser tests. Listing tests or selecting none
 * can return zero. Skips, flaky results, and expected failures cannot establish hydration.
 * @param {BrowserReport} report Report from the current run.
 */
export function validateBrowserReport(report) {
    assert.ok(report.stats?.expected > 0, 'The browser hydration suite ran no tests.');
    for (const kind of ['unexpected', 'flaky', 'skipped']) {
        assert.equal(
            report.stats[/** @type {'unexpected' | 'flaky' | 'skipped'} */ (kind)],
            0,
            `The browser hydration suite reported ${kind}.`,
        );
    }
    assert.ok(
        Array.isArray(report.errors) && report.errors.length === 0,
        'The browser test runner reported errors.',
    );
    /** @type {BrowserTest[]} */
    const tests = [];
    /** @param {BrowserSuite[]} suites */
    function visit(suites) {
        assert.ok(Array.isArray(suites), 'The JSON report contains no browser test suites.');
        for (const suite of suites) {
            for (const spec of suite.specs ?? []) tests.push(...spec.tests);
            visit(suite.suites ?? []);
        }
    }
    visit(report.suites);
    assert.equal(
        tests.length,
        report.stats.expected,
        'The result count does not match the number of tests run.',
    );
    for (const test of tests) {
        assert.equal(test.expectedStatus, 'passed', 'An expected failure cannot verify hydration.');
        assert.equal(test.status, 'expected', 'The browser test did not pass as expected.');
        assert.ok(test.results.length > 0, 'The browser test never ran.');
        for (const result of test.results) {
            assert.equal(result.status, 'passed', 'The browser test failed.');
            assert.ok(!result.error && !result.errors?.length, 'The browser test reported errors.');
        }
    }
    return {
        status: 'passed',
        tests: tests.length,
        projects: [...new Set(tests.map((test) => test.projectName))].sort(),
    };
}

/**
 * Allow --project and --grep filters and reflect them in coverage. Keep the configuration and
 * reporters fixed so another suite cannot satisfy this check.
 * @param {string[]} args User-supplied Playwright arguments.
 */
export function validateBrowserArguments(args) {
    assert.ok(
        !args.some((arg) => /^(?:--config(?:=|$)|-c|--reporter(?:=|$))/.test(arg)),
        'SSR verification uses a fixed fixture configuration and JSON reporter.',
    );
}

/**
 * Extract public IDs directly from Angular's server-rendered HTML. Exclude Angular hydration
 * annotations and internal scripts, whose contents may vary.
 * @param {string} html HTML returned by AngularNodeAppEngine.
 */
function contractIds(html) {
    return Array.from(html.matchAll(/\sid="([^"]+)"/g), (match) => match[1]).sort();
}

/**
 * A closed panel can be absent from SSR while its trigger already references the ID in
 * aria-controls. Checking only id attributes would miss a module-level counter.
 * @param {string} html Server-rendered HTML.
 */
function contractReferences(html) {
    return Array.from(
        html.matchAll(/\saria-(controls|labelledby|describedby)="([^"]+)"/g),
        (match) => `${match[1]}:${match[2]}`,
    ).sort();
}

/**
 * Angular SSR installs process-level error handlers. Catch verifier failures explicitly so a
 * failed assertion or browser test gives CI a nonzero exit code as well as a server log entry.
 */
async function verify() {
    const browserReport = join(outputDirectory, 'ssr-browser-results.json');
    // Remove old reports so a failed run or --list cannot reuse earlier passing results.
    rmSync(browserReport, { force: true });
    rmSync(join(outputDirectory, 'ssr-contract.json'), { force: true });
    if (!existsSync(entry)) {
        throw new Error('Missing production SSR build. Run pnpm run verification:build first.');
    }
    const serverOnly = process.argv.includes('--server-only');
    if (!serverOnly) validateBrowserArguments(process.argv.slice(2));
    const { renderFixture, createVerificationServer } = await import(pathToFileURL(entry).href);
    const first = await renderFixture();
    const second = await renderFixture();
    const firstIds = contractIds(first);
    const secondIds = contractIds(second);
    const firstReferences = contractReferences(first);
    const secondReferences = contractReferences(second);
    assert.ok(
        first.includes('SSR lifecycle fixture'),
        'Server-rendered HTML must include the verification component.',
    );
    assert.match(first, /\sngh="/, 'Angular must serialize hydration metadata.');
    assert.match(
        first,
        /data-hydrated="pending"/,
        'Browser lifecycle hooks must not run on the server.',
    );
    assert.ok(firstIds.length > 10, 'The fixture must generate fallback UI IDs.');
    assert.equal(
        firstIds.filter((id) => id.startsWith('ui-toggle-')).length,
        2,
        'SSR must exercise fallback IDs for both native button and wrapper Toggle layouts.',
    );
    assert.equal(
        new Set(firstIds).size,
        firstIds.length,
        'IDs must be unique within each render.',
    );
    assert.deepEqual(
        secondIds,
        firstIds,
        'A previous request in the same process must not shift UI IDs.',
    );
    assert.deepEqual(
        secondReferences,
        firstReferences,
        'ARIA references to closed panels must remain stable across SSR requests.',
    );
    assert.equal(
        firstReferences.filter((reference) =>
            reference.startsWith('controls:ui-cascade-select-panel-'),
        ).length,
        1,
        'SSR must include aria-controls for a closed CascadeSelect.',
    );
    assert.ok(
        !first.includes('cdk-overlay-container'),
        'An open Dialog must not create a browser portal during SSR.',
    );
    mkdirSync(outputDirectory, { recursive: true });
    writeFileSync(join(outputDirectory, 'ssr-first.html'), first);
    writeFileSync(join(outputDirectory, 'ssr-second.html'), second);
    /** @type {{ status: string, tests: number, projects: string[] }} */
    let browser = { status: serverOnly ? 'not-run' : 'pending', tests: 0, projects: [] };
    function writeContract() {
        writeFileSync(
            join(outputDirectory, 'ssr-contract.json'),
            `${JSON.stringify({ renders: 2, sameProcess: true, stableIds: firstIds, stableReferences: firstReferences, openDialogServerSafe: true, browser }, null, 2)}\n`,
        );
    }
    writeContract();
    console.log(
        `SSR verified two consecutive renders with ${firstIds.length} stable IDs and preserved hydration metadata.`,
    );

    if (!serverOnly) {
        const server = createVerificationServer();
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const address = server.address();
        assert.ok(address && typeof address !== 'string');
        const url = `http://127.0.0.1:${address.port}`;
        try {
            // Run the browser suite against the same process that served both SSR requests. A
            // client-only page cannot stand in for the server output.
            const command = join(root, 'node_modules/@playwright/test/cli.js');
            const child = spawn(
                process.execPath,
                [
                    command,
                    'test',
                    '--config',
                    'tests/ssr/playwright.config.ts',
                    ...process.argv.slice(2),
                ],
                {
                    cwd: root,
                    stdio: 'inherit',
                    env: { ...process.env, SSR_VERIFICATION_URL: url },
                },
            );
            const [code] = await once(child, 'exit');
            assert.equal(code, 0, 'Browser hydration and portal checks failed.');
            browser = validateBrowserReport(JSON.parse(readFileSync(browserReport, 'utf8')));
            writeContract();
        } catch (error) {
            browser = { status: 'failed', tests: 0, projects: [] };
            writeContract();
            throw error;
        } finally {
            await new Promise((resolve, reject) => {
                server.close((/** @type {Error | undefined} */ error) =>
                    error ? reject(error) : resolve(undefined),
                );
                server.closeAllConnections();
            });
        }
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    await verify().catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
}

// @ts-check
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { assertShowcaseIndex, serveBuild } from './verify-showcase-budgets.mjs';

/**
 * @typedef {import('@playwright/test').Page} Page
 * @typedef {import('@playwright/test').Browser} Browser
 * @typedef {{open: number, move: number, search: number}} Interaction
 * @typedef {import('./performance/workloads.ts').Profile} Profile
 */

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const viewport = { width: 1280, height: 840 };
const cpuRate = 1;

/**
 * Keep the sample array in chronological order for follow-up investigations.
 * @param {readonly number[]} values Times in milliseconds for one interaction and temperature.
 * @returns Median and nearest-rank 95th percentile.
 */
export function percentileSummary(values) {
    if (!values.length || values.some((value) => !Number.isFinite(value) || value < 0)) {
        throw new RangeError('Expected a nonempty series of finite, nonnegative samples.');
    }
    const sorted = [...values].sort((a, b) => a - b);
    const count = sorted.length;
    const median = (sorted[Math.floor((count - 1) / 2)] + sorted[Math.floor(count / 2)]) / 2;
    return { count, median, p95: sorted[Math.ceil(count * 0.95) - 1] };
}

/**
 * Recommend a threshold only if every tested size at or above it wins on both measures.
 * @param {readonly {size: number, localMs: number, workerMs: number, workerMainMs: number}[]} rows
 *   Per-size medians in ascending order of row count.
 * @returns First reliable crossover in this run or null to retain synchronous search.
 * @throws {RangeError} When row counts or timings cannot support a recommendation.
 */
export function workerCrossover(rows) {
    let threshold = null;
    let previous = 0;
    for (const row of rows) {
        if (!Number.isSafeInteger(row.size) || row.size <= previous) {
            throw new RangeError('Expected strictly increasing positive row counts.');
        }
        previous = row.size;
        const timings = [row.localMs, row.workerMs, row.workerMainMs];
        if (timings.some((time) => !Number.isFinite(time) || time < 0)) {
            throw new RangeError('Expected finite, nonnegative search timings.');
        }
        if (row.workerMainMs >= row.localMs || row.workerMs >= row.localMs) {
            threshold = null;
        } else {
            threshold ??= row.size;
        }
    }
    return threshold;
}

/**
 * Track only timers scheduled by the application in this document. The set retains handles, never
 * callback references. Cleared intervals and one-shot callbacks leave the same set.
 */
function installTimerProbe() {
    /** @type {Window} */
    const target = window;
    const pending = new Set();
    const schedule = target.setTimeout.bind(window);
    /**
     * Release the handle before dispatching a callback that may schedule another timer.
     */
    target.setTimeout = (callback, delay, ...args) => {
        if (typeof callback !== 'function') throw new Error('Unsupported string timer.');
        const handle = schedule(() => {
            pending.delete(handle);
            callback.apply(window, args);
        }, delay);
        pending.add(handle);
        return handle;
    };
    const repeat = target.setInterval.bind(window);
    /**
     * Keep repeating callbacks visible until the application cancels them.
     */
    target.setInterval = (callback, delay, ...args) => {
        const handle = repeat(callback, delay, ...args);
        pending.add(handle);
        return handle;
    };
    const clear = target.clearTimeout.bind(window);
    /**
     * Browser intervals and timeouts share the same handle space and cancellation semantics.
     */
    target.clearInterval = target.clearTimeout = (handle) => {
        pending.delete(handle);
        clear(handle);
    };
    Reflect.set(window, 'iexPendingTimers', pending);
}

/**
 * Start the clock at event dispatch, avoiding the automation transport round trip. Resolve at the
 * first animation frame with a focused palette, moved highlight or exact result ready for paint.
 * @param {Page} page Catalog tab with the keyboard focus.
 * @param {keyof Interaction} action A single palette operation.
 * @returns Duration in milliseconds from the trusted event to the visible DOM state.
 */
async function measureInteraction(page, action) {
    await page.evaluate((action) => {
        const selector = 'iex-catalog-search input[role="combobox"]';
        const previous = document.querySelector(selector)?.getAttribute('aria-activedescendant');
        performance.clearMeasures('iex-ready');
        /**
         * Filter out modifier presses and disarm the probe before asynchronous rendering begins.
         * @param {Event} event The key or input sent by Playwright.
         */
        function onAction(event) {
            if (event instanceof KeyboardEvent && event.key === 'Control') return;
            document.removeEventListener(event.type, onAction, true);
            const start = performance.now();
            /**
             * Poll from animation frames until the selected option exists and has a layout box.
             */
            function check() {
                const input = document.querySelector(selector);
                const active = input?.getAttribute('aria-activedescendant');
                const option = active && document.getElementById(active);
                const ready =
                    input &&
                    document.activeElement === input &&
                    option &&
                    option.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
                    (action !== 'move' || active !== previous) &&
                    (action !== 'search' || option.textContent?.trim() === 'Combobox');
                if (ready) performance.measure('iex-ready', { start });
                else requestAnimationFrame(check);
            }
            requestAnimationFrame(check);
        }
        document.addEventListener(action === 'search' ? 'input' : 'keydown', onAction, true);
    }, action);
    if (action === 'search') await page.keyboard.insertText('combobox');
    else await page.keyboard.press(action === 'open' ? 'Control+k' : 'ArrowDown');
    const mark = await page.waitForFunction(
        () => performance.getEntriesByName('iex-ready')[0]?.duration ?? false,
    );
    try {
        return Number(await mark.jsonValue());
    } finally {
        await mark.dispose();
    }
}

/**
 * Perform either a round trip through the component page or an abandoned search. Occasionally
 * reopen during exit motion to exercise cancellation and focus restoration before toggling themes.
 * @param {Page} page Current catalog tab.
 * @param {number} cycle One-based index in the session. Zero skips routing on a cold start.
 * @returns {Promise<Interaction>} Independent latency samples for the three input events.
 */
async function exercisePalette(page, cycle) {
    const open = await measureInteraction(page, 'open');
    const move = await measureInteraction(page, 'move');
    const search = await measureInteraction(page, 'search');
    const input = page.getByRole('combobox', { name: 'Search documentation' });
    if (cycle % 2 === 1) {
        await page.getByRole('option', { name: 'Combobox', exact: true }).click();
        await page.waitForURL('**/components/combobox');
        await page.locator('header nav a[href="/components"]').click();
        await page.locator('main .catalog-link').first().waitFor();
    } else {
        await page.keyboard.insertText(' abandoned');
        await page.keyboard.press('Escape');
        if (cycle && cycle % 4 === 0) {
            await page.keyboard.press('Control+k');
            await input.and(page.locator(':focus')).waitFor();
            await page.keyboard.press('Escape');
        }
    }
    await input.waitFor({ state: 'detached' });
    if (cycle) {
        const theme = page.getByRole('button', { name: 'Toggle theme' });
        const next = (await theme.getAttribute('aria-pressed')) === 'true' ? 'false' : 'true';
        await theme.click();
        await theme.and(page.locator('[aria-pressed="' + next + '"]')).waitFor();
    }
    return { open, move, search };
}

/**
 * Aggregate within a temperature group, never over the cold and warm groups together.
 * @param {Interaction[]} samples Timings from independent palette interactions.
 */
function summarize(samples) {
    return {
        open: percentileSummary(samples.map((row) => row.open)),
        move: percentileSummary(samples.map((row) => row.move)),
        search: percentileSummary(samples.map((row) => row.search)),
    };
}

/**
 * Open a fresh browser context per cold start. Keep the last one alive through 100 cycles, checking
 * both outstanding resources and post-GC heap usage at regular intervals in the same document.
 * @param {Browser} browser Chromium bundled with the pinned Playwright release.
 * @param {string} root Canonical showcase production build directory.
 */
async function measureSession(browser, root) {
    const cold = [];
    const warm = [];
    const retainedBytes = [];
    for (let run = 1; run <= 5; run++) {
        const page = await browser.newPage({ viewport, serviceWorkers: 'block' });
        /** @type {string[]} */
        const errors = [];
        try {
            page.setDefaultTimeout(8000);
            const session = await page.context().newCDPSession(page);
            await session.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
            await page.addInitScript(installTimerProbe);
            await serveBuild(page, root, 'components', errors);
            await page.goto('http://localhost/components');
            await page.locator('main .catalog-link').first().waitFor();
            await page.evaluate(() => document.fonts.ready.then(() => undefined));
            cold.push(await exercisePalette(page, 0));
            if (run === 5) {
                for (let cycle = 1; cycle <= 100; cycle++) {
                    warm.push(await exercisePalette(page, cycle));
                    if (cycle % 20 !== 0) continue;
                    await page.waitForFunction(
                        () => Reflect.get(window, 'iexPendingTimers').size === 0,
                    );
                    const leaked = await page.evaluate(() => ({
                        panels: document.querySelectorAll(
                            '.cdk-overlay-container > *, [role="dialog"], iex-catalog-search',
                        ).length,
                        locks: [document.body, document.documentElement].filter(
                            (element) =>
                                element.classList.contains('cdk-global-scrollblock') ||
                                element.style.overflow === 'hidden' ||
                                element.style.position === 'fixed',
                        ).length,
                    }));
                    if (leaked.panels || leaked.locks) {
                        throw new Error(
                            'Orphaned resources at cycle ' + cycle + ': ' + JSON.stringify(leaked),
                        );
                    }
                    await session.send('HeapProfiler.collectGarbage');
                    const heap = await session.send('Runtime.getHeapUsage');
                    retainedBytes.push({ cycle, bytes: heap.usedSize });
                }
            }
            if (errors.length) throw new Error(errors.join('\n'));
        } finally {
            await page.close();
        }
    }
    return { cold: summarize(cold), warm: summarize(warm), retainedBytes };
}

/**
 * Build just the synthetic workloads and worker entry into an isolated directory. No benchmark
 * code, data or forced collection hooks ship in the Angular application.
 * @param {Browser} browser Browser shared with the showcase run.
 * @returns {Promise<Profile>} Profiles produced by the actual utility implementations.
 */
async function measureUtilities(browser) {
    const { build } = await import('vite');
    const outDir = mkdtempSync(join(tmpdir(), 'iex-workloads-'));
    const page = await browser.newPage({ viewport, serviceWorkers: 'block' });
    /** @type {string[]} */
    const errors = [];
    try {
        await build({
            configFile: false,
            publicDir: false,
            root: join(project, 'tools/performance'),
            logLevel: 'error',
            build: { outDir, target: 'es2022' },
        });
        await serveBuild(page, realpathSync(outDir), '', errors);
        await page.goto('http://localhost/');
        await page.waitForFunction(() => document.body.textContent?.trim(), undefined, {
            timeout: 60000,
        });
        if (errors.length) throw new Error(errors.join('\n'));
        return JSON.parse(await page.locator('body').innerText());
    } finally {
        await page.close();
        rmSync(outDir, { recursive: true, force: true });
    }
}

/**
 * Write observations separately from structural assertions. Timing variation between runners is
 * expected, so advisory thresholds remain visible without changing the exit status.
 * @param {string[]} args Optional --browser-dir and --report paths.
 */
async function run(args) {
    const { values } = parseArgs({
        args,
        options: { 'browser-dir': { type: 'string' }, report: { type: 'string' } },
    });
    const root = realpathSync(values['browser-dir'] ?? join(project, 'dist/apps/app/browser'));
    const output = resolve(
        values.report ?? join(project, 'dist/verification/runtime-budgets.json'),
    );
    assertShowcaseIndex(readFileSync(join(root, 'index.html'), 'utf8'));
    const { chromium } = await import('@playwright/test');
    const browser = await chromium.launch({
        args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'],
    });
    try {
        const workloads = await measureUtilities(browser);
        const session = await measureSession(browser, root);
        const crossover = workerCrossover(workloads.search);
        const warnings = [];
        for (const [name, row] of Object.entries(session.warm)) {
            const limit = name === 'open' ? 150 : 100;
            if (row.p95 > limit) warnings.push(name + ' p95 exceeded ' + limit + ' ms.');
        }
        const retained = session.retainedBytes.map((row) => row.bytes);
        if (retained[retained.length - 1] > retained[1] * 1.1)
            warnings.push('Retained heap grew over 10% after cycle 40.');
        const report = {
            chromium: browser.version(),
            viewport,
            cpuRate,
            session,
            workloads,
            crossover,
            warnings,
        };
        mkdirSync(dirname(output), { recursive: true });
        writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
        console.log('Runtime measurements', output, warnings);
    } finally {
        await browser.close();
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    await run(process.argv.slice(2));
}

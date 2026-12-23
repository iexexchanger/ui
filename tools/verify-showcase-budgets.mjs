// @ts-check
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';

/**
 * @typedef {{requests: number, gzip: number, jsGzip: number, cssGzip: number}} Transfer
 * @typedef {{links: number, filteredLinks: number, options: number, filteredOptions: number,
 *     nodes: number, filteredNodes: number, jsGzip: number}} Search
 * @typedef {{nodes: number, overflow: number, duplicateIds: string[], cards: number,
 *     placeholders: number}} DocumentState
 * @typedef {{route: string, width: number, height: number, errors: string[],
 *     fontBytes?: number, entryPoints?: string[], bundledSources?: string[], search?: Search, gallery?: DocumentState & Transfer} & Transfer & DocumentState} Measurement
 * @typedef {{entryPoint?: string, inputs: Record<string, {bytesInOutput: number}>}} BuildChunk
 * @typedef {import('@playwright/test').Page} Page
 * @typedef {import('@playwright/test').Browser} Browser
 */

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'http://localhost';
const viewports = [{ width: 1280, height: 840 }, { width: 390, height: 844 }];
const homeRoute = '';
const catalogRoute = 'components';
const galleries = new Set(['forms', 'data-display']);
const previews = new Map([
    ['create', 'iex-create-samples iex-workspace-samples'],
    ['typeset', 'iex-typeset-document'],
    ['components/data-table', 'iex-data-table-preview table'],
    ['components/button', 'iex-button-preview button'],
]);
const limits = new Map([
    ['create', { heading: 'New project', desktopJs: 410_000, mobileJs: 410_000, nodes: 1400 }],
    ['typeset', { heading: 'Typeset', desktopJs: 320_000, mobileJs: 320_000, nodes: 1000 }],
    [
        'components/data-table',
        { heading: 'Data Table', desktopJs: 365_000, mobileJs: 365_000, nodes: 2600 },
    ],
    [
        'components/button',
        { heading: 'Button', desktopJs: 290_000, mobileJs: 290_000, nodes: 1500 },
    ],
    [
        homeRoute,
        {
            heading: 'Angular components. Yours to shape.',
            desktopJs: 340_000,
            mobileJs: 340_000,
            nodes: 600,
        },
    ],
    ['forms', { heading: 'Forms', desktopJs: 350_000, mobileJs: 250_000, nodes: 1500 }],
    [catalogRoute, { heading: 'Components', desktopJs: 245_000, mobileJs: 245_000, nodes: 900 }],
    ['data-display', { heading: 'Data Display', desktopJs: 280_000, mobileJs: 280_000, nodes: 900 }],
]);
const cssLimit = 40_000;
const searchJsLimit = 20_000;

/**
 * Distinguishes the built gallery with hashed assets from the verification app and development
 * server.
 * @param {string} html Generated index.html contents.
 */
export function assertShowcaseIndex(html) {
    if (!/<iex-root[\s>]/.test(html)
        || !/<script\b[^>]*\bsrc=["']main-[\w-]+\.js["']/.test(html)
        || !/<link\b[^>]*\bhref=["']styles-[\w-]+\.css["']/.test(html)) {
        throw new Error('Expected a production showcase build. Run pnpm run examples:build.');
    }
}

/**
 * Checks whether visible examples are ready before scrolling starts.
 * @returns {boolean} Whether all visible or already requested cards have loaded.
 */
export function showcaseCardsReady() {
    /**
     * Compares a card with the viewport in the same coordinates as IntersectionObserver.
     * @param {Element} element Card or its placeholder.
     * @returns {boolean} Whether the rectangle overlaps the viewport by a positive area.
     */
    function visible(element) {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0
            && rect.bottom > 0 && rect.top < innerHeight
            && rect.right > 0 && rect.left < innerWidth;
    }
    const loaded = document.querySelectorAll('main iex-example-card .example-card');
    if (![...loaded].some(visible)) return false;
    // A card can move its neighbor off screen after loading starts. Include the neighbor's request
    // and final DOM in that case.
    if (document.querySelector('main iex-example-outlet [data-example-pending]')) return false;
    return ![...document.querySelectorAll('main [data-example-pending]')].some(visible);
}

/**
 * Totals the individually compressed resources requested by one browser context.
 * @param {Iterable<string>} files Files actually requested.
 * @param {(file: string) => Buffer} read Reads original bytes from the production build.
 * @returns {Transfer} File count and sizes in bytes after level-nine gzip compression.
 */
export function summarizeResources(files, read = readFileSync) {
    const unique = new Set(files);
    const totals = { requests: unique.size, gzip: 0, jsGzip: 0, cssGzip: 0 };
    for (const file of unique) {
        const size = gzipSync(read(file), { level: 9 }).length;
        totals.gzip += size;
        if (/\.m?js$/.test(file)) totals.jsGzip += size;
        if (file.endsWith('.css')) totals.cssGzip += size;
    }
    return totals;
}

/**
 * Checks the initial page and the additional cost of activating search.
 * @param {Measurement} row Metrics for a cold navigation.
 * @returns {string[]} Budget violations labeled by route and viewport width.
 */
export function showcaseBudgetIssues(row) {
    const limit = limits.get(row.route);
    if (!limit || !viewports.some(({ width, height }) => row.width === width && row.height === height)) {
        throw new Error('Unknown route or viewport size: ' + row.route + ' ' + row.width + '×' + row.height);
    }
    const jsLimit = row.width === 390 ? limit.mobileJs : limit.desktopJs;
    const issues = [...row.errors];
    for (const { label, value, max } of [
        { label: 'JS gzip', value: row.jsGzip, max: jsLimit },
        { label: 'CSS gzip', value: row.cssGzip, max: cssLimit },
        { label: 'DOM', value: row.nodes, max: limit.nodes },
    ]) {
        if (!Number.isSafeInteger(value) || value < 1 || value > max) {
            issues.push(label + ' ' + value + ' is outside the range 1…' + max);
        }
    }
    if (row.overflow > 0) issues.push('Document overflow: ' + row.overflow + ' px');
    if (row.duplicateIds.length) issues.push('Duplicate IDs: ' + row.duplicateIds.join(', '));
    if (row.route === catalogRoute) {
        issues.push(...catalogSearchIssues(row.search));
    } else if (previews.has(row.route)) {
        const bytes = row.fontBytes ?? -1;
        if (!Number.isSafeInteger(bytes) || bytes < 0 || bytes > 65_000) {
            issues.push('Font bytes ' + bytes + ' is outside the range 0…65000');
        }
        const component = row.route.startsWith('components/') ? row.route.slice(11) : null;
        const loaded = new Set([...(row.entryPoints ?? []), ...(row.bundledSources ?? [])]);
        for (const point of loaded) {
            const editor = point.match(/\/(create|typeset)-page\.component\.ts$/)?.[1];
            const sample = point.match(
                /\/(?:examples|previews|pages)\/([a-z0-9-]+)-(?:examples|preview)\.component\.ts$/,
            )?.[1];
            if ((editor && editor !== row.route) || (sample && sample !== component)) {
                issues.push('Unexpected showcase module ' + point);
            }
        }
    } else if (galleries.has(row.route)) {
        if (!row.cards) issues.push('The first card did not appear.');
        if (!row.placeholders) issues.push('All examples loaded before scrolling.');
    }
    return issues.map((issue) => '/' + row.route + ' ' + row.width + ' px — ' + issue);
}

/**
 * Flags missing catalog checks, broken searches, and unexpected downloads.
 * @param {Search | undefined} search Filter and command palette metrics for the page.
 * @returns {string[]} Issues without the shared route and width prefix.
 */
function catalogSearchIssues(search) {
    if (!search) return ['Missing catalog and Ctrl+K checks.'];
    const issues = [];
    if (search.filteredLinks < 1 || search.filteredLinks >= search.links) {
        issues.push('The catalog filter did not narrow the links to matching results.');
    }
    if (search.filteredOptions < 1 || search.filteredOptions >= search.options
        || search.filteredNodes >= search.nodes) {
        issues.push('Ctrl+K did not reduce both the option count and the DOM size.');
    }
    if (search.jsGzip > searchJsLimit) {
        issues.push('Ctrl+K JS gzip ' + search.jsGzip + ' > ' + searchJsLimit);
    }
    return issues;
}

/**
 * Handles requests inside an isolated context. Serve index.html for route documents and fail on
 * missing chunks.
 * @param {Page} page Fresh page without a cache or previous navigation.
 * @param {string} root Canonical production build root.
 * @param {string} route Route without the leading slash.
 * @param {string[]} errors Shared diagnostics, including browser errors.
 * @returns {Promise<Set<string>>} Live set of requested files.
 */
export async function serveBuild(page, root, route, errors) {
    /** @type {Set<string>} */
    const files = new Set();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    await page.context().route('**/*', async (intercept) => {
        const request = intercept.request();
        const url = new URL(request.url());
        try {
            if (url.origin !== origin) throw new Error('External resource: ' + url.origin);
            const documentRequest = request.resourceType() === 'document' && url.pathname === '/' + route;
            const relative = documentRequest ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
            const file = realpathSync(resolve(root, relative));
            if (!file.startsWith(root + sep)) throw new Error('Path is outside the build directory.');
            files.add(file);
            await intercept.fulfill({ path: file });
        } catch (error) {
            errors.push(url.pathname + ' — ' + String(error));
            await intercept.abort();
        }
    });
    return files;
}

/**
 * Count the full DOM, including hidden mobile navigation. Count cards only in the main content so
 * navigation cannot inflate the total.
 * @returns {DocumentState} Element count, duplicate IDs, and overflow in CSS pixels.
 */
function readDocument() {
    const ids = new Set();
    /** @type {Set<string>} */
    const duplicateIds = new Set();
    for (const { id } of document.querySelectorAll('[id]')) {
        if (!id) continue;
        if (ids.has(id)) duplicateIds.add(id);
        ids.add(id);
    }
    return {
        nodes: document.querySelectorAll('*').length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        duplicateIds: [...duplicateIds],
        cards: document.querySelectorAll('main iex-example-card').length,
        placeholders: document.querySelectorAll('main [data-example-pending]').length,
    };
}

/**
 * Search for an exact Combobox match in the catalog and then in the palette. Count options in the
 * DOM so hiding rows with CSS cannot reduce the measured total.
 * @param {Page} page Catalog page after the cold measurement.
 * @param {Set<string>} files Request log for the current context.
 * @returns {Promise<Search>} List sizes before and after filtering and additional JavaScript
 *   loaded.
 */
async function checkSearch(page, files) {
    const initialFiles = new Set(files);
    const filter = page.getByRole('searchbox', { name: 'Filter components' });
    const catalog = page.locator('main .catalog-link');
    const links = await catalog.count();
    await filter.fill('combobox');
    await catalog.first().and(page.locator('[href="/components/combobox"]')).waitFor();
    const filteredLinks = await catalog.count();
    await filter.fill('');
    await page.waitForFunction((count) => document.querySelectorAll('main .catalog-link').length === count, links);

    await filter.press('Control+k');
    const input = page.getByRole('combobox', { name: 'Search documentation' });
    await input.and(page.locator(':focus')).waitFor();
    const match = page.getByRole('option', { name: 'Combobox', exact: true });
    await match.waitFor();
    const entries = page.locator('iex-catalog-search [role="option"]');
    const options = await entries.count();
    const nodes = await page.locator('*').count();
    await input.fill('combobox');
    await entries.first().and(match).waitFor();
    const filteredOptions = await entries.count();
    const filteredNodes = await page.locator('*').count();
    await input.press('Escape');
    await filter.and(page.locator(':focus')).waitFor();
    const extra = [...files].filter((file) => !initialFiles.has(file));
    const { jsGzip } = summarizeResources(extra);
    return { links, filteredLinks, options, filteredOptions, nodes, filteredNodes, jsGzip };
}

/**
 * Opens the route in a fresh context at the target width. Wait for cards, fonts, and layout to
 * settle.
 * @param {Browser} browser Chromium instance shared by sequential scenarios.
 * @param {string} root Unpacked gallery build.
 * @param {string} route Direct route without a fragment or scroll position.
 * @param {string} heading Expected heading to catch unexpected redirects.
 * @param {{width: number, height: number}} viewport Viewport size in CSS pixels.
 * @param {ReadonlyMap<string, BuildChunk>} entries Build metadata indexed by emitted chunk name.
 * @returns {Promise<Measurement>} Cold load metrics and separate search measurements.
 */
async function measurePage(browser, root, route, heading, viewport, entries) {
    const page = await browser.newPage({ viewport, colorScheme: 'light', serviceWorkers: 'block' });
    /** @type {string[]} */
    const errors = [];
    try {
        page.setDefaultTimeout(15_000);
        const files = await serveBuild(page, root, route, errors);
        await page.goto(origin + '/' + route);
        await page.getByRole('heading', { level: 1, name: heading, exact: true }).waitFor();
        const preview = previews.get(route);
        if (route === homeRoute) {
            await page.getByRole('article', { name: 'Component samples' }).waitFor();
            await page.getByRole('slider', { name: 'Activity by day' }).waitFor();
            await page.getByRole('combobox', { name: 'Role for Emma Carter' }).waitFor();
            await page.locator('main ui-code-block').first().waitFor();
        } else if (route === catalogRoute) {
            await page.locator('main .catalog-link').first().waitFor();
        } else if (preview) {
            await page.locator(preview).first().waitFor();
        } else {
            await page.waitForFunction(showcaseCardsReady);
        }
        await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        });
        if (galleries.has(route)) await page.waitForFunction(showcaseCardsReady);
        const snapshot = await page.evaluate(readDocument);
        const transfer = summarizeResources(files);
        /** @type {Measurement} */
        const row = { route, ...viewport, ...snapshot, ...transfer, errors };
        row.entryPoints = [];
        row.bundledSources = [];
        row.fontBytes = 0;
        for (const file of files) {
            if (/\.(?:woff2?|otf|ttf)$/i.test(file)) row.fontBytes += readFileSync(file).length;
            const entry = entries.get(basename(file));
            if (entry?.entryPoint) row.entryPoints.push(entry.entryPoint);
            if (!entry || !route.startsWith('components/') || !file.endsWith('.js')) continue;
            // Static imports can fold an unrelated editor or gallery into a shared chunk.
            for (const [source, contribution] of Object.entries(entry.inputs)) {
                if (
                    contribution.bytesInOutput > 0 &&
                    /-(?:page|examples|preview)\.component\.ts$/.test(source)
                ) {
                    row.bundledSources.push(source);
                }
            }
        }
        if (route === homeRoute) {
            // Record the initial load before scrolling. Check layout again once scrolling has
            // revealed every example.
            await page.getByRole('heading', { name: 'Calendar', exact: true }).scrollIntoViewIfNeeded();
            await page.locator('main ui-calendar').waitFor();
            await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
            await page.locator('main iex-home-controls [role="combobox"]').first().waitFor();
            await page.locator('main iex-home-examples [role="log"]').waitFor();
            const expanded = await page.evaluate(readDocument);
            if (expanded.overflow || expanded.duplicateIds.length) {
                errors.push('The home page layout broke or IDs were duplicated after scrolling.');
            }
            row.gallery = { ...expanded, ...summarizeResources(files) };
        }
        if (route === catalogRoute) row.search = await checkSearch(page, files);
        return row;
    } catch (error) {
        throw new Error([...errors, String(error)].join('\n'));
    } finally {
        await page.close();
    }
}

/**
 * Checks each route at both viewport sizes. Save successful results and every violation in JSON
 * before returning a failure status to CI.
 * @param {string[]} args Optional --browser-dir and --report paths for the build and report.
 */
async function run(args) {
    const { values } = parseArgs({
        args,
        options: { 'browser-dir': { type: 'string' }, report: { type: 'string' } },
    });
    const root = realpathSync(values['browser-dir'] ?? join(project, 'dist/apps/app/browser'));
    assertShowcaseIndex(readFileSync(join(root, 'index.html'), 'utf8'));
    const output = resolve(values.report ?? join(project, 'dist/verification/showcase-budgets.json'));
    /** @type {{outputs: Record<string, BuildChunk>}} */
    const stats = JSON.parse(readFileSync(join(root, '../browser-stats.json'), 'utf8'));
    /** @type {Map<string, BuildChunk>} */
    const entries = new Map();
    for (const [file, chunk] of Object.entries(stats.outputs)) {
        entries.set(basename(file), chunk);
    }
    const { chromium } = await import('@playwright/test');
    const browser = await chromium.launch();
    /** @type {Measurement[]} */
    const results = [];
    /** @type {string[]} */
    const issues = [];
    try {
        for (const [route, { heading }] of limits) {
            for (const viewport of viewports) {
                const label = '/' + route + ' ' + viewport.width + ' px';
                try {
                    const row = await measurePage(browser, root, route, heading, viewport, entries);
                    results.push(row);
                    issues.push(...showcaseBudgetIssues(row));
                    console.log(label, 'JS gzip', row.jsGzip, 'CSS gzip', row.cssGzip, 'DOM', row.nodes);
                } catch (error) {
                    issues.push(label + ' — ' + String(error));
                }
            }
        }
    } finally {
        await browser.close();
    }
    const report = { chromium: browser.version(), gzipLevel: 9, results, issues };
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
    console.log('Report', output);
    if (issues.length) throw new Error(issues.join('\n'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    await run(process.argv.slice(2));
}

import { expect, type Page, test } from '@playwright/test';
import { expectStableArticleLayout } from '../browser/initial-layout';
import { openBeforeHydration } from './hydration';

/**
 * The server and client must agree on the document layout before the router settles.
 */
test('hydration preserves the initial sidebar gutter', async ({ page }) => {
    await expectStableArticleLayout(page);
});

/**
 * Measure the guide while a preview replaces its placeholder and loads its first data.
 * Comparing only the start and end positions misses an empty frame between them.
 *
 * @param section Installation section in the server-rendered component guide.
 * @returns A callback that stops observing and reports the largest visible shift in CSS pixels.
 */
function trackInstallation(section: Element): () => number {
    const preview = section.ownerDocument.getElementById('component-demo');
    if (!preview) {
        throw new Error('The preview must be present before hydration.');
    }

    const top = Math.min(window.innerHeight, section.getBoundingClientRect().top);
    let largestShift = 0;
    /**
     * Sampling at insertion catches the gap before the first asynchronous rows arrive.
     * Ignore motion that stays below the viewport.
     */
    function measure(): void {
        const current = Math.min(window.innerHeight, section.getBoundingClientRect().top);
        largestShift = Math.max(largestShift, Math.abs(current - top));
    }

    const observer = new MutationObserver(measure);
    observer.observe(preview, { childList: true, subtree: true });
    return (): number => {
        observer.disconnect();
        if (!section.isConnected) {
            throw new Error('The installation section must remain on the page.');
        }
        measure();
        return largestShift;
    };
}

/**
 * Hold the browser entry point while the server-rendered reference is readable. Below
 * the fold, movement is irrelevant to the initial view. Within it, allow up to two
 * lines for platform font and line-break differences when the example replaces its hint.
 */
async function expectStablePreview(page: Page, family: string): Promise<void> {
    const resume = await openBeforeHydration(page, '/components/' + family);
    const hint = page.locator('#component-demo').getByText(/^Loading (examples|preview)/);
    const section = page.locator('#installation');
    await expect(hint).toBeVisible();
    // The document load event waits for the held script in Firefox and WebKit.
    // Load the Latin face used by the heading without waiting for the whole document.
    await page.evaluate(async () => {
        await document.fonts.load('16px Geist', 'Installation');
    });
    const shift = await section.evaluateHandle(trackInstallation);
    const sample = page.locator('#component-demo iex-component-preview');
    const first = family === 'dynamic-form' ? await sample.boundingBox() : null;
    resume();
    await expect(hint).toHaveCount(0);
    await expect(page.locator('#component-demo .demo-loading')).toHaveCount(0);
    await expect(page.locator('#component-demo [role="alert"]')).toHaveCount(0);
    if (family === 'load-more') {
        await expect(
            page.getByRole('region', { name: 'Resource pages' }).getByText('Helsinki'),
        ).toBeVisible();
    }
    expect(await shift.evaluate((finish) => finish())).toBeLessThanOrEqual(48);
    if (family === 'dynamic-form') {
        const last = await sample.boundingBox();
        if (!first || !last) {
            throw new Error('The form preview must stay mounted during hydration.');
        }
        expect(Math.abs(first.x - last.x)).toBeLessThanOrEqual(1);
    }
}

for (const [family, width, height] of [
    ['drawer', 1280, 840],
    ['carousel', 768, 1024],
    ['table', 320, 800],
    ['dynamic-form', 768, 1024],
    ['load-more', 768, 1024],
    ['calendar', 1280, 840],
    ['range-calendar', 320, 800],
    ['button', 320, 800],
] as const) {
    test(`the ${family} preview reserves space for its lazy module at ${width}px`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height });
        await expectStablePreview(page, family);
    });
}

// A Sunday-first month can have four, five or six weeks. Exercise each layout
// independently of the date on the machine that runs the documentation tests.
for (const [date, weeks] of [
    ['2026-02-15', 4],
    ['2026-04-15', 5],
    ['2027-01-15', 6],
] as const) {
    for (const width of [320, 1280]) {
        test(`the calendar preview fits ${weeks} weeks at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 840 });
            await page.clock.setFixedTime(new Date(date + 'T12:00:00Z'));
            await expectStablePreview(page, 'calendar');
            const grid = page.locator('#component-demo').getByRole('grid');
            await expect(grid.getByRole('row')).toHaveCount(weeks + 1);
        });
    }
}

/**
 * Reference styles should travel with the route, including its server-rendered HTML.
 * Inspect the shared sheets on the home page before blocking the next entry module.
 */
test('only component pages load the API table styles, including before hydration', async ({
    page,
}) => {
    await page.goto('/');
    const sharedReferenceStyles = await page.evaluate(() =>
        Array.from(document.styleSheets).some((sheet) => {
            if (sheet.href && new URL(sheet.href).origin !== location.origin) {
                return false;
            }
            return Array.from(sheet.cssRules).some((rule) =>
                rule.cssText.includes('.doc-api-table'),
            );
        }),
    );
    expect(sharedReferenceStyles).toBe(false);

    const resume = await openBeforeHydration(page, '/components/button');
    const table = page.locator('.doc-api-table').first();
    const toolbar = page.locator('.component-preview-toolbar');
    await expect(table).toHaveCSS('table-layout', 'fixed');
    await expect(toolbar).toHaveCSS('display', 'flex');
    resume();
    await expect(page.locator('#component-demo iex-button-preview button').first()).toBeVisible();
    await expect(table).toHaveCSS('table-layout', 'fixed');
    await expect(toolbar).toHaveCSS('display', 'flex');
});

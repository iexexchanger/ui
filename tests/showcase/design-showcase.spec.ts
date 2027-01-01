import { expect, test } from '@playwright/test';

/**
 * A pressed record uses the existing row background. Moving the selection must
 * leave both edges identical to those of an idle row in either reading direction.
 */
test('selected records use the muted background without an extra side border', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/design-showcase');
    const first = page.getByRole('button', { name: 'Select INV-1042' });
    const second = page.getByRole('button', { name: 'Select INV-1043' });
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    const selected = await first.evaluate((element) => getComputedStyle(element).backgroundColor);
    const idle = await second.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(selected).not.toBe(idle);
    for (const direction of ['ltr', 'rtl']) {
        await page
            .locator('html')
            .evaluate((element, dir) => element.setAttribute('dir', dir), direction);
        const active = direction === 'ltr' ? second : first;
        const inactive = direction === 'ltr' ? first : second;
        await active.click();
        await page.mouse.move(0, 0);
        await expect(active).toHaveAttribute('aria-pressed', 'true');
        await expect(active).toHaveCSS('background-color', selected);
        await expect(inactive).toHaveCSS('background-color', idle);
        const edges = await active.evaluate((element) => {
            const style = getComputedStyle(element);
            return [style.borderInlineStart, style.borderInlineEnd];
        });
        expect(edges[0]).toBe(edges[1]);
    }
});

test('workspace controls align at every density without remounting fields or records', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 940 });
    await page.goto('/design-showcase');
    const workspace = page.getByRole('region', { name: 'Workspace preview' });
    const filters = workspace.getByRole('group', { name: 'Record filters' });
    const record = workspace.getByRole('button', { name: 'Select INV-1043' });
    const input = workspace.getByRole('textbox', { name: 'Display name', exact: true });
    await expect(workspace).toBeVisible();
    await record.click();
    await input.fill('Sasha Lee');
    for (const [task, height] of [
        ['Touch', 44],
        ['Account', 40],
        ['Operator', 36],
    ] as const) {
        await page.getByRole('button', { name: task, exact: true }).click();
        await expect(workspace).toHaveAttribute('data-ui-task', task.toLowerCase());
        await expect(input).toHaveValue('Sasha Lee');
        await expect(record).toHaveAttribute('aria-pressed', 'true');
        const amount = record.locator('[data-ui-type="amount"]');
        const unit = record.locator('[data-ui-type="unit"]');
        const numberBox = await amount.boundingBox();
        const unitBox = await unit.boundingBox();
        if (!numberBox || !unitBox) throw new Error('Missing amount or currency label.');
        const amountCenter = numberBox.y + numberBox.height / 2;
        const unitCenter = unitBox.y + unitBox.height / 2;
        expect(Math.abs(amountCenter - unitCenter)).toBeLessThan(1);
        const edges = await filters
            .locator('input:not([type="hidden"]), button')
            .evaluateAll((elements) =>
                elements.map((element) => {
                    const { top, bottom } = element.getBoundingClientRect();
                    return { top, bottom };
                }),
            );
        expect(edges).toHaveLength(4);
        for (const edge of edges) {
            expect(edge.bottom - edge.top).toBeCloseTo(height, 0);
            expect(Math.abs(edge.top - edges[0].top)).toBeLessThan(1);
        }
    }
    const search = filters.getByRole('searchbox', { name: 'Find a record' });
    await search.fill('1042');
    await expect(record).toHaveCount(0);
    await filters.getByRole('button', { name: 'Clear' }).click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await workspace.getByRole('button', { name: 'Save changes' }).click();
    await expect(workspace.getByRole('status')).toContainText('Sasha Lee');
    await input.fill('Discard this');
    await workspace.getByRole('button', { name: 'Discard edits' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Discard', exact: true }).click();
    await expect(input).toHaveValue('Sasha Lee');
});

/**
 * Preserve the custom name when the heading font falls back and the available width changes.
 */
test('long brand names reflow with a missing custom font at 320 px and a doubled text scale', async ({
    page,
}) => {
    await page.goto('/design-showcase');
    const workspace = page.getByRole('region', { name: 'Workspace preview' });
    await page.getByRole('button', { name: 'Toggle theme' }).click();
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
    await page.getByRole('button', { name: 'Custom', exact: true }).click();
    await expect(workspace).toHaveAttribute('data-brand', 'custom');
    const name = 'iEXInternationalCommunicationsAndResearchServices';
    await page.getByLabel('Company name').fill(name);
    await expect(workspace.getByText(name)).toBeVisible();
    for (const scale of [1, 2]) {
        await page.setViewportSize({ width: 320 * scale, height: 800 });
        await page.locator('html').evaluate((html, factor) => {
            html.style.fontSize = factor * 100 + '%';
            html.setAttribute('dir', 'rtl');
        }, scale);
        await page.getByRole('button', { name: 'Touch', exact: true }).click();
        await expect(workspace).toHaveAttribute('data-ui-task', 'touch');
        await expect(workspace.getByRole('button', { name: 'Save changes' })).toBeVisible();
        expect(
            await workspace.evaluate((element) => element.scrollWidth - element.clientWidth),
        ).toBe(0);
        expect(
            await page
                .locator('html')
                .evaluate((element) => element.scrollWidth - element.clientWidth),
        ).toBe(0);
    }
});

test('the Records heading stays on one line beside the compact toolbar', async ({ page }) => {
    await page.goto('/design-showcase');
    const heading = page.getByRole('heading', { name: 'Records', exact: true });
    await expect(heading).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    // Sample the resize event itself. The toolbar still has all its desktop actions
    // until the ResizeObserver processes the narrower row on the following frame.
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByRole('button', { name: 'Oldest first' })).toBeVisible();
    await heading.evaluate((element) => {
        window.addEventListener(
            'resize',
            () => {
                const text = document.createRange();
                text.selectNodeContents(element);
                element.setAttribute('data-lines-at-resize', String(text.getClientRects().length));
            },
            { once: true },
        );
    });
    await page.setViewportSize({ width: 360, height: 780 });
    await expect(heading).toHaveAttribute('data-lines-at-resize', '1');
    for (const width of [360, 320, 390]) {
        await page.setViewportSize({ width, height: 780 });
        for (const task of ['Operator', 'Touch', 'Account']) {
            await page.getByRole('button', { name: task, exact: true }).click();
            await expect(page.getByRole('region', { name: 'Workspace preview' })).toHaveAttribute(
                'data-ui-task',
                task.toLowerCase(),
            );
            const lines = await heading.evaluate((element) => {
                const text = document.createRange();
                text.selectNodeContents(element);
                return text.getClientRects().length;
            });
            expect(lines, task + ' at ' + width).toBe(1);
        }
    }
});

test('the overflow menu filters records while the primary action stays reachable', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/design-showcase');
    const workspace = page.getByRole('region', { name: 'Workspace preview' });
    await page.getByRole('button', { name: 'Touch', exact: true }).click();
    await expect(workspace).toHaveAttribute('data-ui-task', 'touch');
    const more = workspace.getByRole('button', { name: 'More actions' });
    await more.click();
    await page.getByRole('menuitem', { name: 'Pending only' }).click();
    const records = workspace.getByRole('button', { name: /^Select INV/ });
    await expect(records).toHaveCount(1);
    await expect(records).toHaveAccessibleName('Select INV-1042');
    await more.click();
    await page.getByRole('menuitem', { name: 'Reset list' }).click();
    await expect(records).toHaveCount(4);
    await workspace.getByRole('button', { name: 'Save changes' }).click();
    await expect(workspace.getByRole('status')).toContainText('Taylor Morgan');
});

/**
 * Keep the original colors of local uploads in both slots. Resetting an upload must
 * restore the iEX UI artwork in the workspace and favicon.
 */
test('a wide local logo fits its slot and can be reset after a failed replacement', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.goto('/design-showcase');
    const workspace = page.getByRole('region', { name: 'Workspace preview' });
    const file = page.getByLabel('Company logo');
    await expect(file).toBeVisible();
    const banner = await page.screenshot({ clip: { x: 0, y: 0, width: 1024, height: 40 } });
    await file.setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: banner });
    await expect(workspace).toHaveAttribute('data-brand', 'custom');
    const favicon = page.getByRole('img', { name: 'Company favicon' });
    await expect(favicon).toHaveCSS('width', '16px');
    const logo = workspace.locator('img.brand-image');
    await expect(logo).toHaveAttribute('src', /^blob:/);
    await expect(logo).toHaveAccessibleName('Company logo');
    await expect(workspace.locator('.identity')).toHaveText('');
    await expect(logo).toHaveCSS('width', '112px');
    await expect(logo).toHaveCSS('filter', 'none');
    await expect(favicon).toHaveCSS('filter', 'none');
    await file.setInputFiles({
        name: 'large.png',
        mimeType: 'image/png',
        buffer: Buffer.alloc(2_097_153),
    });
    await expect(page.getByRole('alert')).toContainText('2 MiB');
    await expect(logo).toHaveAttribute('src', /^blob:/);
    await page.getByRole('button', { name: 'Reset logo' }).click();
    await expect(favicon).toHaveCount(0);
    await expect(logo).toHaveCount(0);
    await expect(workspace.getByRole('img', { name: 'iEX UI', exact: true })).toHaveAttribute(
        'src',
        'brand/logo.svg',
    );
    await expect(page.locator('svg.favicon use')).toHaveAttribute(
        'href',
        'brand/icon.svg#iex-mark',
    );
    await expect(page.getByRole('alert')).toHaveCount(0);
});

/**
 * Text-only zoom can be enabled without widening the phone viewport. Keep the signed amount and
 * unit legible inside their own panel and the persistent theme button reachable in the header.
 */
test('text zoom preserves the record values and header actions at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto('/design-showcase');
    await page.getByRole('button', { name: 'Touch', exact: true }).click();
    await page.locator('html').evaluate((element) => {
        element.style.fontSize = '200%';
    });
    await page.evaluate(() => document.fonts.ready);
    const workspace = page.getByRole('region', { name: 'Workspace preview' });
    const amounts = workspace.getByText('USD', { exact: true });
    await expect(amounts).toHaveCount(4);
    await expect
        .poll(() => workspace.evaluate((element) => element.scrollWidth - element.clientWidth))
        .toBeLessThanOrEqual(1);
    await expect
        .poll(() =>
            page.locator('html').evaluate((element) => element.scrollWidth - element.clientWidth),
        )
        .toBeLessThanOrEqual(1);
    await expect(page.getByRole('button', { name: 'Toggle theme' })).toBeInViewport();
});

/**
 * A font adjustment can arrive after the desktop header has been measured. Neither the theme
 * button nor the menu may require horizontal scrolling while the browser updates the layout.
 */
test('desktop actions remain reachable after a text-only zoom change', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/design-showcase');
    const header = page.getByRole('banner');
    const theme = header.getByRole('button', { name: 'Toggle theme' });
    await expect(theme).toBeInViewport();
    await page.locator('html').evaluate((element) => {
        element.style.fontSize = '200%';
    });
    await page.evaluate(() => document.fonts.ready);
    await expect(theme).toBeInViewport({ ratio: 1 });
    await expect
        .poll(() => header.evaluate((element) => element.scrollWidth - element.clientWidth))
        .toBeLessThanOrEqual(1);
});

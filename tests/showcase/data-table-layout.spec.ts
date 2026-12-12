import { expect, test } from '@playwright/test';

/**
 * Checks each line of the address between the pinned checkbox and menu. A wrapped cell’s bounding
 * box can extend beyond its text, so measure individual text fragments.
 * @param row A payments table row in either writing direction.
 * @returns Whether the entire address is visible without horizontal scrolling.
 */
function readableAddress(row: Element): boolean {
    const first = row.querySelector('td:first-child')?.getBoundingClientRect();
    const last = row.querySelector('td[data-column="actions"]')?.getBoundingClientRect();
    const address = row.querySelector('td[data-column="email"] bdi');
    if (!first || !last || !address) return false;
    const range = document.createRange();
    range.selectNodeContents(address);
    const lines = Array.from(range.getClientRects());
    const start = Math.min(first.right, last.right);
    const end = Math.max(first.left, last.left);
    return lines.length > 0 && lines.every((line) => line.left >= start && line.right <= end);
}

/**
 * The same narrow container must keep the menu on one line and clear of the customer address,
 * including in the Arabic example.
 */
test('the full address fits at 320 px and search stays beside the menu', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/components/data-table');
    for (const name of ['Payments', 'المدفوعات']) {
        const table = page.getByRole('table', { name, exact: true });
        const preview = page.locator('iex-data-table-preview').filter({ has: table });
        const rows = table.locator('tbody tr');
        await expect(rows).toHaveCount(5);
        for (const row of await rows.all()) {
            expect(await row.evaluate(readableAddress)).toBe(true);
        }
        const field = await preview.getByRole('searchbox').boundingBox();
        const button = await preview
            .getByRole('button', { name: /^(Columns|الأعمدة)$/ })
            .boundingBox();
        if (!field || !button) throw new Error('Table action bar not found.');
        expect(Math.abs(field.y + field.height / 2 - button.y - button.height / 2)).toBeLessThan(2);
        expect(button.height).toBeGreaterThanOrEqual(36);
    }
});

/**
 * Clearing a filter after an empty result must restore the addresses, retain the selection made
 * before searching, and leave focus in the filter.
 */
test('clearing the filter restores records and focus to the address field', async ({ page }) => {
    await page.goto('/components/data-table');
    const preview = page.locator('#preview');
    const field = preview.getByRole('searchbox', { name: 'Filter emails' });
    const row = preview.getByRole('checkbox', { name: 'Select row PM-001' });
    await row.check();
    await field.fill('nobody@example.invalid');
    await expect(preview.getByText('No results.')).toBeVisible();
    const clear = preview.getByRole('button', { name: 'Clear email filter' });
    await expect(clear).toBeVisible();
    await clear.press('Enter');
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('');
    await expect(row).toBeChecked();
});

/**
 * Hiding the filters changes only the header layout. The active condition still filters results
 * and reappears in the appropriate field.
 */
test('document filters collapse without resetting results', async ({ page }) => {
    await page.goto('/components/data-table');
    const table = page.getByRole('table', { name: 'Documents' });
    const filter = table.getByRole('searchbox', { name: 'Filter Title' });
    await filter.fill('Document 5000');
    const toggle = page.getByRole('button', { name: 'Column filters', exact: true });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(filter).toHaveCount(0);
    await expect(table.locator('tbody tr')).toHaveCount(1);
    await expect(table.getByText('Document 5000')).toBeVisible();
    await toggle.click();
    await expect(filter).toHaveValue('Document 5000');
});

/**
 * Leaving virtual mode restores the user’s page size. A page size of zero applies only during
 * virtual scrolling.
 */
test('leaving virtual scrolling restores the previous page size', async ({ page }) => {
    await page.goto('/components/data-table');
    const panel = page.getByRole('navigation', { name: 'Documents' });
    const size = panel.getByRole('combobox', { name: 'Rows per page' });
    const mode = page.getByRole('checkbox', { name: 'Virtual scrolling' });
    await size.selectOption('10');
    await mode.check();
    await expect(panel).toBeHidden();
    await mode.uncheck();
    await expect(size).toHaveValue('10');
});

/**
 * The collapsed header still identifies the filtered field. Clearing that column filter must
 * preserve the global search.
 */
test('clearing a hidden condition preserves the global document search', async ({ page }) => {
    await page.goto('/components/data-table');
    const table = page.getByRole('table', { name: 'Documents' });
    const search = page.getByRole('searchbox', { name: 'Search documents' });
    await search.fill('Document 1');
    await table.getByRole('searchbox', { name: 'Filter Author' }).fill('Jamie');
    const toggle = page.getByRole('button', { name: 'Column filters', exact: true });
    await toggle.click();
    const clear = page.getByRole('button', { name: 'Clear column filters' });
    await expect(clear).toContainText('Author');
    await clear.press('Enter');
    await expect(toggle).toBeFocused();
    await expect(search).toHaveValue('Document 1');
    await expect(table.getByText('Alex').first()).toBeVisible();
});

/**
 * At 320 px the checkbox and pinned Title together exceed the document viewport. Scrolling must
 * reveal the last button. Widening the table restores pinning automatically.
 */
test('a narrow table keeps data reachable when a wide column is pinned', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/components/data-table');
    const table = page.getByRole('table', { name: 'Documents' });
    const panel = page.locator('ui-data-table').filter({ has: table });
    const viewport = panel.locator('ui-table-container');
    const trigger = panel.locator('summary');
    await expect(trigger).toBeVisible();
    expect((await trigger.boundingBox())?.width).toBe(36);
    await trigger.click();
    const pin = panel.locator('[data-pin=title]');
    await pin.selectOption('start');
    await trigger.click();
    await viewport.evaluate((node) => {
        node.scrollLeft = node.scrollWidth;
    });
    const pages = table.getByRole('button', { name: 'Pages', exact: true });
    await pages.scrollIntoViewIfNeeded();
    await expect
        .poll(() =>
            pages.evaluate((node) => {
                const box = node.getBoundingClientRect();
                const target = document.elementFromPoint(
                    box.x + box.width / 2,
                    box.y + box.height / 2,
                );
                return node.contains(target);
            }),
        )
        .toBe(true);
    await page.setViewportSize({ width: 1366, height: 800 });
    await expect(table.locator('th[data-column=title]')).toHaveCSS('position', 'sticky');
    await trigger.click();
    await expect(pin).toHaveValue('start');
});

/**
 * When moving to the previous record, the browser may consider the field in view even if the
 * sticky header covers it entirely.
 */
test('Shift+Tab returns focus to the visible part of a virtual table row', async ({
    page,
    browserName,
}) => {
    await page.goto('/components/data-table#examples');
    await page.getByRole('checkbox', { name: 'Virtual scrolling' }).check();
    const table = page.getByRole('table', { name: 'Documents' });
    const first = table.getByRole('checkbox', { name: 'Select row 1', exact: true });
    const second = table.getByRole('checkbox', { name: 'Select row 2', exact: true });
    await second.focus();
    await table.evaluate((node) => {
        const viewport = node.closest('ui-table-container');
        const header = node.querySelector('thead');
        if (!viewport || !header) throw new Error('Table data region with a header not found.');
        viewport.scrollTop = header.offsetHeight;
    });
    // WebKit on macOS requires Option to include checkboxes in keyboard navigation.
    const option = browserName === 'webkit' && process.platform === 'darwin';
    await second.press(option ? 'Alt+Shift+Tab' : 'Shift+Tab');
    await expect(first).toBeFocused();
    await expect
        .poll(() =>
            first.evaluate((input) => {
                const header = input.closest('table')?.tHead;
                if (!header) throw new Error('Table header not found.');
                return input.getBoundingClientRect().top - header.getBoundingClientRect().bottom;
            }),
        )
        .toBeGreaterThanOrEqual(0);
});

/**
 * Paging must bring the rows just beyond the bottom edge to the top without skipping any. Subtract
 * the filter header height from the step in both directions.
 */
test('PageDown and PageUp navigate a virtual table without skipping records', async ({ page }) => {
    await page.goto('/components/data-table#examples');
    await page.getByRole('checkbox', { name: 'Virtual scrolling' }).check();
    const viewport = page.getByRole('region', { name: 'Documents', exact: true });
    await viewport.focus();
    const pageHeight = await viewport.evaluate((node) => {
        const header = node.querySelector('thead');
        if (!header) throw new Error('Table header not found.');
        return node.clientHeight - header.offsetHeight;
    });
    expect(pageHeight).toBeGreaterThan(0);
    await viewport.press('PageDown');
    await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBe(pageHeight);
    await viewport.press('PageDown');
    await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBe(2 * pageHeight);
    await viewport.press('PageUp');
    await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBe(pageHeight);
});

/**
 * On wide screens, the payments table fills the padded preview. Only the table scrolls in compact
 * mode. Leaving compact mode must restore full width in both directions.
 */
test('payments fill the wide preview before and after 360 px mode', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1000 });
    await page.goto('/components/data-table');
    const preview = page.locator('#preview');
    const stage = preview.locator('[data-preview-viewport]');
    const container = stage.locator('ui-table-container');
    const table = stage.getByRole('table', { name: 'Payments' });
    const compact = preview.getByRole('button', { name: 'Compact preview' });
    await expect(table).toBeVisible();
    const available = await stage.evaluate((node) => {
        const styles = getComputedStyle(node);
        return node.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
    });
    // The documentation container shares available width with the table of contents. Its content
    // still exceeds the former table limit of 42rem.
    expect((await page.getByRole('main').boundingBox())?.width).toBe(960);
    expect(available).toBeGreaterThan(672);
    expect(await container.evaluate((node) => node.getBoundingClientRect().width)).toBeCloseTo(
        available,
        0,
    );

    await compact.click();
    await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expect(stage).toHaveCSS('width', '360px');
    await expect(stage.getByRole('region', { name: 'Payments' })).toBeVisible();
    expect(await stage.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);

    await compact.click();
    await expect(compact).toHaveAttribute('aria-pressed', 'false');
    await expect(table).toHaveCSS('direction', 'rtl');
    expect(await container.evaluate((node) => node.getBoundingClientRect().width)).toBeCloseTo(
        available,
        0,
    );
});

/**
 * On a wide panel, status separates the address from the amount for easy scanning in either
 * direction. Row menus must stay accessible when the address is hidden and restored.
 */
test('status separates the address and amount in wide LTR and RTL tables', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1000 });
    await page.goto('/components/data-table');
    const preview = page.locator('#preview');
    const table = preview.getByRole('table', { name: 'Payments' });
    const status = table.getByRole('columnheader', { name: 'Status' });
    const rtl = preview.getByRole('button', { name: 'Right-to-left preview' });
    for (const direction of ['ltr', 'rtl']) {
        if (direction === 'rtl') await rtl.click();
        await expect(table).toHaveCSS('direction', direction);
        const bounds = await table.boundingBox();
        const middle = await status.boundingBox();
        if (!bounds || !middle) throw new Error('Could not measure the payments table.');
        const center = middle.x + middle.width / 2;
        expect(Math.abs(center - bounds.x - bounds.width / 2)).toBeLessThan(bounds.width / 10);
    }

    await preview.getByRole('button', { name: 'Columns', exact: true }).click();
    const email = page.getByRole('menuitemcheckbox', { name: 'Email' });
    const heading = table.getByRole('columnheader', { name: 'Email' });
    await email.click();
    await expect(heading).toBeHidden();
    await expect(table.getByText('$146.50')).toBeInViewport();
    await email.click();
    await page.keyboard.press('Escape');
    await expect(heading).toBeInViewport();
    await expect(
        table.getByRole('button', { name: 'Open menu for jules@example.com' }),
    ).toBeInViewport();
});

/**
 * Increasing the browser font size also widens rem-based documentation gutters. When the table has
 * over 1,000 px available, it should still fill that space without reverting to the example’s
 * width cap.
 */
test('payments use the full width with a larger system font', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/components/data-table');
    await page.addStyleTag({ content: 'html.iex-demo { font-size: 24px; }' });
    const stage = page.locator('#preview [data-preview-viewport]');
    const container = stage.locator('ui-table-container');
    await expect(stage.getByRole('table', { name: 'Payments' })).toBeVisible();
    const available = await stage.evaluate((node) => {
        const styles = getComputedStyle(node);
        return node.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
    });
    expect(available).toBeGreaterThan(1000);
    expect((await container.boundingBox())?.width).toBeCloseTo(available, 0);
});

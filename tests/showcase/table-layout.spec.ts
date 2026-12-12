import { expect, test } from '@playwright/test';

/**
 * Checks all three table sections and compares the total with the displayed amounts. This catches
 * a stale total maintained separately.
 */
test('the full invoice list calculates the correct total in both text directions', async ({ page }) => {
    await page.goto('/components/table');
    for (const section of ['#preview', '#examples [lang="ar"]']) {
        const table = page.locator(section).getByRole('table');
        await expect(table.getByRole('columnheader')).toHaveCount(4);
        await expect(table.locator('tbody tr')).toHaveCount(7);
        const amounts = await table.locator('tbody tr td:last-child').allTextContents();
        const total = amounts.reduce(
            (sum, value) => sum + Number(value.replace(/[^0-9.]/g, '')),
            0,
        );
        expect(total).toBe(2250);
        await expect(table.locator('tfoot tr td:last-child')).toHaveText('$2,250.00');
        const first = await table.locator('thead th').first().boundingBox();
        const last = await table.locator('thead th').last().boundingBox();
        if (!first || !last) throw new Error('Table headers unavailable.');
        expect(first.x < last.x).toBe(section === '#preview');
    }
});

/**
 * The product list lives only on this page. Exercise current-row actions, focus restoration, and
 * undoing deletion.
 */
test('the row menu edits, duplicates, and restores the selected product', async ({ page }) => {
    await page.goto('/components/table#examples');
    const table = page.getByRole('table', { name: 'Products' });
    await expect(table.locator('tbody tr')).toHaveCount(3);
    const actions = table.getByRole('button', { name: 'Actions for Wireless Mouse', exact: true });
    await actions.press('Enter');
    await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
    const name = page.getByRole('textbox', { name: 'Product name' });
    await expect(name).toBeFocused();
    await name.fill('   ');
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await name.fill('Studio Mouse');
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await name.press('Enter');
    const edited = table.getByRole('button', { name: 'Actions for Studio Mouse', exact: true });
    await expect(edited).toBeFocused();
    await edited.click();
    await page.getByRole('menuitem', { name: 'Duplicate' }).click();
    await expect(table.locator('tbody tr')).toHaveCount(4);
    const copy = table.getByRole('button', { name: 'Actions for Studio Mouse (copy)' });
    await copy.click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(table.locator('tbody tr')).toHaveCount(3);
    await expect(edited).toBeVisible();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(copy).toBeFocused();
    await expect(table.locator('tbody tr')).toHaveCount(4);
});

/**
 * Keeps horizontal scrolling inside the wide table. On phones, the column heading and number must
 * remain visible after scrolling to the edge.
 */
test('only the table scrolls on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/components/table');
    const preview = page.locator('#preview');
    const scroll = preview.getByRole('region', { name: 'Recent invoices', exact: true });
    await expect(scroll).toHaveAttribute('tabindex', '0');
    await scroll.evaluate((element) => {
        element.scrollLeft = element.scrollWidth;
    });
    await expect(preview.getByRole('columnheader', { name: 'Amount' })).toBeInViewport({
        ratio: 1,
    });
    await expect(page.locator('#examples [lang="ar"] table')).toHaveCSS('direction', 'rtl');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

/**
 * The keyboard menu moves into an overlay. With the pointer outside the table, the row must stay
 * highlighted until focus returns to its button.
 */
test('the row stays highlighted while the menu is active', async ({ page }) => {
    await page.goto('/components/table#examples');
    const row = page.getByRole('row').filter({ hasText: 'Wireless Mouse' });
    const action = row.getByRole('button');
    await action.scrollIntoViewIfNeeded();
    await page.mouse.move(1, 1);
    const initial = await row.evaluate((element) => getComputedStyle(element).backgroundColor);
    await action.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'Edit', exact: true })).toBeVisible();
    await expect(row).not.toHaveCSS('background-color', initial);
    await page.keyboard.press('Escape');
    await expect(action).toBeFocused();
    await expect(row).toHaveCSS('background-color', initial);
});

/**
 * The initial view shows the header and four complete rows. Navigation to the next record and the
 * total must stay inside the table at every density.
 */
test('density changes preserve complete rows under a sticky table header', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 810 });
    await page.goto('/components/table#examples');
    const table = page.locator('#examples table[data-sticky-header]');
    const choices = page.getByRole('group', { name: 'Table density' });
    for (const density of ['default', 'compact', 'comfortable']) {
        await choices.getByRole('button', { name: density, exact: true }).click();
        await expect(table).toHaveAttribute('data-density', density);
        await expect
            .poll(() =>
                table.evaluate((node) => {
                    const viewport = node.parentElement;
                    const fourth = node.querySelector('tbody tr:nth-child(4)');
                    if (!viewport || !fourth) throw new Error('Table row or container not found.');
                    const edge = viewport.getBoundingClientRect().bottom;
                    return Math.abs(edge - fourth.getBoundingClientRect().bottom);
                }),
            )
            .toBeLessThan(7);
    }
});

/**
 * The amount and payment method should fit without scrolling on a standard phone. Narrower screens
 * must still allow scrolling within the table.
 */
test('the invoice and amount fit together on mobile and status is clear without color', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 812 });
    await page.goto('/components/table');
    const preview = page.locator('#preview');
    const table = preview.getByRole('table');
    const row = table.locator('tbody tr').first();
    for (const direction of ['ltr', 'rtl']) {
        if (direction === 'rtl') {
            await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
        }
        await expect(row.getByText('INV-001')).toBeInViewport({ ratio: 1 });
        await expect(row.getByText('Credit card').filter({ visible: true })).toBeInViewport({
            ratio: 1,
        });
        await expect(row.getByText('$250.00')).toBeInViewport({ ratio: 1 });
        await expect(row.getByText('Paid', { exact: true })).toBeInViewport({ ratio: 1 });
        await expect(table.locator('tfoot td').last()).toBeInViewport({ ratio: 1 });
        expect(await row.evaluate((element) => element.clientHeight)).toBeGreaterThanOrEqual(44);
    }
});

/**
 * A row fully covered by sticky headers is still inside the browser’s scrollport. Moving back with
 * Shift+Tab must reveal its control.
 */
test('the sticky header leaves focus visible when returning to the first row', async ({
    page,
    browserName,
}) => {
    await page.goto('/components/table#examples');
    const table = page.locator('#examples table[data-sticky-header]');
    const first = table.getByRole('checkbox', { name: 'Select invoice INV-001' });
    const second = table.getByRole('checkbox', { name: 'Select invoice INV-002' });
    await second.focus();
    await table.evaluate((element) => {
        const container = element.parentElement;
        if (!container) throw new Error('Scroll region not found.');
        container.scrollTop = element.querySelector('thead')?.clientHeight ?? 0;
    });
    // In WebKit on macOS, Option includes all controls in keyboard navigation. Plain Tab skips
    // checkboxes and buttons by default.
    const needsOption = browserName === 'webkit' && process.platform === 'darwin';
    await second.press(needsOption ? 'Alt+Shift+Tab' : 'Shift+Tab');
    await expect(first).toBeFocused();
    await expect
        .poll(async () => {
            const input = await first.boundingBox();
            const header = await table.locator('thead th').first().boundingBox();
            if (!input || !header) throw new Error('Missing field or header bounds.');
            return input.y - (header.y + header.height);
        })
        .toBeGreaterThanOrEqual(0);
});

/**
 * Density and selection use the same controls as the showcase forms. The total must include all
 * checked rows regardless of sort order.
 */
test('selection and sorting update the total for checked invoices', async ({ page }) => {
    await page.goto('/components/table#examples');
    const section = page
        .locator('#examples section')
        .filter({ has: page.locator('#table-demo-heading') });
    const sticky = section.getByRole('switch', { name: 'Sticky header' });
    await expect(sticky).toBeChecked();
    const second = section.getByRole('checkbox', { name: 'Select invoice INV-002' });
    await second.press('Space');
    await expect(section.getByRole('status')).toContainText('2 of 5 selected');
    await expect(section.getByRole('status')).toContainText('$400.00');
    await section.getByRole('button', { name: 'Sort invoices by amount' }).click();
    await expect(section.locator('tbody tr').first()).toContainText('INV-002');
    await expect(second).toBeChecked();
    await sticky.press('Space');
    await expect(section.getByRole('table')).not.toHaveAttribute('data-sticky-header');
    await section.getByRole('button', { name: 'Clear selection' }).click();
    await expect(second).not.toBeChecked();
    await expect(section.getByRole('status')).toContainText('0 of 5 selected');
});

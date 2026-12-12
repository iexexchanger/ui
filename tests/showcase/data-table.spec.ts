import { expect, type Page, test } from '@playwright/test';

/**
 * Waits for the interactive preview independently of the documents table in Examples.
 * @param page A showcase tab with its own filters and selection.
 * @returns The main example with its search controls, table, and pagination.
 */
async function openPayments(page: Page) {
    await page.goto('/components/data-table');
    const preview = page.locator('#preview');
    await expect(preview.getByRole('table', { name: 'Payments' })).toBeVisible();
    return preview;
}

/**
 * Checks address-only filtering, selection across pages, and reordering without losing record
 * keys. An empty result must preserve selection.
 */
test('Data Table preserves selection across sorting, search, and pagination', async ({ page }) => {
    const preview = await openPayments(page);
    const table = preview.getByRole('table', { name: 'Payments' });
    const rows = table.locator('tbody tr');
    const all = table.getByRole('checkbox', { name: 'Select all' });
    const search = preview.getByRole('searchbox', { name: 'Filter emails' });
    const selected = preview.locator('[data-slot=data-table-selection]');
    await expect(rows).toHaveCount(5);
    await expect(rows.first()).toContainText('jules@example.com');
    await expect(rows.first()).toContainText('$146.50');
    await table.getByRole('checkbox', { name: 'Select row PM-001' }).check();
    await expect(all).toHaveJSProperty('indeterminate', true);
    await expect(selected).toHaveText('1 of 12 row(s) selected.');
    await preview.getByRole('button', { name: 'Next', exact: true }).click();
    await all.check();
    await expect(selected).toHaveText('6 of 12 row(s) selected.');
    await table.getByRole('button', { name: 'Email', exact: true }).click();
    await expect(table.getByRole('columnheader', { name: 'Email' })).toHaveAttribute(
        'aria-sort',
        'ascending',
    );
    await expect(rows.first()).toContainText('ada@example.com');
    await expect(preview.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled();
    await search.fill(' Jules ');
    await expect(rows).toHaveCount(1);
    await expect(all).toBeChecked();
    await expect(selected).toHaveText('1 of 1 row(s) selected.');
    await search.fill('Success');
    await expect(table.getByText('No results.')).toBeVisible();
    await expect(all).toBeDisabled();
    await expect(selected).toHaveText('0 of 0 row(s) selected.');
    await search.clear();
    await expect(selected).toHaveText('6 of 12 row(s) selected.');
});

/**
 * The column menu affects only optional fields. Each row retains a keyboard-accessible menu with
 * its own data and focus restoration.
 */
test('Data Table hides columns and opens details for the selected record', async ({ page }) => {
    const preview = await openPayments(page);
    const columns = preview.getByRole('button', { name: 'Columns', exact: true });
    await columns.click();
    const options = page.getByRole('menuitemcheckbox');
    await expect(options).toHaveCount(3);
    const amount = page.getByRole('menuitemcheckbox', { name: 'Amount' });
    await amount.click();
    await expect(amount).toHaveAttribute('aria-checked', 'false');
    await expect(preview.getByRole('columnheader', { name: 'Amount' })).toHaveCount(0);
    await amount.click();
    await page.keyboard.press('Escape');
    await expect(columns).toBeFocused();
    await expect(preview.getByRole('columnheader', { name: 'Amount' })).toBeVisible();

    const actions = preview.getByRole('button', { name: 'Open menu for jules@example.com' });
    await actions.press('Enter');
    await page.getByRole('menuitem', { name: 'View customer' }).click();
    const customer = page.getByRole('dialog', { name: 'Customer' });
    await expect(customer).toContainText('Jules Martin');
    await expect(customer).toContainText('jules@example.com');
    await page.keyboard.press('Escape');
    await expect(actions).toBeFocused();
    await actions.click();
    await page.getByRole('menuitem', { name: 'View payment details' }).click();
    const details = page.getByRole('dialog', { name: 'Payment details' });
    await expect(details).toContainText('PM-001');
    await expect(details).toContainText('$146.50');
    await details.getByRole('button', { name: 'Done' }).click();
    await expect(actions).toBeFocused();
});

/**
 * Stubs only the Clipboard API. Checks the supplied text and manual fallback after browser denial
 * without accessing the user’s clipboard.
 */
test('Data Table copies the ID and displays it when clipboard access fails', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            value: {
                async writeText(value: string): Promise<void> {
                    if (document.documentElement.dataset['copied']) {
                        throw new DOMException('Denied', 'NotAllowedError');
                    }
                    document.documentElement.dataset['copied'] = value;
                },
            },
        });
    });
    const preview = await openPayments(page);
    await preview.getByRole('button', { name: 'Open menu for jules@example.com' }).click();
    await page.getByRole('menuitem', { name: 'Copy payment ID' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-copied', 'PM-001');
    await expect(preview.getByText('Copied PM-001')).toBeVisible();
    await preview.getByRole('button', { name: 'Open menu for ada@example.com' }).click();
    await page.getByRole('menuitem', { name: 'Copy payment ID' }).click();
    await expect(preview.getByText('Copy manually PM-002')).toBeVisible();
});

/**
 * Opens the large table’s header menu and connects it to advanced settings. Column actions must
 * preserve the data set.
 */
test('the Data Table example supports sorting, column visibility, and page size changes', async ({ page }) => {
    await page.goto('/components/data-table');
    const table = page.getByRole('table', { name: 'Documents' });
    const panel = page.locator('ui-data-table').filter({ has: table });
    const pages = table.getByRole('button', { name: 'Pages', exact: true });
    await pages.click();
    await page.getByRole('menuitem', { name: 'Descending' }).click();
    await expect(table.locator('th[data-column=pages]')).toHaveAttribute('aria-sort', 'descending');
    await expect(table.locator('td[data-column=pages]').first()).toHaveText('97');
    await pages.click();
    await page.getByRole('menuitem', { name: 'Hide column' }).click();
    await expect(table.locator('th[data-column=pages]')).toHaveCount(0);
    await panel.getByText('Columns', { exact: true }).click();
    await panel.getByRole('checkbox', { name: 'Pages', exact: true }).check();
    await panel.getByText('Columns', { exact: true }).click();
    await expect(pages).toBeVisible();
    await panel.getByRole('combobox', { name: 'Rows per page' }).selectOption('10');
    await expect(table.locator('tbody [data-row-key]')).toHaveCount(10);
    await panel.getByRole('button', { name: 'Last page' }).click();
    await expect(panel.getByRole('status')).toHaveText('500 / 500');
    await panel.getByRole('button', { name: 'First page' }).click();
    await expect(panel.getByRole('status')).toHaveText('1 / 500');
});

/**
 * Keeps wide rows inside their own scroll container and checks mirrored cell order, accessible
 * names, and state in the Arabic example.
 */
test('Data Table preserves page width and mirrors the layout in RTL', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    const preview = await openPayments(page);
    const arabic = page.locator('#examples [lang="ar"]').getByRole('table', { name: 'المدفوعات' });
    await expect(arabic).toBeVisible();
    const leftToRight = preview.getByRole('table', { name: 'Payments' });
    for (const table of [leftToRight, arabic]) {
        const positions = await table
            .locator('thead th')
            .evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().x));
        expect(positions[0] < positions[1]).toBe(table === leftToRight);
    }
    await arabic.getByRole('checkbox').first().check();
    await expect(arabic.getByRole('checkbox').last()).toBeChecked();
    await expect(leftToRight.getByRole('checkbox').first()).not.toBeChecked();
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
    ).toBe(0);
});

/**
 * Pagination stays together as one group on narrow screens.
 */
test('Data Table keeps page buttons together at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await openPayments(page);
    const documents = page.getByRole('navigation', { name: 'Documents' });
    const controls = documents.getByRole('button');
    await expect(controls).toHaveCount(4);
    const heights = await controls.evaluateAll((buttons) =>
        buttons.map((button) => Math.round(button.getBoundingClientRect().y)),
    );
    expect(new Set(heights).size).toBe(1);
});

for (const width of [320, 560]) {
    /**
     * Pinned actions cover the address at 320 px and the amount at 560 px. In both directions, Tab
     * and Shift+Tab must reveal the whole button without moving the document during header
     * navigation.
     */
    test(`Data Table keeps focus unobscured in LTR and RTL at ${width} px`, async ({
        page,
        browserName,
    }) => {
        await page.setViewportSize({ width, height: 760 });
        const preview = await openPayments(page);
        // Option+Tab reaches every button in WebKit on macOS.
        const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
        const payments = [
            {
                table: preview.getByRole('table', { name: 'Payments' }),
                selectAll: 'Select all',
                email: 'Email',
                amount: 'Amount',
            },
            {
                table: page.getByRole('table', { name: 'المدفوعات' }),
                selectAll: 'تحديد الكل',
                email: 'البريد الإلكتروني',
                amount: 'المبلغ',
            },
        ];
        for (const { table, selectAll, email, amount } of payments) {
            await table.getByRole('checkbox', { name: selectAll, exact: true }).focus();
            const top = await page.evaluate(() => window.scrollY);
            for (const [name, key] of [
                [email, tab],
                [amount, tab],
                [email, `Shift+${tab}`],
            ]) {
                await page.keyboard.press(key);
                const heading = table.getByRole('button', { name, exact: true });
                await expect(heading).toBeFocused();
                await expect
                    .poll(() =>
                        heading.evaluate((button) => {
                            const rect = button.getBoundingClientRect();
                            const y = rect.top + rect.height / 2;
                            const points = [
                                rect.left + 1,
                                rect.left + rect.width / 2,
                                rect.right - 1,
                            ];
                            return points.every((x) =>
                                button.contains(button.ownerDocument.elementFromPoint(x, y)),
                            );
                        }),
                    )
                    .toBe(true);
                expect(await page.evaluate(() => window.scrollY)).toBe(top);
            }
        }
    });
}

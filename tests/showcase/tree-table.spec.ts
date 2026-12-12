import { expect, test } from '@playwright/test';

/**
 * Checks a single tab stop, ARIA relationships, and mirrored RTL expansion controls on the public
 * Tree page.
 */
test('Tree preserves focus and selection during keyboard expansion', async ({ page }) => {
    await page.goto('/components/tree');
    const tree = page.getByRole('tree', { name: 'Project files', exact: true });
    await tree.getByText('Guides', { exact: true }).click();
    await expect(tree).toBeFocused();
    const guides = tree.getByRole('treeitem', { name: 'Guides' });
    await expect(guides).toHaveAttribute('aria-selected', 'true');
    await tree.press('ArrowRight');
    await expect(guides).toHaveAttribute('aria-expanded', 'true');
    await tree.press('ArrowRight');
    const forms = tree.getByRole('treeitem', { name: 'Forms' });
    await expect(forms).toBeVisible();
    const active = await forms.getAttribute('id');
    expect(active).toBeTruthy();
    await expect(tree).toHaveAttribute('aria-activedescendant', active ?? '');
    await tree.press('ArrowLeft');
    await tree.press('ArrowLeft');
    await expect(forms).toHaveCount(0);
    await expect(tree).toBeFocused();

    await page.getByText('Compact, right to left', { exact: true }).click();
    const rtl = page.getByRole('tree', { name: 'Project files, right to left' });
    await rtl.getByText('Guides', { exact: true }).click();
    await rtl.press('ArrowLeft');
    await expect(rtl.getByRole('treeitem', { name: 'Forms' })).toBeVisible();
});

/**
 * Compares the visible window and selection controls with the logical rows. On narrow screens
 * horizontal scrolling must stay inside the table.
 */
test('Data Table virtualizes 5,000 rows and returns to the start after filtering', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/components/data-table');
    const table = page.getByRole('table', { name: 'Documents' });
    const panel = page.locator('ui-data-table').filter({ has: table });
    await expect(table).toBeVisible();
    await table.getByRole('checkbox', { name: 'Select row 1', exact: true }).check();
    await expect(page.getByText('1 selected', { exact: true })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Virtual scrolling' }).check();
    await expect(table).toHaveAttribute('aria-rowcount', '5001');
    const viewport = panel.locator('ui-table-container');
    const width = await viewport.evaluate((node) => ({
        inside: node.scrollWidth > node.clientWidth,
        outside:
            node.ownerDocument.documentElement.scrollWidth -
            node.ownerDocument.documentElement.clientWidth,
    }));
    expect(width).toEqual({ inside: true, outside: 0 });
    await viewport.evaluate((node) => {
        node.scrollTop = node.scrollHeight;
    });
    await expect(table.getByText('Document 5000', { exact: true })).toBeVisible();
    await expect(table.locator('[data-row-key="5000"]')).toHaveAttribute('aria-rowindex', '5001');
    expect(await table.locator('[data-row-key]').count()).toBeLessThan(25);
    await panel.getByRole('searchbox', { name: 'Search documents' }).fill('Document 5000');
    await expect(table.locator('[data-row-key]')).toHaveCount(1);
    await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBe(0);
    await panel.getByRole('searchbox', { name: 'Search documents' }).clear();
    await expect(table.getByRole('checkbox', { name: 'Select row 1', exact: true })).toBeChecked();
});

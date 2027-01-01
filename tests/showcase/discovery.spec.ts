import { expect, test } from '@playwright/test';
import { NEW_FAMILIES } from '../../apps/app/src/app/demo/catalog';

for (const [term, title] of [
    ['tree', 'Tree'],
    ['button[uiButton]', 'Button'],
] as const) {
    /**
     * The requested family should outrank description matches in other sections, including when
     * the query is an Angular template selector.
     */
    test(`the catalog ranks an exact match for ${term} first`, async ({ page }) => {
        await page.goto('/components');
        await page.getByRole('searchbox', { name: 'Filter components' }).fill(term);
        await expect(page.locator('.catalog-link').first()).toHaveText(title);
        await page.getByRole('button', { name: 'Search documentation' }).click();
        await page.getByRole('combobox', { name: 'Search documentation' }).fill(term);
        await expect(page.getByRole('option').first()).toHaveAccessibleName(title);
    });
}

/**
 * Counts mounted cards and navigates to a distant section. A direct link must still expose all of
 * the content.
 */
test('the long Forms page mounts examples as the user scrolls', async ({ page }) => {
    await page.goto('/forms');
    await expect(page.locator('iex-file-picker-detailed-examples')).toHaveCount(1);
    expect(await page.locator('.example-grid iex-example-card').count()).toBeLessThan(12);
    await expect(page.locator('iex-calendar-detailed-examples')).toHaveCount(0);
    await page.locator('[data-example-pending="calendar"]').scrollIntoViewIfNeeded();
    await expect(page.locator('iex-calendar-detailed-examples')).toHaveCount(1);
    await page.goto('/forms#date-picker-examples');
    await expect(page.locator('#date-picker-examples')).toBeInViewport();
});

/**
 * A deep link to a later example and a fragment change on the current page must not require
 * loading the other modules in that section.
 */
test('anchor navigation keeps offscreen form cards deferred', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto('/forms#date-picker-examples');
    await expect(page.locator('#date-picker-examples')).toBeInViewport();
    const lastPlaceholder = page.locator('[data-example-pending="image-cropper"]');
    await expect(lastPlaceholder).toBeAttached();
    await expect(lastPlaceholder).not.toBeInViewport();
    await expect(page.locator('iex-image-cropper-detailed-examples')).toHaveCount(0);

    await page.goto('/forms#input-examples');
    await expect(page.locator('#input-examples')).toBeInViewport();
    await expect(lastPlaceholder).toBeAttached();
    await expect(page.locator('iex-image-cropper-detailed-examples')).toHaveCount(0);
});

/**
 * Checks both ways to open search and verifies focus after the dialog appears asynchronously.
 */
test('Russian queries work in the catalog and global search', async ({ page }) => {
    await page.goto('/components');
    const filter = page.getByRole('searchbox', { name: 'Filter components' });
    await filter.fill('выпадающий список');
    await expect(page.locator('.catalog-link').first()).toHaveText('Select');
    await filter.fill('combobx');
    await expect(page.locator('.catalog-link').first()).toHaveText('Combobox');
    const search = page.getByRole('button', { name: 'Search documentation' });
    await search.click();
    const input = page.getByRole('combobox', { name: 'Search documentation' });
    await expect(input).toBeFocused();
    await input.fill('диапазон дат');
    await expect(page.getByRole('option', { name: 'Range Calendar' })).toBeVisible();
    await input.press('Escape');
    await expect(search).toBeFocused();
    await search.press('Control+k');
    await expect(input).toBeFocused();
    await input.fill('автодополнение');
    await input.press('Enter');
    await expect(page).toHaveURL(/\/components\/combobox$/);
});

/**
 * Dispatch both events in one browser task so Angular cannot render the replacement results
 * between the edit and Enter. The previous selection must not determine the destination.
 */
test('Enter opens the latest search result before the list rerenders', async ({ page }) => {
    await page.goto('/components');
    await page.getByRole('button', { name: 'Search documentation' }).click();
    const input = page.getByRole('combobox', { name: 'Search documentation' });
    await expect(input).toBeFocused();
    await input.fill('диапазон дат');
    await expect(
        page.getByRole('option', { name: 'Range Calendar', selected: true }),
    ).toBeVisible();

    await input.evaluate((field) => {
        if (!(field instanceof HTMLInputElement)) {
            throw new Error('Expected the documentation search input.');
        }
        field.value = 'автодополнение';
        field.dispatchEvent(new InputEvent('input', { bubbles: true }));
        field.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
    });
    await expect(page).toHaveURL(/\/components\/combobox$/);
});

/**
 * Escape restores focus in a microtask. Pressing the shortcut again before the next frame must
 * reopen the dialog with its search field.
 */
test('Ctrl+K reopens search immediately after Escape', async ({ page }) => {
    await page.goto('/components');
    const search = page.getByRole('button', { name: 'Search documentation' });
    await search.click();
    const input = page.getByRole('combobox', { name: 'Search documentation' });
    await expect(input).toBeFocused();
    await input.evaluate(async (field) => {
        const options = { bubbles: true, cancelable: true };
        field.dispatchEvent(new KeyboardEvent('keydown', { ...options, key: 'Escape' }));
        await Promise.resolve();
        document.activeElement?.dispatchEvent(
            new KeyboardEvent('keydown', { ...options, key: 'k', ctrlKey: true }),
        );
        await new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
        );
    });
    await expect(search).toHaveAttribute('aria-expanded', 'true');
    await expect(input).toBeFocused();
    await input.press('Escape');
    await expect(search).toBeFocused();
    await expect(search).toHaveAttribute('aria-expanded', 'false');
});

/**
 * Playground settings belong to the current family. Following a recommendation must clear the
 * previous width and direction constraints.
 */
test('the card lists installation contents and provides independent preview settings', async ({
    page,
}) => {
    await page.goto('/components/button');
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    await expect(preview).toBeVisible();
    await page.getByRole('button', { name: 'Compact preview' }).click();
    await page.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expect(preview.locator('[data-preview-viewport]')).toHaveAttribute('dir', 'rtl');
    const width = await preview
        .locator('[data-preview-viewport]')
        .evaluate((node) => node.getBoundingClientRect().width);
    expect(width).toBeLessThanOrEqual(360);
    await page.getByText('Installation details', { exact: true }).click();
    const details = page.getByRole('group', { name: 'Installation details' });
    await expect(details).toContainText('utils');
    await expect(details).toContainText('Source files');
    await page
        .getByRole('navigation', { name: 'Related components' })
        .getByRole('link', { name: 'Button Group' })
        .click();
    await expect(page).toHaveURL(/\/components\/button-group$/);
    await expect(page.getByRole('button', { name: 'Compact preview' })).toHaveAttribute(
        'aria-pressed',
        'false',
    );
    await expect(page.getByRole('button', { name: 'Right-to-left preview' })).toHaveAttribute(
        'aria-pressed',
        'false',
    );
});

/**
 * New family cards and navigation badges must point to the same pages without duplicating names
 * and routes in templates.
 */
test('new components are available from the catalog and sidebar', async ({ page }) => {
    await page.goto('/components');
    const expected = Array.from(NEW_FAMILIES, (name) => '/components/' + name).sort();
    const links = page.locator('#new-components a');
    const sidebar = page.getByRole('navigation', { name: 'Documentation and components' });
    const marked = sidebar.locator('a:has(.navigation-new)');
    await expect(links).toHaveCount(expected.length);
    await expect(sidebar.locator('.navigation-new')).toHaveCount(expected.length);
    for (const group of [links, marked]) {
        const paths = await group.evaluateAll((items) =>
            items.map((link) => link.getAttribute('href')).sort(),
        );
        for (const path of paths) expect(path).toMatch(/^\/components\/[a-z-]+$/);
        expect(paths).toEqual(expected);
    }
    await expect(links.filter({ hasText: 'App Shell' })).toHaveAttribute(
        'href',
        '/components/app-shell',
    );
    await links.filter({ hasText: 'Data Table' }).click();
    await expect(page).toHaveURL(/\/components\/data-table$/);
});

/**
 * Highlighting the first item in a nested Command used to scroll the entire page to an example the
 * user had not opened.
 */
test('a nested Command preserves page position on load', async ({ page }) => {
    await page.goto('/components/input');
    await expect(page.locator('#input-examples ui-command-item').first()).toBeAttached();
    await expect(page.locator('main h1').first()).toBeInViewport();
    await expect(page.locator('main')).toHaveJSProperty('scrollTop', 0);
});

/**
 * Accounts for the measured heights of the first two cards. The second placeholder must reserve
 * space until its module loads without starting the expensive third example.
 */
test('the initial Forms viewport leaves the offscreen Input example unloaded', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto('/forms');
    await expect(page.locator('#label-examples')).toBeVisible();
    const placeholder = page.locator('[data-example-pending="input"]');
    await expect(placeholder).toBeAttached();
    await expect(placeholder).not.toBeInViewport();
    await placeholder.scrollIntoViewIfNeeded();
    await expect(page.locator('#input-examples')).toBeInViewport();
});

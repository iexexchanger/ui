import { expect, test } from '@playwright/test';

/**
 * Use the installed editors rather than a test-only renderer. A dependent lookup
 * fails once and must keep its parent selection available through a retry.
 */
test('loads a dependent list in a mobile drawer and restores the workspace preference', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/components/dynamic-form#examples');
    const example = page.getByRole('region', { name: 'Delivery preferences' });
    await expect(example).toBeVisible();
    await example.getByRole('combobox', { name: 'Country' }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await drawer.getByRole('option', { name: 'Portugal' }).click();
    await expect(drawer).toBeHidden();
    await expect(example.getByRole('alert')).toContainText('Unable to load data');
    await example.getByRole('button', { name: 'Retry' }).click();
    await example.getByRole('combobox', { name: 'City' }).click();
    await page.getByRole('option', { name: 'Lisbon' }).click();
    await expect(example.getByRole('combobox', { name: 'City' })).toHaveValue('Lisbon');
    await example.getByRole('button', { name: 'Submit' }).click();
    const confirmation = example.getByText('Delivery details checked.');
    await expect(confirmation).toBeVisible();
    await example.getByRole('textbox', { name: 'Notes' }).fill('Side entrance');
    await expect(confirmation).toBeHidden();
    const compact = example.getByRole('button', { name: 'Compact layout' });
    await compact.click();
    await example.getByRole('button', { name: 'Reset delivery' }).click();
    await expect(example.getByRole('textbox', { name: 'Notes' })).toHaveValue('Ring the bell');
    await expect(example.getByRole('combobox', { name: 'Country' })).not.toContainText('Portugal');
    await expect(compact).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(compact).toHaveAttribute('aria-pressed', 'true');
    await expect(example.getByRole('combobox', { name: 'Country' })).not.toContainText('Portugal');
    await example.getByRole('button', { name: 'Reset layout' }).click();
    await expect(compact).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
    );
});

/**
 * Native reset must also restore unchanged controls that Angular would normally skip.
 * Select a real file and check both the live control and the browser payload.
 */
test('resets unchanged notes and a local file without losing the file on a model echo', async ({
    page,
}) => {
    await page.goto('/components/dynamic-form#examples');
    const example = page.getByRole('region', { name: 'Delivery preferences' });
    const attachment = example.getByLabel('Attachment (local only)');
    await attachment.setInputFiles({
        name: 'draft.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('example'),
    });
    await expect(attachment).toHaveValue(/draft\.txt$/u);
    await example.getByRole('button', { name: 'Reset delivery' }).click();
    await expect(attachment).toHaveValue('');
    const notes = example.getByRole('textbox', { name: 'Notes' });
    await expect(notes).toHaveValue('Ring the bell');
    expect(
        await example.locator('form').evaluate((element) => {
            if (!(element instanceof HTMLFormElement)) throw new Error('Expected a delivery form.');
            const data = new FormData(element);
            const file = data.get('attachment');
            return [data.get('notes'), file instanceof File ? file.name : null];
        }),
    ).toEqual(['Ring the bell', '']);
});

/**
 * Failed continuations leave the previous entries visible and retry the same page.
 */
test('keeps successful rows on a failed continuation and retries once', async ({ page }) => {
    await page.goto('/components/load-more#examples');
    const list = page.getByRole('region', { name: 'Resource pages' });
    await expect(list.getByText('Helsinki')).toBeVisible();
    await list.getByRole('button', { name: 'Load more' }).click();
    await expect(list.getByRole('alert')).toContainText('Unable to load data');
    await expect(list.getByText('Helsinki')).toBeVisible();
    await list.getByRole('button', { name: 'Retry' }).click();
    await expect(list.getByText('Stockholm')).toHaveCount(1);
    await expect(list.getByRole('alert')).toHaveCount(0);
});

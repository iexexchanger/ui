import { expect, test } from '@playwright/test';

/**
 * The draft belongs to the open example. Check field limits, editing, deletion, and focus after
 * mode changes.
 */
test('Quick note saves nonempty notes and restores focus after deletion', async ({ page }) => {
    await page.goto('/create');
    const notes = page.locator('iex-sample-notes');
    const draft = notes.getByRole('textbox', { name: 'Quick note' });
    const save = notes.getByRole('button', { name: 'Save note' });
    await expect(draft).toBeVisible();
    await draft.fill('  ');
    await expect(save).toBeDisabled();
    await draft.fill('A'.repeat(141));
    await expect(draft).toHaveValue('A'.repeat(140));
    await expect(notes.getByText('140 / 140')).toBeVisible();
    await draft.fill('Check contrast');
    await save.press('Enter');
    const add = notes.getByRole('button', { name: 'New note' });
    await expect(add).toBeFocused();
    await expect(notes.getByText('Check contrast')).toBeVisible();
    await notes.getByRole('button', { name: 'Edit note 1' }).press('Enter');
    await expect(draft).toBeFocused();
    await expect(draft).toHaveValue('Check contrast');
    await draft.fill('Check focus');
    await notes.getByRole('button', { name: 'Update note' }).press('Enter');
    await expect(notes.getByRole('listitem')).toHaveCount(1);
    await expect(notes.getByText('Check focus')).toBeVisible();
    await add.press('Enter');
    await expect(draft).toBeFocused();
    await draft.fill('Confirm spacing');
    await save.press('Enter');
    await expect(notes.getByRole('listitem')).toHaveCount(2);
    await notes.getByRole('button', { name: 'Delete note 1' }).press('Enter');
    await expect(notes.getByText('Confirm spacing')).toBeVisible();
    await notes.getByRole('button', { name: 'Delete note 2' }).press('Enter');
    await expect(draft).toBeFocused();
    await expect(draft).toHaveValue('');
});

/**
 * The built-in list filters only the activity feed. A draft survives filtering but never appears
 * in the URL or after a reload.
 */
test('Recent activity filters events independently of the draft and theme', async ({ page }) => {
    await page.goto('/create?base=native');
    const activity = page.locator('iex-sample-activity');
    const filter = activity.getByRole('combobox', { name: 'Activity filter' });
    await expect(filter).toBeVisible();
    const draft = page.locator('iex-sample-notes').getByRole('textbox', { name: 'Quick note' });
    await draft.fill('Local draft');
    await expect(activity.getByRole('listitem')).toHaveCount(4);
    await filter.selectOption('Mine');
    await expect(activity.getByRole('listitem')).toHaveCount(2);
    await expect(activity.getByText('You', { exact: true })).toHaveCount(2);
    await page.getByRole('button', { name: 'Dark preview' }).click();
    await expect(filter).toHaveValue('Mine');
    await expect(draft).toHaveValue('Local draft');
    await filter.selectOption('All');
    await expect(activity.getByRole('listitem')).toHaveCount(4);
    expect(page.url()).not.toContain('Local');
    await page.reload();
    await expect(draft).toHaveValue('');
});

/**
 * Long text must wrap inside the card on narrow screens. Also check the standard iEX UI list in
 * dark mode and RTL.
 */
test('Quick note and Recent activity fit a 320 px mobile screen in RTL', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/create?dir=rtl&mode=dark');
    const activity = page.locator('iex-sample-activity');
    const notes = page.locator('iex-sample-notes');
    await expect(activity.getByRole('heading', { name: 'Recent activity' })).toBeVisible();
    await activity.getByRole('combobox', { name: 'Activity filter' }).click();
    await page.getByRole('option', { name: 'Mine', exact: true }).click();
    await expect(activity.getByRole('listitem')).toHaveCount(2);
    await notes.getByRole('textbox', { name: 'Quick note' }).fill('X'.repeat(140));
    await notes.getByRole('button', { name: 'Save note' }).click();
    await expect(notes.getByText('X'.repeat(140))).toBeVisible();
    for (const sample of [activity, notes]) {
        await expect(sample).toHaveCSS('direction', 'rtl');
        expect(await sample.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
            1,
        );
    }
});

/**
 * Opening an earlier note preserves the new draft. Canceling an edit restores the original note.
 * The card keeps its size when the grid switches between three and four columns.
 */
test('the Quick note list and draft fit in one Dashboard row', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/create');
    const notes = page.locator('iex-sample-notes');
    const activity = page.locator('iex-sample-activity');
    const draft = notes.getByRole('textbox', { name: 'Quick note' });
    await draft.fill('Save for later');
    await notes.getByRole('button', { name: 'Save note' }).click();
    await notes.getByRole('button', { name: 'New note' }).click();
    await draft.fill('Not ready yet');
    await notes.getByRole('button', { name: 'Saved (1)' }).click();
    await notes.getByRole('button', { name: 'Edit note 1' }).click();
    await draft.fill('Discard me');
    await notes.getByRole('button', { name: 'Cancel' }).click();
    await expect(notes.getByText('Save for later')).toBeVisible();
    await notes.getByRole('button', { name: 'Resume draft' }).click();
    await expect(draft).toHaveValue('Not ready yet');
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 1366, height: 768 },
    ]) {
        await page.setViewportSize(viewport);
        await page.evaluate(() => document.fonts.ready);
        for (const sample of [notes, activity]) {
            const card = page.getByRole('article').filter({ has: sample });
            const height = await card.evaluate((el) => el.getBoundingClientRect().height);
            expect.soft(height).toBeGreaterThanOrEqual(310);
            expect.soft(height).toBeLessThanOrEqual(340);
        }
    }
});

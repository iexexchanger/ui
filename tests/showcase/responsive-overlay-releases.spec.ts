import { expect, test } from '@playwright/test';

/**
 * Checks each row with multiple input methods. The button must announce its state, open only its
 * own notes, and keep keyboard focus after a second activation.
 */
test('the release list opens notes by click, Enter, and Space', async ({ page }) => {
    await page.goto('/components/responsive-overlay');
    const list = page.getByRole('list', { name: 'Matching releases' });
    await expect(list.getByRole('listitem')).toHaveCount(3);
    const spring = list.getByRole('button', { name: 'Spring release' });
    const autumn = list.getByRole('button', { name: 'Autumn release' });
    const patch = list.getByRole('button', { name: 'Accessibility patch' });
    await expect(spring).toHaveAttribute('aria-expanded', 'false');
    await spring.press('Enter');
    await expect(spring).toHaveAttribute('aria-expanded', 'true');
    await expect(list.getByText(/calendar/i)).toBeVisible();
    await expect(autumn).toHaveAttribute('aria-expanded', 'false');
    await spring.press('Space');
    await expect(list.getByText(/calendar/i)).toBeHidden();
    await expect(spring).toBeFocused();
    await autumn.click();
    await expect(list.getByText(/saved views/i)).toBeVisible();
    await patch.click();
    await expect(list.getByText(/keyboard navigation/i)).toBeVisible();
});

/**
 * Both layouts of the same filter keep the draft and apply it with either the button or Enter in
 * the field.
 */
for (const width of [320, 1440]) {
    test(`the release filter applies, preserves, and resets search at ${width} px`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/components/responsive-overlay');
        const trigger = page.getByRole('button', { name: 'Filter releases' });
        const panel = page.getByRole('dialog', { name: 'Filter releases' });
        const search = panel.getByRole('searchbox', { name: 'Release name' });
        const list = page.getByRole('list', { name: 'Matching releases' });
        const title = page.getByRole('heading', { name: 'Releases', exact: true });
        await expect(title).toBeVisible();
        const titleBox = await title.boundingBox();
        const triggerBox = await trigger.boundingBox();
        if (!titleBox || !triggerBox) throw new Error('Filter heading or button not found.');
        expect(titleBox.y + titleBox.height / 2).toBeCloseTo(
            triggerBox.y + triggerBox.height / 2,
            0,
        );
        expect(triggerBox.x + triggerBox.width).toBeLessThanOrEqual(width);
        await trigger.click();
        await expect(panel).toHaveAttribute('aria-modal', String(width < 1024));
        await search.fill('  SPRING  ');
        await panel.getByRole('button', { name: 'Apply filter' }).click();
        await expect(panel).toBeHidden();
        await expect(list.getByRole('listitem')).toHaveCount(1);
        await expect(list).toContainText('Spring release');
        await trigger.click();
        await expect(search).toHaveValue('  SPRING  ');
        await search.fill('Winter');
        await search.press('Enter');
        await expect(panel).toBeHidden();
        await expect(list.getByRole('listitem')).toHaveCount(0);
        await expect(page.getByText(/No matching releases/)).toBeVisible();
        await page.getByRole('button', { name: 'Clear filter' }).click();
        await expect(trigger).toBeFocused();
        await expect(list.getByRole('listitem')).toHaveCount(3);
        await trigger.click();
        await expect(search).toHaveValue('');
    });
}

/**
 * Checks that unfinished input survives crossing the 1024 px breakpoint. Only the filter container
 * changes. Focus and search text must remain intact.
 */
test('an open filter transfers focus and text between Popover and Drawer', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto('/components/responsive-overlay');
    const trigger = page.getByRole('button', { name: 'Filter releases' });
    const panel = page.getByRole('dialog', { name: 'Filter releases' });
    const search = panel.getByRole('searchbox', { name: 'Release name' });
    await trigger.click();
    await expect(panel).toHaveAttribute('aria-modal', 'false');
    await search.fill('Autumn');
    await page.setViewportSize({ width: 320, height: 800 });
    await expect(panel).toHaveAttribute('aria-modal', 'true');
    await expect(search).toHaveValue('Autumn');
    await expect(search).toBeFocused();
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(panel).toHaveAttribute('aria-modal', 'false');
    await expect(search).toHaveValue('Autumn');
    await expect(search).toBeFocused();
    await search.press('Enter');
    await expect(panel).toBeHidden();
    const list = page.getByRole('list', { name: 'Matching releases' });
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await expect(list).toContainText('Autumn release');
});

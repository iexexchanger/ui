import { expect, test } from '@playwright/test';

/**
 * Checks each observation against the card summary. The day label must be accessible without a
 * pointer, including at either end of the series.
 */
test('Activity shows exact weekly values and opens the chart', async ({ page }) => {
    await page.goto('/');
    const activity = page.getByRole('article', { name: 'Activity', exact: true });
    await expect(activity).toBeVisible();
    await expect(activity.getByText('Last 7 days')).toBeVisible();
    await expect(activity.locator('dt')).toHaveText(['Today', 'This week']);
    await expect(activity.locator('dd')).toHaveText(['24,309', '163,821']);
    for (const label of [
        '40K',
        '30K',
        '20K',
        '10K',
        '0',
        'Mon',
        'Tue',
        'Wed',
        'Thu',
        'Fri',
        'Sat',
        'Sun',
    ]) {
        await expect(activity.getByText(label, { exact: true })).toBeVisible();
    }

    const cursor = activity.getByRole('slider', { name: 'Activity by day' });
    const tooltip = activity.getByRole('tooltip');
    await cursor.press('Home');
    let total = 0;
    for (const day of [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
        'Sunday',
    ]) {
        if (day !== 'Monday') await cursor.press('ArrowRight');
        await expect(cursor).toHaveAttribute(
            'aria-valuetext',
            new RegExp('^' + day + ' — [0-9,]+$'),
        );
        const value = await cursor.getAttribute('aria-valuetext');
        const amount = value?.split(' — ')[1] ?? '';
        await expect(tooltip).toContainText(day);
        await expect(tooltip).toContainText(amount);
        total += Number(amount.replaceAll(',', ''));
    }
    expect(total).toBe(163821);
    await expect(cursor).toHaveAttribute('aria-valuetext', 'Sunday — 24,309');
    await cursor.press('Escape');
    await expect(tooltip).toBeHidden();
    await activity.getByRole('link', { name: 'View chart' }).click();
    await expect(page).toHaveURL(/\/components\/chart#preview$/);
    await expect(
        page.locator('#preview').getByRole('slider', { name: 'Weekly visits' }),
    ).toBeVisible();
});

/**
 * Select a midweek point by pointer position. Once the pointer leaves, the tooltip must clear the
 * hatching and endpoint labels.
 */
test('Activity responds to hover and fits narrow screens', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    const activity = page.getByRole('article', { name: 'Activity', exact: true });
    await expect(activity).toBeVisible();
    const cursor = activity.getByRole('slider');
    await cursor.hover();
    await expect(activity.getByRole('tooltip')).toContainText('Thursday');
    await expect(cursor).toHaveAttribute('aria-valuetext', 'Thursday — 18,385');
    await activity.getByRole('heading', { name: 'Activity' }).hover();
    await expect(activity.getByRole('tooltip')).toBeHidden();
    expect(await activity.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
});

test.describe('Activity on a touchscreen', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    /**
     * A brief tap should leave the value visible long enough to read without holding a finger over
     * the point. The next tap changes the selection.
     */
    test('shows the date and value after a tap', async ({ page }) => {
        await page.goto('/');
        const activity = page.getByRole('article', { name: 'Activity', exact: true });
        await expect(activity).toBeVisible();
        const cursor = activity.getByRole('slider');
        await cursor.tap({ position: { x: 3, y: 20 } });
        await expect(activity.getByRole('tooltip')).toContainText('Monday');
        await expect(cursor).toHaveAttribute('aria-valuetext', 'Monday — 12,978');
        await cursor.tap();
        await expect(activity.getByRole('tooltip')).toContainText('Thursday');
    });
});

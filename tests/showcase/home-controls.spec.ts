import { expect, test } from '@playwright/test';

/**
 * Compares available width with the content of a field or card. A positive difference gives the
 * number of pixels hidden without scrolling.
 */
function horizontalOverflow(element: Element): number {
    return element.scrollWidth - element.clientWidth;
}

/**
 * Checks two-way updates. Editing the field or using its buttons moves the slider. At each limit
 * only the unavailable step should be disabled.
 */
test('seat count stays in sync with the slider, keyboard, and step buttons', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    const controls = page.getByRole('region', { name: 'Live component examples' });
    await expect(controls.getByRole('heading', { name: 'Controls' })).toBeVisible();
    const slider = controls.getByRole('slider', { name: 'Seats' });
    const seats = controls.getByRole('spinbutton', { name: 'Seats' });
    await expect(slider).toHaveValue('12');
    await expect(seats).toHaveValue('12');
    await slider.press('End');
    await expect(seats).toHaveValue('24');
    const increment = controls.getByRole('button', { name: 'Add', exact: true });
    await expect(increment).toBeDisabled();
    await seats.press('ArrowDown');
    await expect(slider).toHaveValue('23');
    await slider.press('Home');
    await expect(seats).toHaveValue('0');
    await expect(controls.getByRole('button', { name: 'Remove a seat' })).toBeDisabled();
    await increment.click();
    await expect(slider).toHaveValue('1');
    await seats.fill('8');
    await expect(slider).toHaveValue('8');
    await seats.fill('26');
    await seats.press('Tab');
    await expect(seats).toHaveValue('24');
    await expect(slider).toHaveValue('24');
});

/**
 * Menu selection, filtering, and keyboard confirmation use live lists. Clicking a setting label
 * must update only its associated control.
 */
test('users can choose a plan, find a section, and change subscription settings in the card', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    const controls = page.getByRole('region', { name: 'Live component examples' });
    const plan = controls.getByRole('combobox', { name: 'Choose a plan' });
    await plan.click();
    await page.getByRole('option', { name: 'Team', exact: true }).click();
    await expect(plan).toContainText('Team');
    const category = controls.getByRole('combobox', { name: 'Search example categories' });
    await category.fill('Data');
    await expect(page.getByRole('option', { name: 'Data Display' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Overlays' })).toBeHidden();
    await category.press('Enter');
    await expect(category).toHaveValue('Data Display');

    const alerts = controls.getByRole('switch', { name: 'Notifications', exact: true });
    await expect(alerts).toBeChecked();
    await controls.getByText('Notifications', { exact: true }).click();
    await expect(alerts).not.toBeChecked();
    const subscription = controls.getByRole('checkbox', { name: 'Subscription', exact: true });
    await expect(subscription).toBeChecked();
    await controls.getByText('Subscription', { exact: true }).click();
    await expect(subscription).not.toBeChecked();
    await controls.getByRole('radio', { name: 'Monthly' }).press('ArrowRight');
    await expect(controls.getByRole('radio', { name: 'Yearly' })).toBeChecked();
});

/**
 * Header actions stay available on compact screens. Closing the editor must restore focus to the
 * same button even after the page scrolls.
 */
test('favorite and edit buttons remain accessible on narrow screens', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/');
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    const controls = page.locator('iex-home-controls');
    const favorite = controls.getByRole('button', { name: 'Favorite' });
    await favorite.click();
    await expect(favorite).toHaveAttribute('aria-pressed', 'true');
    const edit = controls.getByRole('button', { name: 'Edit' });
    await edit.click();
    const dialog = page.getByRole('dialog', { name: 'Make it your own' });
    await dialog.getByRole('textbox', { name: 'Your name in this example' }).fill('Alex');
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();
    await expect(edit).toBeFocused();
});

/**
 * Measures fields even inside a card with overflow-hidden. Both capacity digits should be readable
 * without moving the caret.
 */
test('column labels align and both seat count digits fit at different widths', async ({
    page,
}) => {
    await page.goto('/');
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    const controls = page.locator('iex-home-controls');
    const seats = controls.getByRole('spinbutton', { name: 'Seats' });
    const card = controls.locator('[data-slot="card"]');
    await expect(seats).toBeVisible();
    for (const width of [320, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await seats.press('End');
        await expect(seats).toHaveValue('24');
        await seats.press('Tab');
        expect.soft(await seats.evaluate(horizontalOverflow)).toBeLessThanOrEqual(1);
        expect.soft(await card.evaluate(horizontalOverflow)).toBeLessThanOrEqual(1);
        const positions = await controls.locator('.preferences label').evaluateAll(
            /**
             * Reads the rendered label coordinates for both rows.
             */
            (labels) => labels.map((label) => label.getBoundingClientRect().left),
        );
        expect(positions).toHaveLength(4);
        const [notifications, subscription, monthly, yearly] = positions;
        expect.soft(notifications).toBeCloseTo(monthly, 0);
        expect.soft(subscription).toBeCloseTo(yearly, 0);
    }
});

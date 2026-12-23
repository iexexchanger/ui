import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseOption } from '../helpers/ui-actions';

/**
 * Opens the Collapsible docs and waits for the order example to become interactive. Other examples
 * should remain independent in the Examples section.
 *
 * @param page The browser tab showing the showcase.
 * @returns The first example, excluding elements from later documentation sections.
 */
async function openOrder(page: Page): Promise<Locator> {
    await page.goto('/components/collapsible');
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    await expect(preview.getByText('Order #4189')).toBeVisible();
    return preview;
}

test('Collapsible shows one order in the initial viewport and preserves its state in RTL', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const preview = await openOrder(page);
    await expect(preview.locator('ui-collapsible')).toHaveCount(1, { timeout: 2500 });
    const trigger = preview.getByRole('button', { name: 'Toggle details' });
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(preview.getByText('Shipped')).toBeVisible();
    await trigger.press('Enter');
    const panel = preview.locator('ui-collapsible-content');
    await expect(panel).toBeVisible();
    await expect(trigger).toHaveAttribute(
        'aria-controls',
        await panel.evaluate((element) => element.id),
    );
    await expect(preview.getByText('100 Market St, San Francisco')).toBeVisible();
    await expect(preview.getByText('2x Studio Headphones')).toBeVisible();
    await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expect(panel).toHaveCSS('direction', 'rtl');
    expect(
        await preview.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(1);
    await trigger.press('Space');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
});

test('Collapsible retains four radius settings and restores focus from a nested panel', async ({
    page,
}) => {
    await openOrder(page);
    const examples = page.locator('#examples');
    const product = examples.getByRole('button', { name: 'Product details' });
    await expect(product).toBeVisible({ timeout: 2500 });
    await product.click();
    const more = examples.getByRole('button', { name: 'Learn More' });
    await more.click();
    await expect(examples.getByText('Up to 30 hours of battery life.')).toBeVisible();
    await more.focus();
    await product.evaluate((button: HTMLButtonElement) => button.click());
    await expect(product).toBeFocused();
    await expect(more).toBeHidden();

    const settings = examples.getByRole('button', { name: 'Custom corner radius' });
    const fields = examples.getByRole('spinbutton');
    await expect(fields).toHaveCount(2);
    await settings.click();
    await expect(fields).toHaveCount(4);
    const lower = examples.getByRole('spinbutton', { name: 'Bottom left' });
    await lower.fill('12');
    await settings.click();
    await expect(fields).toHaveCount(2);
    await settings.click();
    await expect(lower).toHaveValue('12');
});

test('Collapsible opens folders independently and preserves the selected file in Outline', async ({
    page,
}) => {
    await openOrder(page);
    const tree = page.locator('#examples [data-example="collapsible-tree"]');
    await expect(tree).toBeVisible({ timeout: 2500 });
    const components = tree.getByRole('button', { name: 'components', exact: true });
    const ui = tree.getByRole('button', { name: 'ui', exact: true });
    await components.click();
    await ui.click();
    const file = tree.getByRole('button', { name: 'button.component.ts', exact: true });
    await file.click();
    await components.click();
    await expect(file).toBeHidden();
    await components.click();
    await expect(ui).toHaveAttribute('aria-expanded', 'true');
    await expect(file).toBeVisible();
    await tree.getByRole('tab', { name: 'Outline' }).click();
    await expect(tree.getByText('UiButtonComponent', { exact: true })).toBeVisible();
    await tree.getByRole('tab', { name: 'Explorer' }).click();
    await expect(file).toHaveAttribute('aria-pressed', 'true');
});

test('Collapsible switches the local order language without collapsing or overflowing', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openOrder(page);
    const examples = page.locator('#examples');
    const language = examples.getByRole('combobox', { name: 'Order language' });
    await expect(language).toBeVisible({ timeout: 2500 });
    const order = examples.locator('[data-example="collapsible-order"]');
    await expect(order).toHaveCSS('direction', 'rtl');
    await order.getByRole('button').click();
    await expect(order.getByText('عنوان الشحن')).toBeVisible();
    await chooseOption(page, language, 'עברית');
    await expect(order.getByText('כתובת משלוח')).toBeVisible();
    await chooseOption(page, language, 'English');
    await expect(order).toHaveCSS('direction', 'ltr');
    await expect(order.getByText('Shipping address')).toBeVisible();
    expect(
        await examples.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(1);
});

/**
 * Measure both states in RTL. A click can finish before Angular updates the preview
 * direction, which would compare the closed LTR layout with the expanded RTL layout.
 */
test('Collapsible keeps the order button in place on expansion and preserves address digit order in RTL', async ({
    page,
}): Promise<void> => {
    const preview = await openOrder(page);
    const button = preview.getByRole('button', { name: 'Toggle details' });
    await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expect(preview.locator('ui-collapsible')).toHaveCSS('direction', 'rtl');
    const closed = await button.boundingBox();
    expect(closed).not.toBeNull();
    await button.click();
    const address = preview.getByText('100 Market St, San Francisco', { exact: true });
    await expect(address).toBeVisible();
    await expect(preview.locator('ui-collapsible')).toHaveCSS('direction', 'rtl');
    const opened = await button.boundingBox();
    expect.soft(opened).toEqual(closed);
    await expect(address).toHaveCSS('direction', 'ltr', { timeout: 2000 });
    await expect(preview.getByRole('heading', { name: 'Order #4189' })).toHaveCSS(
        'direction',
        'ltr',
        { timeout: 2000 },
    );
});

test('Collapsible respects reduced motion, search, and canceled close requests', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openOrder(page);
    const examples = page.locator('#examples');
    const animated = examples.locator('[data-example="collapsible-animated"]');
    const button = animated.getByRole('button', { name: 'Animated disclosure' });
    const panel = animated.locator('ui-collapsible-content');
    await button.click();
    await expect(panel).toBeVisible();
    await expect(panel).toHaveCSS('transition-duration', '0s');
    await animated.getByRole('button', { name: 'Add row' }).click();
    await expect(animated.getByText('Additional row 1')).toBeVisible();
    await button.click();
    await expect(panel).toBeHidden();

    const archived = examples.locator('ui-collapsible-content[hidden="until-found"]');
    await archived.dispatchEvent('beforematch', { bubbles: true });
    await expect(examples.getByText('Azure orbit is the archived project.')).toBeVisible();
    await expect(examples.getByRole('button', { name: 'Archived record' })).toHaveAttribute(
        'aria-expanded',
        'true',
    );

    const disabled = examples.getByRole('button', { name: 'Disabled disclosure' });
    await disabled.focus();
    await expect(disabled).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(disabled).toHaveAttribute('aria-disabled', 'true');
    await expect(disabled).toHaveAttribute('aria-expanded', 'false');
    const guarded = examples.getByRole('button', { name: 'Protected disclosure' });
    await guarded.click();
    const lock = examples.getByRole('button', { name: 'Prevent closing' });
    await lock.click();
    await guarded.click();
    await expect(guarded).toHaveAttribute('aria-expanded', 'true');
    await expect(
        examples.getByText('Closing prevented. Disable the lock to continue.'),
    ).toBeVisible();
    await lock.click();
    await guarded.click();
    await expect(guarded).toHaveAttribute('aria-expanded', 'false');
});

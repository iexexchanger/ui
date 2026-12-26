import { expect, test } from '@playwright/test';

/**
 * Checks that the palette updates the fields, HSL converts to RGB, and opacity is preserved. All
 * interactions use accessible roles.
 */
test('Color Picker keeps the palette, HSL, and opacity in sync', async ({ page }) => {
    await page.goto('/components/color-picker');
    const preview = page.locator('#preview');
    const palette = preview.getByRole('group', { name: 'Color swatches' });
    await expect(palette).toBeVisible();
    const swatch = palette.getByRole('button', { name: '#2563ebff', exact: true });
    await swatch.click();
    await expect(swatch).toHaveAttribute('aria-pressed', 'true');
    const hex = preview.getByRole('textbox', { name: 'Hex color' });
    await expect(hex).toHaveValue('#2563ebff');
    const format = preview.getByRole('combobox', { name: 'Color format' });
    await format.selectOption('hsl');
    const hue = preview.getByRole('spinbutton', { name: 'Hue', exact: true });
    await hue.fill('120');
    await hue.press('Enter');
    await expect(hue).toHaveValue('120');
    await format.selectOption('rgb');
    await expect(preview.getByRole('spinbutton', { name: 'Red' })).toHaveValue('37');
    await expect(preview.getByRole('spinbutton', { name: 'Green' })).toHaveValue('235');
    await expect(preview.getByRole('spinbutton', { name: 'Blue' })).toHaveValue('37');
    await format.selectOption('hex');
    await expect(hex).toHaveValue('#25eb25ff');
    await preview.getByRole('slider', { name: 'Opacity' }).press('Home');
    await expect(hex).toHaveValue('#25eb2500');
});

/**
 * Drags the pointer past the bottom edge. Movement after release must leave the selection
 * unchanged, and an arrow key must adjust brightness again.
 */
test('Color Picker ends a drag outside the selection area', async ({ page }) => {
    await page.goto('/components/color-picker');
    const preview = page.locator('#preview');
    const area = preview.getByRole('slider', { name: 'Saturation and brightness' });
    await expect(area).toBeVisible();
    await area.scrollIntoViewIfNeeded();
    const box = await area.boundingBox();
    if (!box) throw new Error('The color selection area has no dimensions.');
    const hex = preview.getByRole('textbox', { name: 'Hex color' });
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width + 12, box.y + box.height + 12);
    await page.mouse.up();
    await expect(hex).toHaveValue('#000000cc');
    await page.mouse.move(box.x + 2, box.y + 2);
    await expect(hex).toHaveValue('#000000cc');
    await area.press('ArrowUp');
    await expect(hex).not.toHaveValue('#000000cc');
    await expect(hex).toHaveValue(/^#[a-f0-9]{6}cc$/);
});

/**
 * Checks how each mode affects the accessible field. Returning to edit mode preserves the previous
 * color. The native Signal Forms example works independently.
 */
test('Color Picker distinguishes read-only, disabled, and native fields', async ({ page }) => {
    await page.goto('/components/color-picker');
    const preview = page.locator('#preview');
    const mode = preview.getByRole('group', { name: 'Picker state' });
    await expect(mode).toBeVisible();
    const hex = preview.getByRole('textbox', { name: 'Hex color' });
    await expect(hex).toBeEditable();
    const original = await hex.inputValue();
    await mode.getByRole('button', { name: 'Read only' }).click();
    await expect(hex).toBeEnabled();
    await expect(hex).not.toBeEditable();
    await mode.getByRole('button', { name: 'Disabled' }).click();
    await expect(hex).toBeDisabled();
    const native = preview.getByLabel('Accent color', { exact: true });
    await native.fill('#ff5511');
    await expect(preview.getByRole('status')).toHaveText('#ff5511');
    await mode.getByRole('button', { name: 'Editable' }).click();
    await expect(hex).toBeEditable();
    await expect(hex).toHaveValue(original);
});

/**
 * The panel must fit a narrow RTL viewport. The first Escape discards an incomplete edit. The
 * second closes the panel and returns focus to the button. The project label keeps the confirmed
 * color.
 */
test('Color Picker applies the label color and handles Escape in stages in RTL', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/components/color-picker');
    const preview = page.locator('#preview');
    await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
    const trigger = preview.getByRole('button', { name: /Change label color/ });
    await expect(trigger).toBeVisible();
    const badge = preview.locator('[data-slot="badge"]').filter({ hasText: 'Design' });
    const initialTint = await badge.evaluate(
        /**
         * Reads the initial shade in the current theme and color space.
         * @param element The project label beside the palette trigger.
         */
        (element) => getComputedStyle(element).backgroundColor,
    );
    await trigger.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Label color' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('direction', 'rtl');
    const bounds = await dialog.boundingBox();
    if (!bounds) throw new Error('Could not measure the color picker panel.');
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
    const hex = dialog.getByRole('textbox', { name: 'Hex color' });
    await hex.fill('#075985');
    await hex.press('Enter');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    const background = preview.locator('button[aria-label^="Change label color"]');
    await expect(background).toContainText(/#075985/i);
    await expect(trigger).toHaveCount(0);
    await hex.fill('#07');
    await hex.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(hex).toHaveValue('#075985');
    await hex.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toContainText(/#075985/i);
    await expect(badge).not.toHaveCSS('background-color', initialTint);
    await expect(badge.locator('span')).toHaveCSS('background-color', 'rgb(7, 89, 133)');
});

/**
 * In the shared gallery, the card owns the border and padding. The palette gets all remaining
 * width, with more examples available through the guide link.
 */
test('Color Picker reserves space for the palette in the Forms gallery', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/forms#color-picker-examples');
    const card = page.locator('iex-example-slot[name="color-picker"]');
    const panel = card.getByRole('group', { name: 'Project color' });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('slider', { name: 'Opacity' })).toBeVisible();
    await expect(card.getByRole('button', { name: /Change label color/ })).toHaveCount(0);
    const stage = await card.locator('.example-card__preview').boundingBox();
    const area = await panel.boundingBox();
    if (!stage || !area) throw new Error('The palette is not visible in the shared gallery.');
    expect(Math.abs(stage.width - area.width)).toBeLessThanOrEqual(1);
});

/**
 * The system picker returns only RGB. Stubbing the browser API lets us test the pending state and
 * preserve opacity even on engines without a native eyedropper.
 */
test('Color Picker preserves opacity when sampling a screen color', async ({ page }) => {
    await page.addInitScript(
        /**
         * Installs the eyedropper in this test window before Angular starts.
         */
        () => {
            /**
             * Waits for confirmation from the test without reading desktop pixels.
             */
            class ScreenColor {
                /**
                 * @param options Signal that aborts the operation when the palette closes.
                 * @returns A screen color without opacity information.
                 */
                async open(options: { signal: AbortSignal }): Promise<{ sRGBHex: string }> {
                    await new Promise<Event>(
                        /**
                         * Registers a one-time confirmation while selection is active.
                         * @param resolve Resumes selection after the button state has been
                         * checked.
                         */
                        (resolve) => {
                            window.addEventListener('accept-screen-color', resolve, {
                                once: true,
                                signal: options.signal,
                            });
                        },
                    );
                    return { sRGBHex: '#0D9488' };
                }
            }
            Object.defineProperty(window, 'EyeDropper', { value: ScreenColor, configurable: true });
        },
    );
    await page.goto('/components/color-picker');
    const picker = page.getByRole('group', { name: 'Project color' });
    const tool = picker.getByRole('button', { name: 'Pick a color from the screen' });
    await expect(tool).toBeVisible();
    await tool.click();
    await expect(tool).toHaveAttribute('aria-busy', 'true');
    await page.evaluate(
        /**
         * Allows the selected pixel to be returned once the picker is waiting.
         */
        () => window.dispatchEvent(new Event('accept-screen-color')),
    );
    await expect(picker.getByRole('textbox', { name: 'Hex color' })).toHaveValue('#0d9488cc');
    await expect(tool).not.toHaveAttribute('aria-busy', 'true');
    await page.getByRole('button', { name: 'Read only', exact: true }).click();
    await expect(tool).toBeDisabled();
});

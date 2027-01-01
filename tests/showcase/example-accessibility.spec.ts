import { expect, test } from '@playwright/test';
import { rangeAdvance } from '../browser/range-advance';

/**
 * The compact preview and the longer form repeat a field label as a prompt.
 * Check the name exposed to assistive technology in both compositions.
 */
test('Date Picker announces the visible prompt once', async ({ page }) => {
    await page.goto('/components/date-picker');
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    const picker = preview.locator('ui-date-picker button[aria-haspopup="dialog"]');
    await expect(picker).toHaveText('Pick a date');
    await expect(picker).toHaveAccessibleName('Pick a date');
    const birthday = page
        .locator('#examples ui-date-picker button')
        .filter({ hasText: 'Date of birth' });
    await expect(birthday).toHaveAccessibleName('Date of birth');
    await picker.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(picker).toBeFocused();
    await expect(picker).toHaveAccessibleName('Pick a date');
});

/**
 * Check the complete nested example in addition to the standalone verification fixture.
 * All three actions must share the field's row even when only 320 pixels are available.
 */
test('the message composer keeps the attachment, input and send action aligned', async ({
    page,
    browserName,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/components/button-group#examples');
    const row = page.locator('[data-example="bg-input-group"]');
    const input = row.getByRole('textbox');
    await input.fill('رسالة طويلة لاختبار اتجاه النص '.repeat(6));
    for (const direction of ['ltr', 'rtl']) {
        await row.evaluate((element, dir) => element.setAttribute('dir', dir), direction);
        await expect(row.getByRole('button', { name: 'Send message' })).toBeVisible();
        await expect(row.getByRole('button', { name: 'Add attachment' })).toBeVisible();
        // Firefox can finish scrolling to #examples between separate Playwright calls.
        // Read all three viewport positions in the same frame to compare like coordinates.
        const { field, send, add } = await row.evaluate((group) => {
            const inputGroup = group.querySelector('ui-input-group');
            const sendButton = group.querySelector('button[aria-label="Send message"]');
            const attachment = group.querySelector('button[aria-label="Add attachment"]');
            if (!inputGroup || !sendButton || !attachment) {
                throw new Error('The message composer is incomplete.');
            }
            /**
             * Serialize the top edge and dimensions in viewport CSS pixels.
             * DOMRect accessors are not enumerable on the rectangle itself.
             */
            function bounds(control: Element): Pick<DOMRectReadOnly, 'y' | 'width' | 'height'> {
                const { y, width, height } = control.getBoundingClientRect();
                return { y, width, height };
            }
            return {
                field: bounds(inputGroup),
                send: bounds(sendButton),
                add: bounds(attachment),
            };
        });
        for (const action of [send, add]) {
            expect(action.y).toBeCloseTo(field.y, 0);
            expect(action.height).toBeCloseTo(field.height, 0);
            expect(action.width).toBeGreaterThanOrEqual(24);
        }
        expect(
            await row.evaluate((element) => element.scrollWidth - element.clientWidth),
        ).toBeLessThanOrEqual(1);
    }
    // On macOS, Option+Tab includes buttons in WebKit's native focus traversal.
    await input.press(
        browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab',
    );
    await expect(row.getByRole('button', { name: 'Send message' })).toBeFocused();
});

/**
 * Direction is inherited through the portal. Preserve the order of the English delivery
 * ranges without changing the positions of the radio buttons in an RTL layout.
 */
test('the RTL delivery drawer displays start times before end times', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/components/drawer');
    await page.locator('html').evaluate((html) => html.setAttribute('dir', 'rtl'));
    const trigger = page.getByRole('button', { name: 'Choose a delivery time', exact: true });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Choose a delivery time' });
    await expect(dialog).toHaveCSS('direction', 'rtl');
    const slot = dialog.locator('label').filter({ hasText: '17:00' });
    const standard = dialog.locator('label').filter({ hasText: 'Standard delivery' });
    expect(await slot.evaluate(rangeAdvance, ['17:00', '17:15'] as const)).toBeGreaterThan(0);
    expect(await standard.evaluate(rangeAdvance, ['25', '35'] as const)).toBeGreaterThan(0);
    await slot.click();
    await expect(slot.getByRole('radio')).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

/**
 * A marker with only a decorative icon needs a role that can carry an accessible name.
 */
test('the icon-only saved marker provides a named image', async ({ page }) => {
    await page.goto('/components/marker#examples');
    const marker = page.locator('ui-marker[aria-label="Changes saved"]');
    await expect(marker).toBeVisible();
    await expect(marker).toHaveRole('img');
    await expect(marker).toHaveAccessibleName('Changes saved');
});

/**
 * A limit must block repeated activation without dropping keyboard focus on the document.
 * Leaving the control restores native disabled behavior until it becomes available again.
 */
test('Media Gallery keeps focus at the slide and zoom limits', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/components/media-gallery');
    const trigger = page.getByRole('button', { name: 'View logo variants' }).first();
    await trigger.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'View logo variants' });
    const image = dialog.getByRole('img');
    const previous = dialog.getByRole('button', { name: 'Previous', exact: true });
    const next = dialog.getByRole('button', { name: 'Next', exact: true });
    const zoomIn = dialog.getByRole('button', { name: 'Zoom in' });
    const zoomOut = dialog.getByRole('button', { name: 'Zoom out' });
    await expect(previous).toBeDisabled();
    await expect(zoomOut).toBeDisabled();
    await next.press('Enter');
    await expect(next).toBeDisabled();
    await expect(next).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(image).toHaveAccessibleName('iEX UI logotype');
    await previous.press('Space');
    await expect(next).toBeEnabled();
    await expect(previous).toBeDisabled();
    await expect(previous).toBeFocused();
    await page.keyboard.press('Space');
    await expect(image).toHaveAccessibleName('iEX symbol');

    await zoomIn.focus();
    await expect(previous).toHaveJSProperty('disabled', true);
    for (const [control, scale] of [
        [zoomIn, '400%'],
        [zoomOut, '100%'],
    ] as const) {
        await control.focus();
        for (let step = 0; step < 3; step++) {
            await page.keyboard.press('Enter');
        }
        await expect(control).toBeDisabled();
        await expect(control).toBeFocused();
        await page.keyboard.press('Space');
        await expect(image).toHaveAttribute('style', new RegExp(scale));
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
});

/**
 * Only a magnified image needs a tab stop. Test each axis in a fresh viewer so a
 * momentum scroll in one direction cannot absorb the next navigation key.
 */
for (const [key, offset] of [
    ['ArrowRight', 'scrollLeft'],
    ['End', 'scrollTop'],
] as const) {
    test(`Media Gallery lets keyboard users pan a magnified image with ${key}`, async ({
        page,
        browserName,
    }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto('/components/media-gallery');
        const trigger = page.getByRole('button', { name: 'View logo variants' }).first();
        await trigger.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'View logo variants' });
        const close = dialog.getByRole('button', { name: 'Close dialog' });
        const next = dialog.getByRole('button', { name: 'Next', exact: true });
        const zoomIn = dialog.getByRole('button', { name: 'Zoom in' });
        const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
        await close.press(tab);
        await expect(next).toBeFocused();

        await zoomIn.press('Enter');
        const first = dialog.getByRole('region', { name: 'iEX symbol' });
        await expect(first).toBeVisible();
        await close.press(tab);
        await expect(first).toBeFocused();
        // WebKit starts scrolling on its next frame while the arrow key is held.
        await page.keyboard.down(key);
        try {
            await expect
                .poll(() => first.evaluate((area, axis) => area[axis], offset))
                .toBeGreaterThan(0);
        } finally {
            await page.keyboard.up(key);
        }
        await page.keyboard.press(tab);
        await expect(next).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(dialog.getByRole('img', { name: 'iEX UI logotype' })).toBeVisible();
        await expect(dialog.getByRole('region')).toHaveCount(0);

        await zoomIn.press('Enter');
        const second = dialog.getByRole('region', { name: 'iEX UI logotype' });
        await expect(second).toBeVisible();
        await close.press(tab);
        await expect(second).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
    });
}

/**
 * Measure without focusing a button. Moving focus can scroll the full-screen dialog
 * and change the viewport coordinates between measurements.
 *
 * @param button One of the gallery actions.
 * @returns Its top edge in viewport CSS pixels.
 */
function actionTop(button: Element): number {
    return button.getBoundingClientRect().top;
}

/**
 * A wider digit in the slide count must not push one zoom action to another row.
 * Enlarged text can move the pair together below the navigation buttons. Both
 * slide actions should still fit together once the viewer has enough room.
 */
test('Media Gallery keeps zoom actions together and the slide count in reading order', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/components/media-gallery');
    await page.getByRole('button', { name: 'View logo variants' }).click();
    const dialog = page.getByRole('dialog', { name: 'View logo variants' });
    const counter = dialog.locator('output');
    const zoomIn = dialog.getByRole('button', { name: 'Zoom in' });
    const zoomOut = dialog.getByRole('button', { name: 'Zoom out' });
    await expect(counter).toHaveText('1 / 2');
    await page.evaluate(
        /**
         * Compare both slides using the same loaded typeface.
         */
        async (): Promise<void> => {
            await document.fonts.ready;
        },
    );
    const initial = await zoomIn.evaluate(actionTop);
    await dialog.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(counter).toHaveText('2 / 2');
    expect.soft(await zoomIn.evaluate(actionTop)).toBeCloseTo(initial, 0);
    expect.soft(await zoomOut.evaluate(actionTop)).toBeCloseTo(initial, 0);

    await page.locator('html').evaluate(
        /**
         * Apply the reader's settings at the root so the dialog portal inherits them.
         */
        (root: HTMLElement | SVGElement): void => {
            root.setAttribute('dir', 'rtl');
            root.style.fontSize = '200%';
        },
    );
    await dialog.getByRole('button', { name: 'Previous', exact: true }).click();
    await expect(counter).toHaveText('1 / 2');
    await expect(dialog).toHaveCSS('direction', 'rtl');
    expect.soft(await counter.evaluate(rangeAdvance, ['1', '2'] as const)).toBeGreaterThan(0);
    expect.soft(await zoomIn.evaluate(actionTop)).toBeCloseTo(await zoomOut.evaluate(actionTop), 0);
    await zoomIn.click();
    await expect(dialog.getByRole('img')).toHaveAttribute('style', /200%/);
    await zoomOut.click();
    await expect(dialog.getByRole('img')).toHaveAttribute('style', /100%/);

    await page.setViewportSize({ width: 390, height: 844 });
    const previous = dialog.getByRole('button', { name: 'Previous', exact: true });
    const next = dialog.getByRole('button', { name: 'Next', exact: true });
    await expect(previous).toBeInViewport();
    expect(await previous.evaluate(actionTop)).toBeCloseTo(await next.evaluate(actionTop), 0);
});

/**
 * Compare the positions of the digits. A screen reader and a DOM assertion both get
 * the original string even when the browser has painted the total first.
 */
for (const [family, selector, total] of [
    ['onboarding', 'ui-onboarding small', '2'],
    ['questionnaire', 'ui-questionnaire-progress', '4'],
    ['data-table', 'span[role="status"].tabular-nums', '1000'],
] as const) {
    test(`the RTL ${family} counter shows the current value before the total`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto('/components/' + family);
        const region =
            family === 'data-table'
                ? page.getByRole('navigation', { name: 'Documents', exact: true })
                : page.getByRole('region', { name: 'Interactive preview' }).first();
        const counter = region.locator(selector).first();
        await expect(counter).toContainText('1 / ' + total);
        await region.evaluate((node) => node.setAttribute('dir', 'rtl'));
        expect(await counter.evaluate(rangeAdvance, ['1', total] as const)).toBeGreaterThan(0);
    });
}

/**
 * The input and its visible slots must agree on the direction of arrow travel.
 * Use a filled code so a visually reversed sequence is detectable too.
 */
test('the RTL one-time code follows the physical arrow keys', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/components/input-otp');
    const preview = page.getByRole('region', { name: 'Interactive preview' }).first();
    await preview.evaluate((node) => node.setAttribute('dir', 'rtl'));
    const field = preview.locator('ui-input-otp input');
    const slots = preview.locator('ui-input-otp-slot');
    await slots.nth(1).click();
    await expect(field).toHaveJSProperty('selectionStart', 1);
    await page.keyboard.press('ArrowRight');
    await expect(field).toHaveJSProperty('selectionStart', 2);
    const cells = await slots.evaluateAll((nodes) =>
        nodes.map((node) => ({
            left: node.getBoundingClientRect().left,
            text: node.textContent?.trim(),
        })),
    );
    expect.soft(cells[2].left).toBeGreaterThan(cells[1].left);
    const displayed = cells
        .sort((a, b) => a.left - b.left)
        .map((cell) => cell.text)
        .join('');
    await expect(field).toHaveValue(displayed);
    await page.keyboard.press('ArrowLeft');
    await expect(field).toHaveJSProperty('selectionStart', 1);
});

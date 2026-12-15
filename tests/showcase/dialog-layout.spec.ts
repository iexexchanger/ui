import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';

/**
 * Reads visible edges after the panel has finished opening. A missing control should fail
 * the test before a zero-sized box can pass an alignment check.
 *
 * @param element A visible panel or one of its parts.
 * @returns Edges in viewport CSS pixels.
 */
async function edges(element: Locator): Promise<{
    left: number;
    right: number;
    top: number;
    bottom: number;
}> {
    const box = await element.boundingBox();
    if (!box) {
        throw new Error('Expected a visible part of the dialog.');
    }
    return {
        left: box.x,
        right: box.x + box.width,
        top: box.y,
        bottom: box.y + box.height,
    };
}

/**
 * Check the actual portal, including the separation between the form and its actions.
 * The mobile layout should put the primary action above Cancel.
 */
test('Dialog aligns the heading and full-width footer in both reading directions', async ({
    page,
}): Promise<void> => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/dialog');
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    const trigger = preview.locator('iex-dialog-preview button');
    const panel = page.getByRole('dialog', { name: 'Edit profile' });
    const close = panel.getByRole('button', { name: 'Close dialog', exact: true });
    const footer = panel.locator('ui-dialog-footer');
    const heading = panel.getByRole('heading', { name: 'Edit profile', level: 2 });
    for (const mobile of [false, true]) {
        await page.setViewportSize({ width: mobile ? 320 : 1280, height: 720 });
        if (mobile) {
            await page.getByRole('button', { name: 'Toggle theme', exact: true }).click();
            await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
        }
        await trigger.press('Enter');
        await expect(panel).toHaveAttribute('data-state', 'open');
        await expect(panel).toHaveCSS('opacity', '1');
        const backdrop = page.locator('.ui-dialog-overlay');
        await expect(backdrop).toHaveCSS('backdrop-filter', 'blur(4px)');
        await expect(backdrop).toHaveCSS('background-color', 'rgba(0, 0, 0, 0.1)');
        await expect(panel).toHaveCSS('width', mobile ? '288px' : '384px');
        await expect(panel).toHaveCSS('direction', mobile ? 'rtl' : 'ltr');
        await expect(heading).toHaveCSS('font-size', '16px');
        await expect(heading).toHaveCSS('font-weight', '500');
        await expect(heading).toHaveCSS('line-height', '16px');
        await expect(footer).toHaveCSS('border-top-width', '1px');
        await expect(footer).toHaveCSS('padding-bottom', '16px');
        await expect(footer).toHaveCSS('gap', '8px');
        await expect(footer).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        const bounds = await edges(panel);
        const bar = await edges(footer);
        const icon = await edges(close);
        const title = await edges(heading);
        const save = await edges(footer.getByRole('button', { name: 'Save changes' }));
        const cancel = await edges(footer.getByRole('button', { name: 'Cancel' }));
        expect(bar.left).toBe(bounds.left);
        expect(bar.right).toBe(bounds.right);
        expect(bar.bottom).toBe(bounds.bottom);
        expect(icon.top - bounds.top).toBe(8);
        expect(title.top - bounds.top).toBe(16);
        if (mobile) {
            expect(icon.left - bounds.left).toBe(8);
            expect(title.left).toBeGreaterThan(icon.right);
            expect(cancel.top - save.bottom).toBe(8);
            expect(save.left - bounds.left).toBe(16);
        } else {
            expect(bounds.right - icon.right).toBe(8);
            expect(title.right).toBeLessThan(icon.left);
            // Firefox reports fractional button widths and origins with different precision.
            expect(save.left - cancel.right).toBeCloseTo(8, 3);
        }
        expect(bounds.right - save.right).toBe(16);
        await close.click();
        await expect(trigger).toBeFocused();
        await expect(panel).toHaveCount(0);
    }
});

/**
 * A consumer can tint every surface token in its brand palette. Keep the dialog action
 * bar neutral in both themes while the submit button still uses the brand color.
 */
test('Dialog keeps the footer neutral with a violet theme', async ({ page }): Promise<void> => {
    await page.goto('/components/dialog');
    const trigger = page.locator('iex-dialog-preview button');
    const panel = page.getByRole('dialog', { name: 'Edit profile' });
    const footer = panel.locator('ui-dialog-footer');
    const save = footer.getByRole('button', { name: 'Save changes' });

    for (const dark of [false, true]) {
        if (dark) {
            await page.getByRole('button', { name: 'Toggle theme', exact: true }).click();
        }
        await trigger.click();
        await panel.evaluate((element, darkTheme) => {
            element.style.setProperty('--primary', '#7150ff');
            element.style.setProperty('--accent', darkTheme ? '#41385c' : '#ede9ff');
            element.style.setProperty('--muted', darkTheme ? '#392a55' : '#ece6ff');
            element.style.setProperty('--border', darkTheme ? '#4e426a' : '#e7e5f4');
        }, dark);

        await expect(save).toHaveCSS('background-color', 'rgb(113, 80, 255)');
        await expect(footer).toHaveCSS(
            'background-color',
            dark ? 'rgb(30, 30, 30)' : 'rgb(250, 250, 250)',
        );
        await expect(footer).toHaveCSS(
            'border-top-color',
            dark ? 'rgb(41, 41, 41)' : 'rgb(242, 242, 242)',
        );
        await page.keyboard.press('Escape');
        await expect(panel).toHaveCount(0);
    }
});

/**
 * Submitting the form must save both fields. Dismissal must discard the pending edit even
 * though Angular may retain the projected controls while the portal is detached.
 */
test('Dialog submits a profile with Enter and discards cancelled changes', async ({
    page,
}): Promise<void> => {
    await page.goto('/components/dialog');
    const trigger = page.locator('iex-dialog-preview button');
    const panel = page.getByRole('dialog', { name: 'Edit profile' });
    const name = panel.getByRole('textbox', { name: 'Name', exact: true });
    const username = panel.getByRole('textbox', { name: 'Username' });
    await trigger.click();
    await expect(name).toBeFocused();
    await name.clear();
    await panel.getByRole('button', { name: 'Save changes' }).click();
    await expect(panel).toBeVisible();
    await expect(name).toBeFocused();
    await name.fill('Sam Lee');
    await username.fill('@sam');
    await username.press('Enter');
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(name).toHaveValue('Sam Lee');
    await expect(username).toHaveValue('@sam');
    await username.fill('discard');
    await panel.getByRole('button', { name: 'Cancel' }).click();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(username).toHaveValue('@sam');
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

/**
 * A long example must actually scroll. The heading and action bar should stay visible at
 * the last paragraph and the next opening should start at the first paragraph.
 */
test('Dialog keeps its actions visible while the body scrolls', async ({ page }): Promise<void> => {
    await page.setViewportSize({ width: 360, height: 540 });
    await page.goto('/components/dialog#examples');
    const trigger = page.getByRole('button', { name: 'Sticky footer', exact: true });
    await trigger.click();
    const panel = page.getByRole('dialog');
    await expect(panel).toHaveAttribute('data-state', 'open');
    await expect(panel).toHaveCSS('transform', 'none');
    await expect(panel).toHaveCSS('opacity', '1');
    const heading = panel.locator('ui-dialog-header');
    const footer = panel.locator('ui-dialog-footer');
    const body = panel.locator('ui-dialog-scrollable');
    const start = await edges(heading);
    const end = await edges(footer);
    expect(end.bottom).toBe((await edges(panel)).bottom);
    const last = body.locator('p').last();
    await expect(last).not.toBeInViewport();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    expect((await edges(last)).bottom).toBeLessThanOrEqual(end.top);
    expect(await edges(heading)).toEqual(start);
    expect(await edges(footer)).toEqual(end);
    await expect(footer).toBeInViewport({ ratio: 1 });
    await footer.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(body.locator('p').first()).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

/**
 * Losing most of the viewport to a software keyboard must leave the tips readable.
 * The footer should return to the panel edge as soon as the viewport grows again.
 */
test('Dialog lets the viewport scroll when there is no room for a sticky footer', async ({
    page,
}): Promise<void> => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 540 });
    await page.goto('/components/dialog#examples');
    const trigger = page.getByRole('button', { name: 'Sticky footer', exact: true });
    await trigger.click();
    const panel = page.getByRole('dialog', { name: 'Writing your profile' });
    const body = panel.getByRole('region', { name: 'Profile tips' });
    const footer = panel.locator('ui-dialog-footer');
    const first = body.getByRole('heading', { name: 'Display name' });
    await expect(footer).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 320, height: 180 });
    await expect(first).toBeInViewport({ ratio: 1 });
    expect((await edges(first)).bottom).toBeLessThanOrEqual((await edges(footer)).top);
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toBeInViewport({ ratio: 1 });
    expect((await edges(footer)).bottom).toBeCloseTo((await edges(panel)).bottom, 2);
    await page.setViewportSize({ width: 320, height: 540 });
    await expect(footer).toBeInViewport({ ratio: 1 });
    await expect(first).toBeInViewport({ ratio: 1 });
    await expect(body.locator('p').last()).not.toBeInViewport();
    await footer.getByRole('button').click();
    await expect(trigger).toBeFocused();
});

/**
 * With no close control, the panel itself receives focus. The browser's default pointer
 * action on the backdrop must not undo focus restoration after dismissal.
 */
test('Dialog returns focus after a backdrop press without a close button', async ({
    page,
}): Promise<void> => {
    await page.goto('/components/dialog#examples');
    const trigger = page.getByRole('button', { name: 'No close button', exact: true });
    await trigger.press('Enter');
    const panel = page.getByRole('dialog', { name: 'No close button' });
    await expect(panel).toBeFocused();
    await expect(panel.getByRole('button')).toHaveCount(0);
    await page.mouse.click(12, 12);
    await expect(page.locator('.ui-dialog-viewport')).toHaveCount(0);
    await expect(trigger).toBeFocused({ timeout: 2000 });
});

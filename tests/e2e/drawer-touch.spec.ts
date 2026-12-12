import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

test('touch taps open and close a mobile Drawer', async ({ page }) => {
    await page.goto('/contracts');
    await assertFixtureBuild(page);
    const trigger = page.getByRole('button', { name: 'Открыть мобильную панель' });
    await trigger.tap();
    const drawer = page.getByRole('dialog', { name: 'Мобильная панель' });
    await expect(drawer).toBeVisible();
    await page.getByRole('button', { name: 'Закрыть мобильную панель' }).tap();
    await expect(drawer).not.toBeVisible();
    await expect(trigger).toBeFocused();
});

test('Drawer preserves early button focus so Enter works after opening', async ({ page }) => {
    const startTime = new Date('2026-01-01T10:00:00Z');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.clock.install({ time: startTime });
    await page.goto('/contracts');
    await assertFixtureBuild(page);
    const trigger = page.getByRole('button', { name: 'Открыть мобильную панель' });
    await trigger.waitFor();
    await page.clock.pauseAt(new Date(startTime.getTime() + 60_000));

    await trigger.focus();
    await page.keyboard.press('Enter');
    await page.clock.runFor(16);
    const drawer = page.getByRole('dialog', { name: 'Мобильная панель' });
    const close = drawer.getByRole('button', { name: 'Закрыть мобильную панель' });
    await expect(drawer).toHaveAttribute('data-starting-style', '');
    await close.focus();
    await expect(close).toBeFocused();

    // Two opening frames separate button selection from the Enter keypress. Sending the key
    // through the page targets whichever element actually has focus.
    await page.clock.runFor(32);
    await expect(drawer).not.toHaveAttribute('data-starting-style', '');
    await page.keyboard.press('Enter');
    await page.clock.resume();
    await expect(drawer).toHaveCount(0);
    await expect(trigger).toBeFocused();
});

test('Chromium closes the Drawer with a native swipe through the browser protocol', async ({
    page,
    context,
    browserName,
}) => {
    test.skip(
        browserName !== 'chromium',
        'WebKit supports taps through the touchscreen API. A trusted raw swipe requires Chromium CDP.',
    );
    await page.goto('/contracts');
    await assertFixtureBuild(page);
    await page.getByRole('button', { name: 'Открыть мобильную панель' }).tap();
    const drawer = page.getByRole('dialog', { name: 'Мобильная панель' });
    await expect(drawer).toBeVisible();
    // The handle is still moving when the panel appears. Read its position after
    // openChangeComplete, when the controller accepts a native touchstart.
    await expect(page.locator('[data-mobile-drawer-ready]')).toHaveAttribute(
        'data-mobile-drawer-ready',
        'true',
    );
    const handle = await page.locator('[data-slot="drawer-swipe-handle"]').boundingBox();
    if (!handle) throw new Error('Drawer handle not found.');
    const session = await context.newCDPSession(page);
    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let step = 1; step <= 12; step += 1) {
        await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: y + step * 18 }],
        });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(drawer).not.toBeVisible();
    await session.detach();
});

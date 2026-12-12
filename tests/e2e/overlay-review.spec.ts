import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Chooses the native shortcut for moving to the next button. On macOS, Option+Tab includes buttons
 * that Safari may skip with plain Tab.
 *
 * @param browserName Browser engine for the current Playwright project.
 * @returns The key combination for moving between available controls.
 */
function nextNativeControlKey(browserName: string): string {
    return browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
}

test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/overlay-review');
    await expect(page.getByRole('heading', { name: 'Вложенные overlays и Sheet' })).toBeVisible();
    await assertFixtureBuild(page);
});

test('NavigationMenu keeps the parent open during focus and interaction in a child Dropdown portal', async ({
    page,
}) => {
    const navigationTrigger = page.locator('#nav-products-trigger button');
    const childTrigger = page.locator('#nav-child-trigger');
    const childAction = page.locator('#nav-child-action [role="menuitem"]');

    await navigationTrigger.press('Enter');
    await expect(childTrigger).toBeVisible();
    await childTrigger.press('ArrowDown');
    await expect(childAction).toBeVisible();
    await expect(childAction).toBeFocused();
    await childAction.hover();
    await expect(page.locator('#nav-current-value')).toHaveText('products');
    await expect(navigationTrigger).toHaveAttribute('aria-expanded', 'true');

    await childAction.press('Enter');
    await expect(page.locator('#nav-child-activations')).toHaveText('1');
    await expect(childAction).toBeHidden();
    await expect(childTrigger).toBeVisible();
    await expect(page.locator('#nav-current-value')).toHaveText('products');

    await page.locator('#nav-outside').click();
    await expect(page.locator('#nav-current-value')).toHaveText('closed');
});

test('closing the lower AlertDialog preserves keyboard focus in the upper Dialog', async ({
    page,
    browserName,
}) => {
    await page.locator('#alert-lower-open').click();
    const lower = page.locator('[data-slot="alert-dialog-content"]');
    await expect(lower).toBeVisible();
    await page.locator('#alert-open-upper').click();
    const upper = page.getByRole('dialog', {
        name: 'Верхнее окно над подтверждением',
        exact: true,
    });
    const closeLower = upper.locator('#alert-close-lower');
    await expect(upper).toBeVisible();
    // A service-created Dialog applies autofocus as it opens. Wait for the top window to finish
    // opening before closing the lower one.
    await expect(upper).toHaveAttribute('data-state', 'open');

    // A native Enter keypress gives consistent focus behavior in Chromium, Firefox, and WebKit.
    await closeLower.press('Enter');
    await expect(lower).toHaveCount(0);
    await expect(upper).toBeVisible();
    await expect(closeLower).toBeFocused();
    await page.keyboard.press(nextNativeControlKey(browserName));
    const closeUpper = upper.locator('#alert-close-upper');
    await expect(closeUpper).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(upper).toHaveCount(0);
});

for (const mode of ['dispose', 'close'] as const) {
    test(`a service-created Dialog restores focus from a child Popover after ${mode}`, async ({ page }) => {
        const origin = page.locator('#service-owned-origin');
        // Enter focuses the origin first, independent of Safari’s click-to-focus setting.
        await origin.press('Enter');
        const dialog = page.getByRole('dialog', {
            name: 'Программное окно с дочерней панелью',
            exact: true,
        });
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveAttribute('data-state', 'open');
        await dialog.locator('#service-owned-popover-open').press('Enter');
        const close = page.locator(`#service-owned-${mode}`);
        await expect(close).toBeVisible();
        await close.focus();
        await expect(close).toBeFocused();
        await page.keyboard.press('Enter');

        await expect(dialog).toHaveCount(0);
        await expect(page.locator('#service-owned-result')).toHaveText(mode);
        await expect(page.locator('#service-owned-close-count')).toHaveText('1');
        await expect(origin).toBeFocused();
    });
}

for (const kind of ['drawer', 'sheet'] as const) {
    test(`a nonmodal ${kind} preserves the new external focus target on focusout`, async ({
        page,
    }) => {
        await page.locator(`#nonmodal-${kind}-open`).press('Enter');
        const popup = page.locator(`.focus-review-${kind}[role="dialog"]`);
        await expect(popup).toBeVisible();
        const inside = page.locator(`#nonmodal-${kind}-action`);
        await inside.focus();
        await expect(inside).toBeFocused();
        const external = page.locator('#nonmodal-external-focus');
        await external.focus();

        await expect(page.locator(`#nonmodal-${kind}-state`)).toHaveText('closed');
        await expect(popup).toHaveCount(0);
        await expect(external).toBeFocused();
    });
}

for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 900 },
]) {
    test(`Sheet preserves physical placement on all four sides at ${viewport.width}px`, async ({
        page,
    }) => {
        await page.setViewportSize(viewport);
        const popup = page.locator('.overlay-review-sheet[role="dialog"]');
        const sides = [
            { side: 'top', direction: 'up' },
            { side: 'right', direction: 'right' },
            { side: 'bottom', direction: 'down' },
            { side: 'left', direction: 'left' },
        ] as const;

        for (const { side, direction } of sides) {
            await page.locator(`#sheet-side-${side}`).click();
            await expect(popup).toBeVisible();
            await expect(popup).toHaveAttribute('data-swipe-direction', direction);
            await expect(popup).toHaveAttribute('data-variant', 'default');
            // The initial transform clears after two frames even with reduced motion. Check final
            // bounds within the same tolerance once the DOM appears.
            await expect(async () => {
                const geometry = await popup.evaluate((element) => {
                    const bounds = element.getBoundingClientRect();
                    return {
                        left: bounds.left,
                        right: bounds.right,
                        top: bounds.top,
                        bottom: bounds.bottom,
                        width: window.innerWidth,
                        height: window.innerHeight,
                    };
                });
                expect(geometry.left).toBeGreaterThanOrEqual(-1);
                expect(geometry.right).toBeLessThanOrEqual(geometry.width + 1);
                expect(geometry.top).toBeGreaterThanOrEqual(-1);
                expect(geometry.bottom).toBeLessThanOrEqual(geometry.height + 1);
                if (side === 'left') {
                    expect(Math.abs(geometry.left)).toBeLessThanOrEqual(1);
                } else if (side === 'right') {
                    expect(Math.abs(geometry.right - geometry.width)).toBeLessThanOrEqual(1);
                } else if (side === 'top') {
                    expect(Math.abs(geometry.top)).toBeLessThanOrEqual(1);
                } else {
                    expect(Math.abs(geometry.bottom - geometry.height)).toBeLessThanOrEqual(1);
                }
            }).toPass({ timeout: 10000 });
            await page.keyboard.press('Escape');
            await expect(popup).toHaveCount(0);
            await expect(page.locator(`#sheet-side-${side}`)).toBeFocused();
        }
    });

    test(`Sheet inherits theme and RTL, scrolls, and keeps the last action reachable at ${viewport.width}px`, async ({
        page,
        browserName,
    }, testInfo) => {
        await page.setViewportSize(viewport);
        const trigger = page.locator('#sheet-open');
        await trigger.click();
        const popup = page.locator('.overlay-review-sheet[role="dialog"]');
        const portal = page.locator('.cdk-global-overlay-wrapper').filter({ has: popup });
        const body = popup.locator('[data-slot="drawer-content"]');
        const theme = popup.locator('#sheet-theme-toggle');
        const direction = popup.locator('#sheet-direction-toggle');
        const lastAction = popup.locator('#sheet-long-end');

        await expect(popup).toBeVisible();
        await expect(theme).toBeFocused();
        await expect(body).toHaveCSS('overflow-y', 'auto');
        await expect(portal).toHaveClass(/\blight\b/);
        await expect(portal).toHaveAttribute('dir', 'ltr');
        await expect(popup).toHaveCSS('--overlay-review-accent', 'rgb(115, 45, 165)');
        const lightBackground = await popup.evaluate(
            (element) => getComputedStyle(element).backgroundColor,
        );
        await page.screenshot({
            path: testInfo.outputPath('sheet-light-ltr.png'),
            animations: 'disabled',
        });

        await theme.press('Enter');
        await expect(portal).toHaveClass(/\bdark\b/);
        await expect
            .poll(() => popup.evaluate((element) => getComputedStyle(element).backgroundColor))
            .not.toBe(lightBackground);
        await page.keyboard.press(nextNativeControlKey(browserName));
        await expect(direction).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(portal).toHaveAttribute('dir', 'rtl');
        await expect(portal).toHaveAttribute('lang', 'ar');
        await expect(popup).toHaveAttribute('data-swipe-direction', 'right');
        await page.screenshot({
            path: testInfo.outputPath('sheet-dark-rtl.png'),
            animations: 'disabled',
        });

        await expect
            .poll(() => body.evaluate((element) => element.scrollHeight - element.clientHeight))
            .toBeGreaterThan(0);
        await body.hover();
        // Firefox limits a wheel event to roughly one page. Send native wheel events until the end
        // without setting scrollTop directly.
        await expect(async () => {
            await page.mouse.wheel(0, 5000);
            const position = await body.evaluate((element) => ({
                current: element.scrollTop,
                end: element.scrollHeight - element.clientHeight,
            }));
            expect(position.current).toBeGreaterThanOrEqual(position.end - 1);
        }).toPass({ timeout: 10000 });
        await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
        await expect(lastAction).toBeInViewport();

        // Tab to the final button to verify it is reachable within the focus trap.
        await page.keyboard.press(nextNativeControlKey(browserName));
        await expect(lastAction).toBeFocused();
        await expect(lastAction).toBeInViewport();
        await page.keyboard.press('Enter');
        await expect(popup).toHaveCount(0);
        await expect(trigger).toBeFocused();
        await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');
    });
}

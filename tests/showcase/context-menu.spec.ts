import { expect, test, type Locator } from '@playwright/test';

/**
 * Checks portal bounds in screen coordinates. Disable the opening animation with
 * prefers-reduced-motion to measure the final position.
 *
 * @param panel The root menu panel or a submenu.
 */
async function expectPanelInViewport(panel: Locator): Promise<void> {
    await expect(panel).toBeVisible();
    await expect
        .poll(() =>
            panel.evaluate((element) => {
                const rect = element.getBoundingClientRect();
                return Math.min(
                    rect.left,
                    rect.top,
                    innerWidth - rect.right,
                    innerHeight - rect.bottom,
                );
            }),
        )
        .toBeGreaterThanOrEqual(7);
}

test.use({ reducedMotion: 'reduce' });

/**
 * The example styles the actual trigger. Keyboard selection must preserve focus when leaving a
 * nested group.
 */
test('the context menu formats the area and offers a quick reset', async ({ page }) => {
    await page.goto('/components/context-menu');
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    const target = preview.getByRole('button', { name: 'Right click here' });
    await target.click({ button: 'right' });
    const menu = page.getByRole('menu', { name: 'Right click here' });
    await expectPanelInViewport(menu);
    const bold = menu.getByRole('menuitemcheckbox', { name: 'Bold' });
    const reset = menu.getByRole('menuitem', { name: 'Reset formatting' });
    await expect(bold).toBeFocused();
    await expect(reset).toBeDisabled();
    await bold.press('Space');
    await expect(bold).toBeChecked();
    await expect(reset).toBeEnabled();
    await expect(target).toHaveCSS('font-weight', '700');
    const align = menu.getByRole('menuitem', { name: 'Text alignment' });
    await align.press('ArrowRight');
    const child = page.getByRole('menu', { name: 'Text alignment' });
    await expectPanelInViewport(child);
    const start = child.getByRole('menuitemradio', { name: 'Start' });
    await expect(start).toBeFocused();
    await expect(child.getByRole('menuitemradio', { name: 'Center' })).toBeChecked();
    await start.press('Enter');
    await expect(start).toBeChecked();
    await expect(target).toHaveCSS('text-align', 'start');
    await start.press('ArrowLeft');
    await expect(align).toBeFocused();
    await expect(child).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(target).toBeFocused();
    await target.press('Shift+r');
    await expect(target).toHaveCSS('text-align', 'center');
    await expect(target).toHaveCSS('font-weight', '400');
    await target.press('Shift+F10');
    await expect(bold).toBeFocused();
    await expect(reset).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(target).toBeFocused();
});

/**
 * A tap opens actions without a mouse. In RTL, submenu keys are mirrored. Both menu levels must
 * fit in a narrow window.
 */
test.describe('Mobile layout', () => {
    test.use({ hasTouch: true, viewport: { width: 320, height: 580 } });
    /**
     * After a long press, the click can land on the newly rendered backdrop instead of the
     * original button. Exercise both phases of the native sequence in Chromium and verify the same
     * behavior in the other engines.
     */
    test('a long press opens the bottom drawer and releasing the finger keeps it open', async ({
        page,
        context,
        browserName,
    }) => {
        await page.setViewportSize({ width: 390, height: 854 });
        await page.goto('/components/context-menu');
        const target = page
            .getByRole('region', { name: 'Interactive preview' })
            .getByRole('button', { name: /Tap or hold|Right click here/ });
        await expect(target).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await page.clock.install();
        const point = await target.evaluate((element) => {
            const rect = element.getBoundingClientRect();
            return { x: Math.round(rect.left + 46), y: Math.round(rect.top + 37) };
        });
        const session = browserName === 'chromium' ? await context.newCDPSession(page) : null;
        const gesture = {
            pointerType: 'touch',
            isPrimary: true,
            pointerId: 4,
            button: 0,
            clientX: point.x,
            clientY: point.y,
        };
        try {
            if (session) {
                await session.send('Input.dispatchTouchEvent', {
                    type: 'touchStart',
                    touchPoints: [point],
                });
            } else {
                await target.dispatchEvent('pointerdown', gesture);
            }
            await page.clock.fastForward(600);
            const menu = page.getByRole('menu');
            await expectPanelInViewport(menu);
            await expect
                .poll(() => menu.evaluate((node) => node.getBoundingClientRect().top))
                .toBeGreaterThan(point.y);
            if (session) {
                await session.send('Input.dispatchTouchEvent', {
                    type: 'touchEnd',
                    touchPoints: [],
                });
            } else {
                await page.locator('#preview [data-slot="context-menu-trigger"]').dispatchEvent('pointerup', gesture);
                await page.evaluate(({ x, y }) => {
                    document.elementFromPoint(x, y)?.dispatchEvent(
                        new MouseEvent('click', {
                            clientX: x,
                            clientY: y,
                            detail: 1,
                            bubbles: true,
                            cancelable: true,
                        }),
                    );
                }, point);
            }
            await page.clock.fastForward(600);
            await expect(menu).toBeVisible();
            const bold = menu.getByRole('menuitemcheckbox', { name: 'Bold' });
            await expect(bold).not.toBeChecked();
            await expect(bold).toBeFocused();
            await page.touchscreen.tap(2, 2);
            await expect(menu).toHaveCount(0);
        } finally {
            await session?.detach();
        }
    });

    test('mobile users can tap, navigate RTL submenus, and dismiss the menu by tapping outside', async ({ page }) => {
        await page.goto('/components/context-menu');
        const preview = page.getByRole('region', { name: 'Interactive preview' });
        const rtl = preview.getByRole('button', { name: 'Right-to-left preview' });
        await rtl.tap();
        await expect(rtl).toHaveAttribute('aria-pressed', 'true');
        const trigger = preview.getByRole('button', { name: /Tap or hold|Right click here/ });
        await trigger.tap();
        const menu = page.getByRole('menu').first();
        await expectPanelInViewport(menu);
        await expect(menu).toHaveAttribute('dir', 'rtl');
        const align = menu.getByRole('menuitem', { name: 'Text alignment' });
        await align.press('ArrowLeft');
        const child = page.getByRole('menu', { name: 'Text alignment' });
        await expectPanelInViewport(child);
        await expect(child).toHaveAttribute('dir', 'rtl');
        await page.keyboard.press('ArrowRight');
        await expect(align).toBeFocused();
        await align.tap();
        await expectPanelInViewport(child);
        await child.getByRole('menuitemradio', { name: 'End' }).tap();
        await expect(page.locator('#preview [data-slot="context-menu-trigger"]')).toHaveCSS('text-align', 'end');
        await page.getByRole('button', { name: 'Back', exact: true }).tap();
        await expect(align).toBeFocused();
        await page.touchscreen.tap(2, 2);
        await expect(page.getByRole('menu')).toHaveCount(0);
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await expect(trigger).toHaveCSS('text-align', 'end');
    });
});

/**
 * The second card shares one context between two anchors. Copy, export, and restore affect only
 * the local note.
 */
test('the note menu exports text and supports undoing deletion', async ({ page }) => {
    await page.goto('/components/context-menu#examples');
    const example = page.locator('#examples');
    const actions = example.getByRole('button', { name: 'More actions' });
    await actions.click();
    const menu = page.getByRole('menu', { name: 'More actions' });
    await menu.getByRole('menuitem', { name: 'Duplicate' }).click();
    await expect(example.getByText('Project notes copy', { exact: true })).toBeVisible();
    await expect(actions).toBeFocused();
    const note = example.getByRole('group', { name: 'Project notes', exact: true });
    await note.click({ button: 'right' });
    const noteMenu = page.getByRole('menu', { name: 'Project notes' });
    await expect(noteMenu.getByRole('menuitem', { name: 'Duplicate' })).toBeDisabled();
    await noteMenu.getByRole('menuitem', { name: 'Export as' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: 'Markdown' }).click();
    expect((await download).suggestedFilename()).toBe('project-notes.md');
    await expect(note).toBeFocused();
    await actions.click();
    await menu.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(example.getByText('In Trash', { exact: true })).toBeVisible();
    await example.getByRole('button', { name: 'Restore note' }).click();
    await expect(example.getByText('In Trash', { exact: true })).toHaveCount(0);
    await expect(actions).toBeFocused();
});

import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/adaptive-controls');
    await assertFixtureBuild(page);
    await expect(page.getByRole('heading', { name: 'Adaptive controls' })).toBeVisible();
});

test('a local width change preserves the active draft and selection in both layouts', async ({
    page,
}) => {
    const column = page.locator('#adaptive-column');
    const trigger = page.getByRole('button', { name: 'Filter records' });
    await trigger.press('Enter');
    await expect(page.locator('#layout')).toHaveText('drawer');
    const query = page.getByRole('textbox', { name: 'Query' });
    await query.fill('Issue 42');
    await query.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 5, 'backward'));
    for (const [width, presentation] of [
        ['580px', 'popover'],
        ['340px', 'drawer'],
    ] as const) {
        await column.evaluate((host, size) => (host.style.width = size), width);
        await expect(page.locator('#layout')).toHaveText(presentation);
        await expect(query).toHaveValue('Issue 42');
        await expect(query).toBeFocused();
        await expect
            .poll(() =>
                query.evaluate((input: HTMLInputElement) => [
                    input.selectionStart,
                    input.selectionEnd,
                    input.selectionDirection,
                ]),
            )
            .toEqual([1, 5, 'backward']);
        await expect(page.getByRole('dialog')).toHaveCount(1);
    }
    await query.press('Escape');
    await expect(trigger).toBeFocused();
    await column.evaluate((host) => (host.style.width = '580px'));
    await trigger.press('Enter');
    await expect(page.locator('#layout')).toHaveText('popover');
    await expect(query).toHaveValue('Issue 42');
});

test('one Escape closes only the nested date picker and navigation releases the outer layer', async ({
    page,
}) => {
    const trigger = page.getByRole('button', { name: 'Filter records' });
    await trigger.press('Enter');
    const date = page.locator('ui-date-picker button[aria-haspopup="dialog"]');
    await date.press('Enter');
    await expect(page.locator('[role="gridcell"][tabindex="0"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(date).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.mouse.click(6, 6);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await trigger.click();
    await page.getByRole('button', { name: 'Cancel' }).press('Enter');
    await expect(trigger).toBeFocused();
    await trigger.press('Enter');
    await page.getByRole('link', { name: 'Leave page' }).click();
    await expect(page).toHaveURL(/\/ssr$/);
    await expect(page.locator('[data-slot="drawer-popup"]')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/cdk-global-scrollblock/);
});

test('overflow keeps the highest priority and restores focus across row resizing', async ({
    page,
}) => {
    const row = page.locator('#adaptive-row');
    const archive = row.getByRole('button', { name: 'Archive records' });
    await archive.focus();
    await row.evaluate((element) => (element.style.width = '168px'));
    const more = row.getByRole('button', { name: 'More' });
    await expect(more).toBeFocused();
    await expect(row.getByRole('button')).toHaveText(['Save', 'More']);
    await more.press('ArrowDown');
    const items = page.getByRole('menuitem');
    await expect(items).toHaveText(['Download report', 'Archive records']);
    await expect(items.first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(items.last()).toBeFocused();
    await row.evaluate((element) => (element.style.width = '540px'));
    await expect(archive).toBeFocused();
    await expect(items).toHaveCount(0);
    await archive.press('Enter');
    await expect(page.locator('#last-command')).toHaveText('archive');
    await expect(page.locator('ui-live-announcements [role="status"]')).toHaveText('archive');
});

test('toolbar overflow responds to percentage gaps and subpixel widths without wrapping', async ({
    page,
}) => {
    const row = page.locator('#adaptive-row');
    const buttons = row.getByRole('button');
    await expect(buttons).toHaveText(['Download report', 'Save', 'Archive records']);
    await page.evaluate(() => document.fonts.ready);
    const natural = await buttons.evaluateAll((actions) =>
        actions.reduce((sum, action) => sum + action.getBoundingClientRect().width, 0),
    );
    await row.evaluate((element, width) => {
        element.style.setProperty('--ui-toolbar-action-gap', '4%');
        element.style.width = width + 'px';
    }, natural + 11);
    await expect(buttons).toHaveText(['Download report', 'Save', 'More']);
    await row.evaluate((element) => element.style.setProperty('--ui-toolbar-action-gap', '0px'));
    await expect(buttons).toHaveText(['Download report', 'Save', 'Archive records']);
    await row.evaluate((element, width) => {
        element.style.setProperty('--ui-toolbar-action-gap', '8px');
        element.style.width = width + 'px';
    }, natural + 15.9);
    await expect(buttons).toHaveText(['Download report', 'Save', 'More']);
    const positions = await buttons.evaluateAll((actions) =>
        actions.map((action) => action.getBoundingClientRect().top),
    );
    expect(new Set(positions).size).toBe(1);
});

test('RTL records keep copy order and focus clears the sticky footer and pinned column', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const region = page.locator('#focus-region');
    const first = region.getByRole('button', { name: 'AC-1-XYZ' });
    const last = region.getByRole('button', { name: 'AC-8-XYZ' });
    await first.focus();
    await last.focus();
    await expect
        .poll(() =>
            last.evaluate((button) => {
                const pinned = button.closest('tr')?.querySelector('th')?.getBoundingClientRect();
                const footer = button
                    .closest('[uiFocusRegion]')
                    ?.querySelector('div')
                    ?.getBoundingClientRect();
                const bounds = button.getBoundingClientRect();
                return (
                    pinned &&
                    footer &&
                    bounds.right <= pinned.left + 1 &&
                    bounds.bottom <= footer.top + 1
                );
            }),
        )
        .toBe(true);
    await expect(last.locator('bdi')).toHaveCSS('unicode-bidi', 'isolate');
    await expect(region.getByText('−12.50 AED').first()).toHaveCSS('direction', 'ltr');
    expect(
        await last.evaluate((button) => {
            const selected = window.getSelection();
            selected?.selectAllChildren(button);
            return selected?.toString();
        }),
    ).toBe('AC-8-XYZ');
});

for (const size of [
    { width: 390, height: 844 },
    { width: 780, height: 390 },
]) {
    test(`a ${size.width}px screen keeps the drawer form inside the visual viewport`, async ({
        page,
    }) => {
        await page.setViewportSize(size);
        await page.getByRole('button', { name: 'Filter records' }).click();
        const drawer = page.getByRole('dialog', { name: 'Record filter' });
        const query = drawer.getByRole('textbox', { name: 'Query' });
        await query.focus();
        const keyboardTop = Math.round(size.height * 0.61);
        // A simulated visual viewport leaves layout viewport units unchanged, like a soft keyboard.
        await page.evaluate((height) => {
            const viewport = window.visualViewport;
            if (!viewport) throw new Error('VisualViewport is missing.');
            Object.defineProperties(viewport, {
                height: { value: height, configurable: true },
                offsetTop: { value: 8, configurable: true },
                scale: { value: 1, configurable: true },
            });
            viewport.dispatchEvent(new Event('resize'));
        }, keyboardTop - 8);
        await drawer.evaluate((element) => {
            element.style.setProperty('--ui-drawer-safe-bottom', '28px');
            element.style.setProperty('--ui-drawer-safe-right', '24px');
        });
        const apply = drawer.getByRole('button', { name: 'Apply filters' });
        await expect
            .poll(() =>
                drawer.evaluate((element) => {
                    const rect = element.getBoundingClientRect();
                    return rect.top >= 8 && rect.bottom <= (window.visualViewport?.height ?? 0) + 8;
                }),
            )
            .toBe(true);
        await expect
            .poll(() =>
                apply.evaluate((element) => {
                    const bounds = element.getBoundingClientRect();
                    return (
                        bounds.bottom <= (window.visualViewport?.height ?? 0) + 8 - 28 &&
                        bounds.right <= window.innerWidth - 24
                    );
                }),
            )
            .toBe(true);
        await apply.click();
        await expect(query).toBeFocused();
        for (const control of [query, drawer.getByRole('alert'), apply]) {
            await expect
                .poll(() =>
                    control.evaluate((element) => {
                        const bounds = element.getBoundingClientRect();
                        const view = window.visualViewport;
                        if (
                            !view ||
                            bounds.top < view.offsetTop ||
                            bounds.bottom > view.offsetTop + view.height
                        )
                            return false;
                        const hit = document.elementFromPoint(
                            bounds.left + bounds.width / 2,
                            bounds.top + bounds.height / 2,
                        );
                        return element.contains(hit);
                    }),
                )
                .toBe(true);
        }
        await query.fill('Current');
        await apply.click();
        await expect(drawer).toHaveCount(0);
    });
}

/**
 * Only the containing section resizes. The consumer keeps one Angular model throughout.
 * Cancel from the host must discard uncommitted changes and release its subscription.
 */
test('a staged picker follows its content box and handles the host Back request once', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 880 });
    const trigger = page.getByRole('combobox', { name: 'Categories' });
    const column = page.locator('section').filter({ has: page.locator('#category-value') });
    await trigger.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Categories' })).toBeVisible({ timeout: 3000 });
    await page.getByRole('option', { name: 'Music' }).click();
    for (const [width, modal] of [
        [788, false],
        [787, true],
    ] as const) {
        await column.evaluate((node, size) => {
            node.style.paddingInline = '10px';
            node.style.width = size + 'px';
        }, width);
        await expect(page.getByRole('dialog', { name: 'Categories' })).toHaveCount(modal ? 1 : 0);
        await expect(page.getByRole('listbox')).toHaveCount(1);
        await expect(page.getByRole('option', { name: 'Music' })).toHaveAttribute(
            'aria-selected',
            'true',
        );
        await expect(page.locator('#category-value')).toHaveText('0');
    }
    expect(
        await page.evaluate(() =>
            document.dispatchEvent(new Event('host-back', { cancelable: true })),
        ),
    ).toBe(false);
    await expect(trigger).toBeFocused();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(page.locator('#category-value')).toHaveText('0');
    expect(
        await page.evaluate(() =>
            document.dispatchEvent(new Event('host-back', { cancelable: true })),
        ),
    ).toBe(true);
});

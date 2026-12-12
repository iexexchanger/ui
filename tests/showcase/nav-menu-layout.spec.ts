import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Opens a standalone example so focus and pointer movement use the showcase’s actual spacing,
 * scale, and RTL switch.
 *
 * @param page Browser page.
 * @returns The menu root inside the example card.
 */
async function menuExample(page: Page): Promise<Locator> {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/navigation-menu');
    const menu = page.locator('iex-navigation-menu-detailed-examples ui-navigation-menu');
    await expect(menu).toBeVisible();
    return menu;
}

/**
 * The first keystroke must wait for panel positioning. Until then visibility hides every link, so
 * checking aria-expanded alone would miss the failure.
 */
test('Navigation Menu moves focus into the panel on the first arrow key and restores it on Escape', async ({
    page,
}) => {
    const menu = await menuExample(page);
    const trigger = menu.getByRole('menuitem', { name: 'Products', exact: true });
    await trigger.press('ArrowDown');
    const actions = menu.getByRole('menu').getByRole('menuitem', { disabled: false });
    await expect(actions.first()).toBeFocused();
    await page.keyboard.press('End');
    await expect(actions.last()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

/**
 * Hovering a regular top-level link leaves the branch without leaving the menubar. An open panel
 * must not cover the next link.
 */
test('Navigation Menu closes the panel when the pointer moves to a standalone link', async ({
    page,
}) => {
    const menu = await menuExample(page);
    const trigger = menu.getByRole('menuitem', { name: 'Products', exact: true });
    await trigger.hover();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await menu.getByRole('menuitem', { name: 'Docs', exact: true }).hover();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

/**
 * Allows users to dismiss hover content without moving the pointer or focusing the trigger.
 */
test('Navigation Menu dismisses hover content on Escape when the page is inactive', async ({
    page,
}) => {
    const menu = await menuExample(page);
    const trigger = menu.getByRole('menuitem', { name: 'Products', exact: true });
    await trigger.hover();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).not.toBeFocused();
});

for (const width of [320, 1280]) {
    /**
     * Checks top-level and open-menu dimensions on actual cards. Panel links must fill the row and
     * share a common starting edge.
     */
    test(`Navigation Menu aligns the example and panel at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const menu = await menuExample(page);
        const trigger = menu.getByRole('menuitem', { name: 'Products', exact: true });
        await trigger.hover();
        const panel = menu.getByRole('menu');
        await expect(panel).toBeVisible();
        const metrics = await panel.evaluate(
            /**
             * Measures the panel, adjacent article, and button row in CSS pixels.
             *
             * @param panel The visible list of links.
             * @returns Edge gaps, center offset, and menu row geometry.
             */
            async (panel) => {
                await document.fonts.ready;
                const bar = panel.closest('[role="menubar"]');
                const frame = panel.closest('.component-preview-frame');
                const installation = document.getElementById('installation');
                if (!bar || !frame || !installation)
                    throw new Error('Example bounds not found.');
                const list = bar.getBoundingClientRect();
                const preview = frame.getBoundingClientRect();
                const box = panel.getBoundingClientRect();
                const rows = panel.querySelectorAll('[role="menuitem"]');
                let contentGap = Infinity;
                let firstLeft = Infinity;
                let lastLeft = -Infinity;
                for (const row of rows) {
                    const bounds = row.getBoundingClientRect();
                    const content = document.createRange();
                    content.selectNodeContents(row);
                    const start = content.getBoundingClientRect().left;
                    firstLeft = Math.min(firstLeft, start);
                    lastLeft = Math.max(lastLeft, start);
                    contentGap = Math.min(contentGap, bounds.width / box.width);
                }
                return {
                    center: Math.abs((list.left + list.right - preview.left - preview.right) / 2),
                    margin: Math.min(box.left, innerWidth - box.right),
                    overflow: document.documentElement.scrollWidth - innerWidth,
                    clearance: installation.getBoundingClientRect().top - box.bottom,
                    rowAlignment: lastLeft - firstLeft,
                    rowCoverage: contentGap,
                };
            },
        );
        expect.soft(metrics.center).toBeLessThan(1);
        expect.soft(metrics.margin).toBeGreaterThanOrEqual(15.5);
        expect.soft(metrics.overflow).toBeLessThanOrEqual(0);
        expect.soft(metrics.clearance).toBeGreaterThanOrEqual(8);
        expect.soft(metrics.rowAlignment).toBeLessThan(1);
        expect(metrics.rowCoverage).toBeGreaterThan(0.85);
    });
}

/**
 * Opens a showcase route and checks the destination heading. Selecting a panel link must not
 * reload the entire page.
 */
test('Navigation Menu links Products to the Angular component catalog', async ({ page }) => {
    const menu = await menuExample(page);
    await menu.getByRole('menuitem', { name: 'Products', exact: true }).click();
    const destination = menu.getByRole('menu').getByRole('menuitem').first();
    await expect(destination).toHaveAttribute('href', '/components');
    await destination.click();
    await expect(page).toHaveURL('/components');
    await expect(
        page.getByRole('heading', { level: 1, name: 'Components', exact: true }),
    ).toBeVisible();
});

/**
 * Switches orientation without reloading the example. Arrow navigation must skip the disabled
 * branch and still reach the standalone link.
 */
test('Navigation Menu supports orientation changes and disabling Guides', async ({ page }) => {
    const menu = await menuExample(page);
    const orientation = page.getByRole('button', { name: 'Vertical', exact: true });
    await expect(orientation).toBeVisible();
    await orientation.click();
    await expect(menu.getByRole('menubar')).toHaveAttribute('aria-orientation', 'vertical');
    const guides = menu.getByRole('menuitem', { name: 'Guides', exact: true });
    const toggle = page.getByRole('checkbox', { name: 'Disable Guides' });
    await toggle.check();
    await expect(guides).toBeDisabled();
    await menu.getByRole('menuitem', { name: 'Products', exact: true }).press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Docs', exact: true })).toBeFocused();
    await toggle.uncheck();
    await expect(guides).toBeEnabled();
    await page.getByRole('button', { name: 'Horizontal', exact: true }).click();
    await expect(menu.getByRole('menubar')).toHaveAttribute('aria-orientation', 'horizontal');
});

for (const rtl of [false, true]) {
    for (const width of [320, 1280]) {
        /**
         * Checks that side navigation opens from the logical end of the trigger. In a tight
         * viewport the panel extends past the list edge while keeping every item accessible.
         */
        test(`vertical Navigation Menu at ${width}px in ${rtl ? 'RTL' : 'LTR'}`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height: 900 });
            const menu = await menuExample(page);
            if (rtl) await page.getByRole('button', { name: 'Right-to-left preview' }).click();
            await page.getByRole('button', { name: 'Vertical', exact: true }).click();
            const bar = menu.getByRole('menubar');
            await expect(bar).toHaveAttribute('aria-orientation', 'vertical');
            await expect(bar).toHaveCSS('direction', rtl ? 'rtl' : 'ltr');
            const trigger = menu.getByRole('menuitem', { name: 'Products', exact: true });
            await trigger.press(rtl ? 'ArrowLeft' : 'ArrowRight');
            const panel = menu.getByRole('menu');
            await expect(panel.getByRole('menuitem').first()).toBeFocused();
            const indicator = menu.locator('ui-navigation-menu-indicator > div');
            await expect(indicator).toHaveCSS('opacity', '1');
            const bounds = await panel.boundingBox();
            const list = await bar.boundingBox();
            const active = await trigger.boundingBox();
            const marker = await indicator.boundingBox();
            if (!bounds || !list || !active || !marker)
                throw new Error('The menu or its indicator is hidden.');
            expect.soft(bounds.x).toBeGreaterThanOrEqual(15.5);
            expect.soft(bounds.x + bounds.width).toBeLessThanOrEqual(width - 15.5);
            if (width === 320) {
                expect.soft(bounds.y).toBeGreaterThanOrEqual(list.y + list.height + 6);
            } else {
                const gap = rtl ? list.x - bounds.x - bounds.width : bounds.x - list.x - list.width;
                expect.soft(gap).toBeGreaterThanOrEqual(6);
                expect.soft(gap).toBeLessThanOrEqual(16);
            }
            const edge = rtl ? list.x + list.width - marker.width : list.x;
            expect.soft(Math.abs(marker.x - edge)).toBeLessThan(1);
            expect.soft(Math.abs(marker.y - active.y)).toBeLessThan(1);
            await page.keyboard.press(rtl ? 'ArrowRight' : 'ArrowLeft');
            await expect(trigger).toBeFocused();
            await expect(panel).toBeHidden();
        });
    }
}

/**
 * Opening a branch with the pointer after keyboard selection must not move focus to body. The new
 * branch remains keyboard-accessible after the old one closes.
 */
test('Navigation Menu keeps focus inside when the pointer changes branches', async ({ page }) => {
    const menu = await menuExample(page);
    const products = menu.getByRole('menuitem', { name: 'Products', exact: true });
    const guides = menu.getByRole('menuitem', { name: 'Guides', exact: true });
    await products.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Components', exact: true })).toBeFocused();
    await guides.hover();
    await expect(guides).toHaveAttribute('aria-expanded', 'true');
    await expect(guides).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Installation', exact: true })).toBeFocused();
});

/**
 * Changes availability without an outside click. Re-enabling the branch must not reopen it from a
 * stale model value.
 */
test('Navigation Menu leaves Guides closed after it is enabled again', async ({ page }) => {
    const menu = await menuExample(page);
    const guides = menu.getByRole('menuitem', { name: 'Guides', exact: true });
    const toggle = page.getByRole('checkbox', { name: 'Disable Guides' });
    await guides.click();
    await expect(guides).toHaveAttribute('aria-expanded', 'true');
    for (const disabled of [true, false]) {
        await toggle.evaluate(
            /**
             * Simulates an external restriction change without moving focus to the checkbox.
             *
             * @param element The control that toggles branch availability.
             * @param next The new disabled state.
             */
            (element, next) => {
                if (!(element instanceof HTMLInputElement))
                    throw new Error('Guides checkbox not found.');
                element.checked = next;
                element.dispatchEvent(new Event('change', { bubbles: true }));
            },
            disabled,
        );
        if (disabled) {
            await expect(guides).toBeDisabled();
        } else {
            await expect(guides).toBeEnabled();
        }
        await expect(guides).toHaveAttribute('aria-expanded', 'false');
    }
});

/**
 * Simulates a permission change during keyboard navigation. Focus must return to an available menu
 * item before the active panel becomes inert.
 */
test('Navigation Menu preserves focus when the active branch is disabled', async ({ page }) => {
    const menu = await menuExample(page);
    const guides = menu.getByRole('menuitem', { name: 'Guides', exact: true });
    await guides.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Installation', exact: true })).toBeFocused();
    await page.getByRole('checkbox', { name: 'Disable Guides' }).evaluate(
        /**
         * Changes availability without first focusing the checkbox.
         *
         * @param toggle The example’s restriction control.
         */
        (toggle) => {
            if (!(toggle instanceof HTMLInputElement)) throw new Error('Guides checkbox not found.');
            toggle.click();
        },
    );
    await expect(guides).toBeDisabled();
    await expect(menu.getByRole('menu')).toHaveCount(0);
    await expect(menu.getByRole('menuitem', { name: 'Products', exact: true })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(menu.getByRole('menuitem', { name: 'Docs', exact: true })).toBeFocused();
});

/**
 * With hover focus disabled, keyboard focus may stay on another button. Closing from the keyboard
 * should preserve that focus.
 */
test('Navigation Menu handles Escape with focus on a neighboring control', async ({ page }) => {
    const menu = await menuExample(page);
    const toggle = page.getByRole('button', { name: 'Horizontal', exact: true });
    await toggle.focus();
    const products = menu.getByRole('menuitem', { name: 'Products', exact: true });
    await products.hover();
    await expect(products).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(products).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
});

/**
 * Space activates a menuitem link just like Enter. Native scrolling on Space would interfere with
 * selection.
 */
test('Space activates a Navigation Menu panel link', async ({ page }) => {
    const menu = await menuExample(page);
    await menu.getByRole('menuitem', { name: 'Products', exact: true }).press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Components', exact: true })).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page).toHaveURL('/components');
});

/**
 * Tab leaves the composite navigation and makes the closed panel inaccessible. The next Escape
 * belongs to the surrounding interface.
 */
test('Navigation Menu releases Tab and Escape after closing', async ({ page }) => {
    const menu = await menuExample(page);
    const trigger = menu.getByRole('menuitem', { name: 'Products', exact: true });
    await trigger.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Components', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(menu.locator(':focus')).toHaveCount(0);
    await trigger.focus();
    const released = await trigger.evaluate(
        /**
         * Returns the result of dispatching a cancelable DOM event.
         *
         * @param trigger The button for a panel that has already closed.
         * @returns Whether Escape remains available for further handling.
         */
        (trigger) =>
            trigger.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            ),
    );
    expect(released).toBe(true);
});

for (const vertical of [false, true]) {
    /**
     * Checks the pointer path from trigger to panel after opening. The transparent gap at the edge
     * must remain part of the menu.
     */
    test(`Navigation Menu keeps the pointer path open to the ${vertical ? 'vertical' : 'horizontal'} panel`, async ({
        page,
    }) => {
        const menu = await menuExample(page);
        if (vertical) {
            await page.getByRole('button', { name: 'Vertical', exact: true }).click();
            await expect(menu.getByRole('menubar')).toHaveAttribute('aria-orientation', 'vertical');
        }
        const trigger = menu.getByRole('menuitem', { name: 'Products', exact: true });
        await trigger.hover();
        const panel = menu.getByRole('menu');
        await expect(panel).toBeVisible();
        const from = await trigger.boundingBox();
        const to = await panel.boundingBox();
        if (!from || !to) throw new Error('Could not measure the open menu.');
        const x = vertical ? (from.x + from.width + to.x) / 2 : from.x + from.width / 2;
        const y = vertical ? from.y + from.height / 2 : (from.y + from.height + to.y) / 2;
        await page.mouse.move(x, y, { steps: 5 });
        await expect(menu.locator('[role="menu"]:hover')).toHaveCount(1);
        await panel.getByRole('menuitem').last().hover();
        await expect(trigger).toHaveAttribute('aria-expanded', 'true');
        await page.mouse.move(1, 1);
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
}

/**
 * Controls the interval between keystrokes so the test can verify that closing the menu separates
 * two searches independently of browser speed or the typing timeout.
 */
test('Navigation Menu starts a new search after reopening', async ({ page }) => {
    const menu = await menuExample(page);
    await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
    const trigger = menu.getByRole('menuitem', { name: 'Products', exact: true });
    const actions = menu.getByRole('menu').getByRole('menuitem', { disabled: false });
    await trigger.press('ArrowDown');
    await expect(actions.first()).toBeFocused();
    await page.keyboard.press('e');
    await expect(actions.nth(1)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await trigger.press('ArrowDown');
    await expect(actions.first()).toBeFocused();
    await page.keyboard.press('t');
    await expect(actions.last()).toBeFocused({ timeout: 2000 });
});

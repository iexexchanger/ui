import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Loads the example in the showcase shell. Wait for fonts before measuring so label widths do not
 * depend on first-frame timing.
 *
 * @param page The browser page with the interactive example.
 * @param width Viewport width in CSS pixels.
 * @returns The example card and its settings.
 */
async function toolbarExample(page: Page, width = 1280): Promise<Locator> {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/toolbar');
    const example = page.locator('iex-toolbar-detailed-examples');
    await expect(example.locator('ui-toolbar-main')).toBeVisible();
    await page.evaluate(
        /**
         * Waits for final glyph metrics before measuring button bounds.
         */
        async () => {
            await document.fonts.ready;
        },
    );
    return example;
}

/**
 * Measures the hit target separately from the chevron so resizing the icon cannot
 * inadvertently change the usable height or move adjacent labels.
 */
test('Toolbar keeps menu spacing consistent in both modes', async ({
    page,
}: {
    page: Page;
}): Promise<void> => {
    const example = await toolbarExample(page);
    const trigger = example.locator('ui-navigation-menu-trigger button');
    for (const compact of [false, true]) {
        if (compact) {
            await example.getByRole('button', { name: 'Compact mode' }).click();
        }
        const bounds = await trigger.evaluate(
            /**
             * Measures the visible label and icon in the same coordinate system.
             * The example has one trigger, so the list's column gap gives the item spacing.
             */
            (
                button: Element,
            ): {
                height: number;
                padding: number;
                arrow: number;
                gap: number;
                distance: number;
                spacing: number;
            } => {
                const icon = button.querySelector('ui-icon');
                const label = icon?.previousElementSibling;
                const list = button.closest('[role="menubar"]');
                if (!icon?.parentElement || !label || !list) {
                    throw new Error('Expected a menu trigger with a label and a chevron.');
                }
                const arrow = icon.getBoundingClientRect();
                return {
                    height: button.getBoundingClientRect().height,
                    padding: parseFloat(getComputedStyle(button).paddingInlineStart),
                    arrow: arrow.width,
                    gap: parseFloat(getComputedStyle(icon.parentElement).columnGap),
                    distance: arrow.left - label.getBoundingClientRect().right,
                    spacing: parseFloat(getComputedStyle(list).columnGap),
                };
            },
        );
        // Firefox can round each viewport coordinate to a different fraction of a pixel.
        const { distance, ...metrics } = bounds;
        expect.soft(metrics).toEqual({ height: 40, padding: 14, arrow: 12, gap: 8, spacing: 6 });
        expect.soft(distance).toBeCloseTo(8, 3);
    }
});

/**
 * Captures layout in CSS pixels at a single point on the toolbar's timeline.
 */
interface ToolbarFrame {
    contacts: number;
    padding: number;
    width: number;
}

/**
 * Checks that the rows move together while the shell follows on collapse and leads
 * on expansion. Seeking the browser's own transitions avoids wall-clock timing races.
 */
test('Toolbar folds the rows before narrowing and widens before unfolding', async ({
    page,
}: {
    page: Page;
}): Promise<void> => {
    const example = await toolbarExample(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const frames = await example.evaluate(
        /**
         * Sets a relative compact width so both endpoints fit even in a narrow preview.
         * Each frame uses the same clock for every transition in the toolbar.
         */
        async (root: Element): Promise<ToolbarFrame[]> => {
            const shell = root.querySelector<HTMLElement>('ui-toolbar-shell');
            const contacts = root.querySelector('ui-toolbar-topbar');
            const main = root.querySelector('ui-toolbar-main');
            const toggle = root.querySelector<HTMLButtonElement>('[aria-label="Compact mode"]');
            if (!shell || !contacts || !main || !toggle) {
                throw new Error('Expected a two-row toolbar with a compact mode toggle.');
            }
            shell.style.setProperty('--ui-toolbar-compact-width', '80%');

            /**
             * Reads the main row's padding independently of its content height.
             */
            const measure = (): ToolbarFrame => ({
                contacts: contacts.getBoundingClientRect().height,
                padding: parseFloat(getComputedStyle(main).paddingTop),
                width: shell.getBoundingClientRect().width,
            });

            /**
             * Samples the first third of the transition before settling at the target.
             * The next toggle starts from that settled layout.
             */
            const toggleAndSample = async (): Promise<ToolbarFrame> => {
                toggle.click();
                await new Promise(requestAnimationFrame);
                const transitions = shell.getAnimations({ subtree: true });
                let duration = 0;
                for (const transition of transitions) {
                    transition.pause();
                    const endTime = transition.effect?.getComputedTiming().endTime ?? 0;
                    duration = Math.max(duration, Number(endTime));
                }
                for (const transition of transitions) {
                    transition.currentTime = duration / 3;
                }
                const sample = measure();
                for (const transition of transitions) {
                    transition.finish();
                }
                return sample;
            };

            const start = measure();
            const folding = await toggleAndSample();
            const compact = measure();
            const unfolding = await toggleAndSample();
            return [start, folding, compact, unfolding, measure()];
        },
    );
    const [start, folding, compact, unfolding, restored] = frames;
    expect(restored).toEqual(start);
    expect(compact.width).toBeLessThan(start.width);
    for (const sample of [folding, unfolding]) {
        const contacts = sample.contacts / start.contacts;
        const padding = (sample.padding - compact.padding) / (start.padding - compact.padding);
        const width = (sample.width - compact.width) / (start.width - compact.width);
        expect(contacts).toBeGreaterThan(0);
        expect(contacts).toBeLessThan(1);
        expect(Math.abs(contacts - padding)).toBeLessThan(0.03);
        expect(width).toBeGreaterThan(contacts + 0.15);
        expect(width).toBeLessThan(1);
    }
});

for (const scenario of [
    { width: 1280, narrow: false, rtl: false },
    { width: 1280, narrow: true, rtl: false },
    { width: 1280, narrow: true, rtl: true },
    { width: 320, narrow: false, rtl: false },
    { width: 320, narrow: false, rtl: true },
]) {
    const label = scenario.narrow ? '360px on desktop' : scenario.width + 'px';

    /**
     * Measures slots and their visible actions. A menu button that extends from a compressed slot
     * over the logo could otherwise go unnoticed.
     */
    test(`Toolbar aligns the header at ${label} in ${scenario.rtl ? 'RTL' : 'LTR'}`, async ({
        page,
    }) => {
        const example = await toolbarExample(page, scenario.width);
        if (scenario.narrow) {
            await page.getByRole('button', { name: 'Compact preview' }).click();
            await expect(page.locator('.component-preview-stage')).toHaveClass(/is-compact/);
        }
        if (scenario.rtl) {
            await page.getByRole('button', { name: 'Right-to-left preview' }).click();
            await expect(example.locator('ui-toolbar-main')).toHaveCSS('direction', 'rtl');
        }
        for (const compact of [false, true]) {
            if (compact) await example.getByRole('button', { name: 'Compact mode' }).click();
            const topbar = example.locator('ui-toolbar-topbar');
            await expect(topbar).toHaveAttribute('data-collapsed', String(compact));
            const dimensions = await example.locator('ui-toolbar-main').evaluate(
                /**
                 * Measures gaps between interactive targets in either writing direction.
                 *
                 * @param row The visible primary row.
                 * @returns Edge distances, gaps, alignment offsets, and overflow.
                 */
                (row) => {
                    const brand = row.querySelector('ui-toolbar-brand > :first-child');
                    const center = row.querySelector('ui-navigation-menu-trigger button');
                    const action = row.querySelector('ui-toolbar-actions > :first-child');
                    if (!brand || !center || !action) throw new Error('Header elements not found.');
                    const outer = row.getBoundingClientRect();
                    const menu = center.getBoundingClientRect();
                    const logo = brand.getBoundingClientRect();
                    const cta = action.getBoundingClientRect();
                    const [left, right] = logo.left < cta.left ? [logo, cta] : [cta, logo];
                    let vertical = 0;
                    for (const item of [logo, cta, menu]) {
                        const delta = (item.top + item.bottom - outer.top - outer.bottom) / 2;
                        vertical = Math.max(vertical, Math.abs(delta));
                    }
                    return {
                        edge: Math.min(left.left - outer.left, outer.right - right.right),
                        gap: Math.min(menu.left - left.right, right.left - menu.right),
                        offset: Math.abs((menu.left + menu.right - outer.left - outer.right) / 2),
                        vertical,
                        rowOverflow: row.scrollWidth - row.clientWidth,
                        pageOverflow: document.documentElement.scrollWidth - innerWidth,
                    };
                },
            );
            expect.soft(dimensions.edge).toBeGreaterThanOrEqual(8);
            expect.soft(dimensions.gap).toBeGreaterThanOrEqual(5.5);
            expect.soft(dimensions.offset).toBeLessThan(1);
            expect.soft(dimensions.vertical).toBeLessThan(1);
            expect.soft(dimensions.rowOverflow).toBeLessThanOrEqual(1);
            expect.soft(dimensions.pageOverflow).toBeLessThanOrEqual(0);
        }
    });
}

/**
 * Checks focus when an external update collapses the top bar. Hiding a utility link must keep
 * keyboard navigation within the header.
 */
test('Toolbar moves focus to the primary row when the active link collapses', async ({ page }) => {
    const example = await toolbarExample(page);
    const topbar = example.locator('ui-toolbar-topbar');
    const help = topbar.getByRole('link', { name: 'Help' });
    await help.focus();
    await expect(help).toBeFocused();
    await example.getByRole('button', { name: 'Compact mode' }).evaluate(
        /**
         * Switches modes without first moving focus to the settings button.
         *
         * @param button Compact mode toggle.
         */
        (button) => {
            if (!(button instanceof HTMLButtonElement)) throw new Error('Toggle not found.');
            button.click();
        },
    );
    await expect(topbar).toHaveAttribute('inert', '');
    await expect(example.locator('ui-toolbar-main :focus')).toHaveCount(1);
});

/**
 * The sticky example must not cover the documentation header or leave a blank block. Scrolling
 * within the example moves only the links.
 */
test('Toolbar stays pinned inside its own viewport without blocking the showcase', async ({
    page,
}) => {
    const example = await toolbarExample(page);
    const pin = example.getByRole('button', { name: 'Pin header' });
    const toolbar = example.locator('ui-toolbar');
    const frame = page.locator('.component-preview-frame');
    await pin.click();
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    const bounds = await toolbar.boundingBox();
    const preview = await frame.boundingBox();
    if (!bounds || !preview) throw new Error('Example viewport not found.');
    expect(bounds.y).toBeGreaterThan(preview.y);
    expect(bounds.width).toBeLessThan(preview.width);
    const viewport = example.getByRole('region', { name: 'Documentation preview' });
    const offset = await viewport.evaluate(
        /**
         * Scrolls the local list while keeping the document stationary.
         *
         * @param region The header’s own scroll region.
         * @returns Actual scroll offset in CSS pixels.
         */
        (region) => {
            region.scrollTop = region.scrollHeight;
            return region.scrollTop;
        },
    );
    expect(offset).toBeGreaterThan(30);
    const pinned = await toolbar.boundingBox();
    if (!pinned) throw new Error('The header disappeared after scrolling.');
    expect(Math.abs(pinned.y - bounds.y)).toBeLessThan(1);
    await pin.click();
    await expect(pin).toHaveAttribute('aria-pressed', 'false');
    await expect(toolbar).not.toHaveCSS('position', 'sticky');
});

/**
 * Checks the default containment policy and a toolbar that lets wheel input reach
 * its scrolling viewport when the open panel has no more content to scroll.
 */
test('Toolbar can pass wheel input through a short menu', async ({
    page,
}: {
    page: Page;
}): Promise<void> => {
    const example = await toolbarExample(page);
    const viewport = example.getByRole('region', { name: 'Documentation preview' });
    await example.getByRole('button', { name: 'Pin header' }).click();
    await example.locator('ui-navigation-menu-trigger button').hover();
    const surface = example.locator('.ui-navigation-menu-content-surface');
    await expect(surface).toBeVisible();
    await expect(surface).toHaveCSS('overscroll-behavior-y', 'contain');
    await example.locator('ui-navigation-menu-content').evaluate(
        /**
         * Opts this menu into vertical scroll chaining without changing other menus.
         */
        (panel: HTMLElement | SVGElement): void => {
            panel.style.setProperty('--ui-navigation-menu-overscroll-y', 'auto');
        },
    );
    await expect(surface).toHaveCSS('overscroll-behavior-y', 'auto');
    await surface.getByRole('menuitem').first().hover();
    await page.mouse.wheel(0, 90);
    await expect
        .poll(
            /**
             * Browser engines dispatch wheel events asynchronously, including with reduced motion.
             */
            async (): Promise<number> =>
                viewport.evaluate(
                    /**
                     * Returns the viewport's scroll position in CSS pixels.
                     */
                    (element: Element): number => element.scrollTop,
                ),
        )
        .toBeGreaterThan(0);
});

/**
 * The example links to real docs. Help must lead away from the current page, and the primary
 * action must open the installation guide.
 */
test('Toolbar opens the installation guide and includes a separate help link', async ({ page }) => {
    const example = await toolbarExample(page);
    const toolbar = example.locator('ui-toolbar');
    await expect(toolbar.getByRole('link', { name: 'Help' })).toHaveAttribute(
        'href',
        '/docs/introduction',
    );
    const install = toolbar.getByRole('link', { name: 'Install', exact: true });
    await expect(install).toHaveAttribute('href', '/docs/installation');
    await install.click();
    await expect(page).toHaveURL('/docs/installation');
});

for (const width of [320, 1280]) {
    /**
     * Follows a long menu through its final item. The focused row must remain clickable at every
     * viewport size.
     */
    test(`Toolbar keeps focus visible in a long menu at ${width}px`, async ({
        page,
        browserName,
    }) => {
        const example = await toolbarExample(page, width);
        const toggle = example.getByRole('button', { name: 'Long menu' });
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-pressed', 'true');
        const trigger = example.getByRole('menuitem', { name: 'Menu', exact: true });
        await trigger.press('ArrowDown');
        const items = example.getByRole('menu').getByRole('menuitem');
        await expect(items.first()).toBeFocused();
        await expect(items.first()).toHaveAttribute('href', '/components');
        expect(await items.count()).toBeGreaterThan(8);
        await page.keyboard.press('End');
        await expect(items.last()).toBeFocused();
        await expect(items.last()).toBeInViewport({ ratio: 0.95 });
        await expect(items.last()).toHaveAttribute('href', '/components/tree');
        await items.last().click({ trial: true });
        await page.keyboard.press('Escape');
        await expect(trigger).toBeFocused();
        // In Safari on macOS, Option+Tab includes links in the native tab order.
        const nextControl =
            browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
        await page.keyboard.press(nextControl);
        await expect(example.getByRole('link', { name: 'Install', exact: true })).toBeFocused();
    });
}

/**
 * Opening on the last item tests the first positioning frame. Only the panel should scroll. If its
 * height is still unconstrained, the browser scrolls the whole example and pushes the trigger
 * above the viewport.
 */
test('Toolbar opens the end of a long menu on the first ArrowUp', async ({ page }) => {
    const example = await toolbarExample(page);
    const toggle = example.getByRole('button', { name: 'Long menu' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    const trigger = example.getByRole('menuitem', { name: 'Menu', exact: true });
    const viewport = example.getByRole('region', { name: 'Documentation preview' });
    await trigger.press('ArrowUp');
    const last = example.getByRole('menu').getByRole('menuitem').last();
    await expect(last).toBeFocused();
    await expect(viewport).toHaveJSProperty('scrollTop', 0);
    await expect(trigger).toBeInViewport({ ratio: 0.95 });
    await expect(last).toBeInViewport({ ratio: 0.95 });
});

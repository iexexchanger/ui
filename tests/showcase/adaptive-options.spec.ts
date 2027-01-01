import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

test.use({ viewport: { width: 320, height: 830 }, reducedMotion: 'reduce' });

/**
 * Opens the public example with larger text. Keep the layout viewport fixed so enlarging the
 * text cannot increase the space available for the options or the drawer controls.
 */
async function openExamples(
    page: Page,
    family: 'select' | 'combobox',
    direction: 'rtl' | 'ltr' = 'rtl',
): Promise<void> {
    await page.goto('/components/' + family + '#examples');
    await page.evaluate(async (dir): Promise<void> => {
        document.documentElement.style.fontSize = '200%';
        document.documentElement.dir = dir;
        await document.fonts.ready;
    }, direction);
}

/**
 * Checks the label and any projected lines, including secondary text inside a flex child.
 * A one-pixel difference is possible when the browser rounds fractional widths.
 */
async function expectLabelsToFit(labels: Locator): Promise<void> {
    await expect(labels.first()).toBeVisible();
    await expect
        .poll(() =>
            labels.evaluateAll((elements) =>
                elements
                    .filter((element) => element.scrollWidth > element.clientWidth + 1)
                    .map((element) => element.textContent?.trim()),
            ),
        )
        .toEqual([]);
}

/**
 * Measures the list after clipping by the panel and the visual viewport. A virtual scrollport
 * can have a layout box even when the drawer has moved all of its rows below the screen.
 */
async function visibleListHeight(list: Locator): Promise<number> {
    return list.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const results = element.closest('.results')?.getBoundingClientRect();
        const bottom = Math.min(box.bottom, results?.bottom ?? Infinity, window.innerHeight);
        return bottom - Math.max(0, box.top, results?.top ?? 0);
    });
}

test('Select keeps long time zones readable and returns focus after a keyboard choice', async ({
    page,
}) => {
    await openExamples(page, 'select');
    const trigger = page.getByRole('combobox', { name: 'Time zone', exact: true });
    await trigger.press('Enter');
    const panel = page.getByRole('dialog');
    const labels = panel.locator('[data-slot="select-item-text"]');
    await expect(labels).toHaveCount(27);
    await expectLabelsToFit(labels);
    await expect(panel.locator('header > span')).toHaveText('Time zone');
    await expect
        .poll(() => panel.locator('header > span').evaluate((title) => title.clientWidth))
        .toBeGreaterThan(100);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(panel).toBeHidden();
    await expect(trigger).toContainText('time zone 20');
    await expect(trigger).toBeFocused();
});

test('Combobox wraps projected names and addresses without losing the selection', async ({
    page,
}) => {
    await openExamples(page, 'combobox');
    const trigger = page.getByRole('combobox', { name: 'Project member', exact: true });
    await trigger.click();
    const panel = page.getByRole('dialog');
    const options = panel.getByRole('option');
    await expect(options).toHaveCount(2);
    await expectLabelsToFit(options.locator('span'));
    await options.first().click();
    await expect(panel).toBeHidden();
    await expect(trigger).toHaveValue(/Anna/);
});

test('drawer resizing keeps search and a full virtual row in view at each height', async ({
    page,
}) => {
    await openExamples(page, 'select');
    await page.getByRole('button', { name: 'Load 5000 options' }).click();
    const trigger = page.getByRole('combobox', { name: 'Virtual selection from 5000 options' });
    await trigger.press('Enter');
    const panel = page.getByRole('dialog');
    const list = panel.getByRole('listbox');
    const option = panel.getByRole('option').first();
    await expect(option).toBeAttached();
    const rowHeight = await option.evaluate((row) => row.getBoundingClientRect().height);
    expect(rowHeight).toBeGreaterThan(40);
    const heights: number[] = [];
    for (const name of ['Expand', 'Collapse', 'Expand']) {
        const control = panel.getByRole('button', { name, exact: true });
        await expect(control).toBeInViewport({ ratio: 0.99 });
        await expect(panel.getByPlaceholder('Search', { exact: true })).toBeInViewport({
            ratio: 0.99,
        });
        await expect.poll(() => visibleListHeight(list)).toBeGreaterThanOrEqual(rowHeight - 1);
        heights.push(await visibleListHeight(list));
        await control.click();
    }
    expect(heights[1]).toBeGreaterThan(heights[0]);
    expect(heights[2]).toBeLessThan(heights[0]);
    await expect.poll(() => visibleListHeight(list)).toBeCloseTo(heights[0] ?? 0, 0);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

/**
 * Checks three hit targets on the selected row. A row can intersect the viewport while the
 * panel's scroll arrows cover the first or last line, or the list itself can be offscreen.
 */
async function expectSelectionReachable(panel: Locator): Promise<void> {
    const row = panel.getByRole('option', { selected: true });
    await expect
        .poll(() =>
            row.evaluate((element) => {
                const rect = element.getBoundingClientRect();
                const center = rect.left + rect.width / 2;
                return [rect.top + 2, rect.top + rect.height / 2, rect.bottom - 2].every((y) =>
                    element.contains(document.elementFromPoint(center, y)),
                );
            }),
        )
        .toBe(true);
}

for (const virtual of [false, true]) {
    const mode = virtual ? 'virtual' : 'projected';
    test(
        'the current ' + mode + ' option stays reachable when a drawer shrinks',
        async ({ page }) => {
            await openExamples(page, 'select', 'ltr');
            if (virtual) {
                await page.getByRole('button', { name: 'Load 5000 options' }).click();
            }
            const name = virtual ? 'Virtual selection from 5000 options' : 'Time zone';
            const trigger = page.getByRole('combobox', { name, exact: true });
            await trigger.press('Enter');
            const panel = page.getByRole('dialog');
            const list = panel.getByRole('listbox');
            await expectSelectionReachable(panel);
            const initial = await visibleListHeight(list);
            await panel.getByRole('button', { name: 'Expand', exact: true }).click();
            await expect.poll(() => visibleListHeight(list)).toBeGreaterThan(initial);
            await expectSelectionReachable(panel);
            await panel.getByRole('button', { name: 'Collapse', exact: true }).click();
            await expect.poll(() => visibleListHeight(list)).toBeLessThan(initial);
            await expectSelectionReachable(panel);
            await expect
                .poll(() => list.evaluate((element) => element.scrollWidth - element.clientWidth))
                .toBeLessThanOrEqual(1);

            // Resizing must also respect a user who has scrolled away from the current option.
            await list.evaluate((element) => element.scrollTo({ top: 0 }));
            await expect(panel.getByRole('option').first()).toBeInViewport();
            await panel.getByRole('button', { name: 'Expand', exact: true }).click();
            await expect.poll(() => visibleListHeight(list)).toBeCloseTo(initial, 0);
            await expect(list).toHaveJSProperty('scrollTop', 0);
            const next = panel.getByRole('option').first();
            await next.click();
            await expect(trigger).toBeFocused();
        },
    );
}

/**
 * Expanding this short drawer moves the upper arrow under the stationary mouse. A geometry
 * change alone must not start continuous scrolling. A deliberate hover should still work.
 */
test('a stationary pointer over Expand does not scroll the resized Select', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    await openExamples(page, 'select');
    await page.getByRole('combobox', { name: 'Time zone', exact: true }).press('Enter');
    const panel = page.getByRole('dialog');
    const list = panel.getByRole('listbox');
    await expectSelectionReachable(panel);
    await panel.getByRole('button', { name: 'Expand', exact: true }).click();
    const upper = panel.locator('[data-slot="select-scroll-up-button"]');
    await expect(upper).toBeVisible();
    await expect.poll(() => upper.evaluate((arrow) => arrow.matches(':hover'))).toBe(true);
    const offsets = await list.evaluate(async (element) => {
        const samples: number[] = [];
        for (let frame = 0; frame < 12; frame++) {
            await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
            samples.push(element.scrollTop);
        }
        return samples.slice(-6);
    });
    expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThanOrEqual(1);
    await expectSelectionReachable(panel);
    await page.mouse.move(0, 0);
    await upper.hover();
    await expect
        .poll(() => list.evaluate((element) => element.scrollTop))
        .toBeLessThan(Math.min(...offsets) - 10);
});

/**
 * Simulate an offset visual viewport without shrinking layout viewport units. This exercises
 * the same resize and scroll signals as a software keyboard without moving the browser window.
 */
async function setKeyboardHeight(page: Page, height: number): Promise<void> {
    await page.evaluate((visibleHeight) => {
        const viewport = window.visualViewport;
        if (!viewport) throw new Error('VisualViewport is unavailable.');
        Object.defineProperties(viewport, {
            height: { configurable: true, value: visibleHeight },
            offsetTop: { configurable: true, value: visibleHeight === window.innerHeight ? 0 : 64 },
            scale: { configurable: true, value: 1 },
        });
        viewport.dispatchEvent(new Event('resize'));
        viewport.dispatchEvent(new Event('scroll'));
    }, height);
}

/**
 * Check the visible viewport and actual hit targets before Playwright can scroll a
 * clipped action into view. Insets are measured from the bottom and right in CSS pixels.
 */
async function expectAboveKeyboard(target: Locator, bottom: number, right: number): Promise<void> {
    await expect
        .poll(() =>
            target.evaluate(
                (element, insets) => {
                    const rect = element.getBoundingClientRect();
                    const view = window.visualViewport;
                    if (
                        !view ||
                        rect.top < view.offsetTop - 1 ||
                        rect.bottom > view.offsetTop + view.height - insets.bottom + 1 ||
                        rect.right > window.innerWidth - insets.right + 1
                    )
                        return false;
                    return [rect.top + 2, rect.bottom - 2].every((y) =>
                        element.contains(document.elementFromPoint(rect.left + rect.width / 2, y)),
                    );
                },
                { bottom, right },
            ),
        )
        .toBe(true);
}

for (const family of ['select', 'combobox'] as const) {
    test(
        family + ' keeps search and a result above the software keyboard at double text size',
        async ({ page }) => {
            await openExamples(page, family);
            const isSelect = family === 'select';
            if (isSelect) {
                await page.getByRole('button', { name: 'Load 5000 options' }).click();
            }
            const name = isSelect ? 'Virtual selection from 5000 options' : 'Framework';
            const trigger = page.getByRole('combobox', { name, exact: true }).first();
            await trigger.click();
            const panel = page.getByRole('dialog');
            const search = panel.locator('input').first();
            const query = isSelect ? '4999' : 'Angular';
            await search.fill(query);
            const choice = panel.getByRole('option').first();
            await expect(choice).toBeVisible();
            await search.evaluate((element: HTMLInputElement) => element.setSelectionRange(1, 3));
            const initial = await panel.evaluate((element) => element.getBoundingClientRect().top);
            const close = panel.getByRole('button', { name: 'Close', exact: true });
            for (const [height, bottom, right] of [
                [360, 0, 0],
                [260, 0, 0],
                [260, 28, 24],
            ] as const) {
                await panel.evaluate(
                    (element, insets) => {
                        element.style.setProperty('--ui-drawer-safe-bottom', insets.bottom + 'px');
                        element.style.setProperty('--ui-drawer-safe-right', insets.right + 'px');
                    },
                    { bottom, right },
                );
                await setKeyboardHeight(page, height);
                await expect(search).toBeFocused();
                await expect(search).toHaveValue(query);
                await expect(search).toHaveJSProperty('selectionStart', 1);
                await expect(search).toHaveJSProperty('selectionEnd', 3);
                for (const target of [search, choice, close]) {
                    await expectAboveKeyboard(target, bottom, right);
                }
            }
            await panel.evaluate((element) => {
                element.style.removeProperty('--ui-drawer-safe-bottom');
                element.style.removeProperty('--ui-drawer-safe-right');
            });
            await setKeyboardHeight(page, 830);
            await expect
                .poll(() => panel.evaluate((element) => element.getBoundingClientRect().top))
                .toBeCloseTo(initial, 0);
            await expect(search).toBeFocused();
            await choice.click();
            await expect(panel).toBeHidden();
        },
    );
}

/**
 * Measure the space left after rendering the placeholder. Start with the border box
 * because Firefox already excludes the icon padding from a native input's clientWidth.
 *
 * @returns Spare inline space in CSS pixels, negative when text is clipped.
 */
function promptSpace(input: HTMLInputElement): number {
    const style = getComputedStyle(input);
    const context = document.createElement('canvas').getContext('2d');
    if (!context) throw new Error('Cannot measure the search prompt.');
    context.font = style.fontSize + ' ' + style.fontFamily;
    return (
        input.getBoundingClientRect().width -
        parseFloat(style.borderLeftWidth) -
        parseFloat(style.borderRightWidth) -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        context.measureText(input.placeholder).width
    );
}

for (const direction of ['ltr', 'rtl'] as const) {
    test(
        'multiple Select keeps its count and Done above the keyboard in ' + direction,
        async ({ page }) => {
            await openExamples(page, 'select', direction);
            const trigger = page.getByRole('combobox', { name: 'Multiple fruits' });
            await trigger.press('Enter');
            const panel = page.getByRole('dialog');
            const count = panel.locator('header output');
            const done = panel.getByRole('button', { name: 'Done' });
            const search = panel.getByPlaceholder('Search fruits');
            const option = panel.getByRole('option', { name: 'Banana' });
            await expect(count).toHaveText('1');
            await expect(panel).toHaveAccessibleName('Multiple fruits');
            await expect.poll(() => search.evaluate(promptSpace)).toBeGreaterThanOrEqual(0);
            await search.fill('Banana');
            await panel.evaluate((element) => {
                element.style.setProperty('--ui-drawer-safe-bottom', '28px');
                element.style.setProperty('--ui-drawer-safe-right', '24px');
            });
            await setKeyboardHeight(page, 260);
            await expectAboveKeyboard(search, 28, 24);
            await expectAboveKeyboard(option, 28, 24);
            await expect(search).toBeFocused();
            await page.keyboard.press('Enter');
            await expect(option).toHaveAttribute('aria-selected', 'true');
            await expect(count).toHaveText('2');
            await expectAboveKeyboard(count, 28, 24);
            await expectAboveKeyboard(done, 28, 24);
            // The second word can scroll, but keep the first word intact beside the count.
            const firstWordVisible = await panel.locator('header > span').evaluate((title) => {
                const text = title.firstChild;
                if (!text) throw new Error('Expected the picker title.');
                const range = document.createRange();
                range.setStart(text, 0);
                range.setEnd(text, 'Multiple'.length);
                const word = range.getBoundingClientRect();
                const box = title.getBoundingClientRect();
                return word.top >= box.top - 1 && word.bottom <= box.bottom + 1;
            });
            expect(firstWordVisible).toBe(true);
            await done.click();
            await expect(panel).toBeHidden();
            await expect(trigger).toBeFocused();
            await expect(trigger).toContainText('Banana');
        },
    );
}

test('the short virtual picker shows the whole title and search prompt', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    await openExamples(page, 'select');
    await page.getByRole('button', { name: 'Load 5000 options' }).click();
    await page
        .getByRole('combobox', { name: 'Virtual selection from 5000 options' })
        .press('Enter');
    const panel = page.getByRole('dialog');
    const heading = panel.locator('header');
    await expect
        .poll(() => heading.evaluate((node) => node.scrollHeight - node.clientHeight))
        .toBeLessThanOrEqual(1);
    const search = panel.locator('[data-ui-select-search-input]');
    await expect(search).toBeVisible();
    expect(await search.evaluate(promptSpace)).toBeGreaterThanOrEqual(0);
});

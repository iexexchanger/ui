import { expect, test, type Locator } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

/**
 * Layout after a slide transition. Sizes and gaps use CSS pixels. Visible card indexes start at
 * zero in document order.
 */
interface CarouselGeometry {
    readonly before: number;
    readonly after: number;
    readonly shift: number;
    readonly height: number;
    readonly width: number;
    readonly visible: readonly number[];
    readonly sizes: readonly number[];
    readonly cropped: number;
    readonly overflow: number;
}

/**
 * Measures cards visible within the Embla viewport. A single-axis check covers both orientations
 * and logical RTL edges.
 * @param carousel The named region of one carousel.
 * @returns Visible slide indexes and sizes, button gaps, and the number of clipped cards.
 */
async function geometry(carousel: Locator): Promise<CarouselGeometry> {
    return carousel.evaluate((root) => {
        const viewport = root.querySelector('ui-carousel-content > div')?.getBoundingClientRect();
        const previous = root.querySelector('ui-carousel-previous button')?.getBoundingClientRect();
        const next = root.querySelector('ui-carousel-next button')?.getBoundingClientRect();
        if (!viewport || !previous || !next) throw new Error('Carousel viewport or navigation buttons missing.');
        const vertical = root.getAttribute('data-orientation') === 'vertical';
        const rtl = !vertical && getComputedStyle(root).direction === 'rtl';
        const leading = rtl ? next : previous;
        const trailing = rtl ? previous : next;
        const start = vertical ? 'top' : 'left';
        const end = vertical ? 'bottom' : 'right';
        const before = viewport[start] - leading[end];
        const after = trailing[start] - viewport[end];
        const slides = Array.from(
            root.querySelectorAll('ui-carousel-item > div'),
            (slide, index) => {
                const box = slide.getBoundingClientRect();
                return { index, start: box[start], end: box[end], length: box[end] - box[start] };
            },
        );
        const visible = slides.filter(
            (slide) => slide.start < viewport[end] - 1 && slide.end > viewport[start] + 1,
        );
        const cropped = visible.filter(
            (slide) => slide.start < viewport[start] - 1 || slide.end > viewport[end] + 1,
        );
        const shifts = [leading, trailing].map((button) =>
            vertical
                ? Math.abs(button.left + button.width / 2 - viewport.left - viewport.width / 2)
                : Math.abs(button.top + button.height / 2 - viewport.top - viewport.height / 2),
        );
        return {
            before,
            after,
            shift: Math.max(...shifts),
            height: viewport.height,
            width: viewport.width,
            visible: visible.map((slide) => slide.index),
            sizes: visible.map((slide) => slide.length),
            cropped: cropped.length,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
    });
}

/**
 * Checks that both buttons sit the same distance outside the viewport.
 * @param carousel The carousel after its width and direction have changed.
 */
async function expectBalanced(carousel: Locator): Promise<void> {
    const layout = await geometry(carousel);
    expect(layout.overflow).toBe(0);
    expect(layout.before).toBeGreaterThanOrEqual(8);
    expect(Math.abs(layout.before - layout.after)).toBeLessThanOrEqual(1);
    expect(layout.shift).toBeLessThanOrEqual(1);
    expect(layout.cropped).toBe(0);
    expect(layout.sizes.length).toBeGreaterThan(0);
    expect(Math.min(...layout.sizes)).toBeGreaterThanOrEqual(48);
}

/**
 * The initial view and both extremes must show exactly two full cards. Mouse clicks and arrow keys
 * move one slide at a time.
 */
test('Vertical shows two cards and scrolls to both ends', async ({ page }) => {
    await page.goto('/components/carousel');
    const carousel = page.getByRole('region', { name: 'Vertical slides' });
    const previous = carousel.locator('ui-carousel-previous button');
    const next = carousel.locator('ui-carousel-next button');
    await expect(carousel).toBeVisible();
    const layout = await geometry(carousel);
    expect(layout.visible).toEqual([0, 1]);
    expect(layout.height).toBe(270);
    expect(Math.abs(layout.sizes[0] - layout.sizes[1])).toBeLessThanOrEqual(1);
    const gap = layout.height - layout.sizes[0] - layout.sizes[1];
    expect(gap).toBeGreaterThanOrEqual(8);
    expect(gap).toBeLessThanOrEqual(16);
    await expectBalanced(carousel);
    await expect(previous).toBeDisabled();
    await next.click();
    await expect.poll(async () => (await geometry(carousel)).visible).toEqual([1, 2]);
    await carousel.press('ArrowDown');
    await carousel.press('ArrowDown');
    await expect(next).toBeDisabled();
    await expect.poll(async () => (await geometry(carousel)).visible).toEqual([3, 4]);
    await expectBalanced(carousel);
    await carousel.press('ArrowUp');
    await previous.click();
    await expect.poll(async () => (await geometry(carousel)).visible).toEqual([1, 2]);
});

/**
 * The preview changes settings without recreating the page. Button direction, track motion, and
 * keyboard navigation must switch together.
 */
test('Carousel arrows and cards retain their layout at widths from 320 px and in RTL', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/components/carousel');
    const examples = page.locator('iex-carousel-detailed-examples ui-carousel');
    await expect(examples).toHaveCount(8);
    for (const carousel of await examples.all()) await expectBalanced(carousel);
    const overview = page.getByRole('region', { name: 'Component overview' });
    await page.getByRole('button', { name: 'Right-to-left preview' }).click();
    for (const carousel of await examples.all()) await expectBalanced(carousel);
    await overview.press('ArrowLeft');
    await expect.poll(async () => (await geometry(overview)).visible).toEqual([1]);
    await overview.press('ArrowRight');
    await expect.poll(async () => (await geometry(overview)).visible).toEqual([0]);
    await page.setViewportSize({ width: 1440, height: 900 });
    const sizes = page.getByRole('region', { name: 'Responsive slide sizes' });
    await expect.poll(async () => (await geometry(sizes)).visible).toEqual([0, 1, 2]);
    await page.getByRole('button', { name: 'Compact preview' }).click();
    await expect.poll(async () => (await geometry(sizes)).visible).toEqual([0, 1]);
    for (const carousel of await examples.all()) await expectBalanced(carousel);
});

/**
 * Both single-slide and multi-slide layouts show complete squares. Gaps use only the space between
 * neighbors, with no outer padding.
 */
test('resizing preserves complete slides and configured gaps', async ({ page }) => {
    await page.goto('/components/carousel');
    const overview = page.getByRole('region', { name: 'Component overview' });
    const sizes = page.getByRole('region', { name: 'Responsive slide sizes' });
    const spacing = page.getByRole('region', { name: 'Slide spacing' });
    await expect(overview.getByRole('group')).toHaveText(['1', '2', '3', '4', '5']);
    for (const width of [1440, 320]) {
        await page.setViewportSize({ width, height: 880 });
        const main = await geometry(overview);
        expect(main.visible).toEqual([0]);
        expect(main.width).toBeLessThanOrEqual(320);
        expect(Math.abs(main.width - main.height)).toBeLessThanOrEqual(1);
        await expectBalanced(overview);
        const visible = width === 320 ? [0, 1] : [0, 1, 2];
        for (const [carousel, gap] of [
            [sizes, 16],
            [spacing, 8],
        ] as const) {
            await expect.poll(async () => (await geometry(carousel)).visible).toEqual(visible);
            const layout = await geometry(carousel);
            for (const size of layout.sizes) {
                expect(Math.abs(size - layout.height)).toBeLessThanOrEqual(1);
            }
            const used = layout.sizes.reduce((total, size) => total + size, 0);
            expect(Math.abs(layout.width - used - gap * (visible.length - 1))).toBeLessThanOrEqual(
                1,
            );
            await expectBalanced(carousel);
        }
    }
});

/**
 * The local toggle reveals part of the next slide. Keyboard navigation must still work after
 * switching back.
 */
test('Peek reveals part of the next card only when enabled', async ({ page }) => {
    await page.goto('/components/carousel');
    const peek = page.getByRole('region', { name: 'Peek slides' });
    const toggle = page.getByRole('switch', { name: 'Peek at adjacent slides' });
    await expect(toggle).toBeVisible();
    await expect(toggle).not.toBeChecked();
    await expectBalanced(peek);
    await toggle.click();
    await expect.poll(async () => (await geometry(peek)).cropped).toBe(1);
    const preview = await geometry(peek);
    expect(preview.visible).toEqual([0, 1]);
    expect(preview.width - preview.sizes[0] - 16).toBe(48);
    await expectBalanced(page.getByRole('region', { name: 'Component overview' }));
    await toggle.press('Space');
    await expect.poll(async () => (await geometry(peek)).visible).toEqual([0]);
    await peek.press('ArrowRight');
    await expect.poll(async () => (await geometry(peek)).visible).toEqual([1]);
    await toggle.click();
    await expect.poll(async () => (await geometry(peek)).visible).toEqual([1, 2]);
    await toggle.click();
    await expect.poll(async () => (await geometry(peek)).visible).toEqual([1]);
    await expectBalanced(peek);
});

/**
 * A local RTL carousel works on an LTR page. API and plugin examples count only their own
 * transitions, ignoring navigation in other carousels.
 */
test('explicit RTL and the API and plugin counters operate independently', async ({ page }) => {
    await page.goto('/components/carousel');
    const rtl = page.getByRole('region', { name: 'Right-to-left slides' });
    await expect(rtl).toHaveCSS('direction', 'rtl');
    await expectBalanced(rtl);
    await rtl.press('ArrowLeft');
    await expect.poll(async () => (await geometry(rtl)).visible).toEqual([1]);
    await rtl.locator('ui-carousel-previous button').click();
    await expect.poll(async () => (await geometry(rtl)).visible).toEqual([0]);
    const plugin = page.getByRole('region', { name: 'Carousel plugin events' });
    const position = page.getByRole('status', { name: 'Slide position' });
    const events = page.getByRole('status', { name: 'Plugin events' });
    await expect(position).toHaveText('Slide 1 of 5');
    await expect(events).toHaveText('Plugin events: 1');
    await plugin.locator('ui-carousel-next button').click();
    await expect(position).toHaveText('Slide 2 of 5');
    await expect(events).toHaveText('Plugin events: 2');
    await plugin.press('ArrowLeft');
    await expect(position).toHaveText('Slide 1 of 5');
    await expect(events).toHaveText('Plugin events: 3');
});

/**
 * Scrolling loads this example in the shared gallery. The carousel inherits the page’s RTL
 * direction while vertical arrows stay independent of it.
 */
test('Carousel supports vertical navigation and RTL in the Data Display gallery', async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/data-display');
    await page.locator('html').evaluate((html) => html.setAttribute('dir', 'rtl'));
    await page.locator('[data-example-pending="carousel"]').scrollIntoViewIfNeeded();
    const vertical = page.getByRole('region', { name: 'Vertical slides' });
    await expect(vertical).toBeVisible();
    await expectBalanced(vertical);
    await vertical.press('ArrowDown');
    await expect.poll(async () => (await geometry(vertical)).visible).toEqual([1, 2]);
    const horizontal = page.getByRole('region', { name: 'Horizontal slides' });
    await expectBalanced(horizontal);
    await horizontal.locator('ui-carousel-next button').click();
    await expect.poll(async () => (await geometry(horizontal)).visible[0]).toBe(1);
});

/**
 * Focus stays on the active arrow at either end, even while activation is blocked.
 * Repeating the key must not move the carousel or the user to a different control.
 */
test('Carousel keeps focus on the arrow that reaches a boundary', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/carousel');
    const carousel = page.getByRole('region', { name: 'Vertical slides' });
    const previous = carousel.locator('ui-carousel-previous button');
    const next = carousel.locator('ui-carousel-next button');
    await expect(next).toBeEnabled();
    await expect(previous).toHaveJSProperty('disabled', true);
    for (const [control, visible] of [
        [next, [3, 4]],
        [previous, [0, 1]],
    ] as const) {
        await control.focus();
        for (let step = 0; step < 3; step++) {
            await page.keyboard.press('Enter');
        }
        await expect(control).toBeDisabled();
        await expect(control).toBeFocused();
        await page.keyboard.press('Space');
        await expect.poll(async () => (await geometry(carousel)).visible).toEqual(visible);
        await carousel.focus();
        await expect(control).toHaveJSProperty('disabled', true);
    }
});

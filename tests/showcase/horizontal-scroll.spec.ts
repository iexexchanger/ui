import { expect, test } from '@playwright/test';

for (const direction of ['ltr', 'rtl'] as const) {
    /**
     * Checks the showcase buttons’ bounds after native scrollend. The first keypress reveals a
     * second arrow that reduces the available width.
     */
    test(`Horizontal Scroll keeps focus between the arrows in ${direction}`, async ({
        page,
    }, info) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto('/components/horizontal-scroll');
        const strip = page.locator('iex-horizontal-scroll-detailed-examples ui-horizontal-scroll');
        const scroller = strip.locator('.ui-horizontal-scroll__scroller');
        const cards = scroller.locator('[data-ui-horizontal-scroll-item]');
        await expect(cards.first()).toBeVisible();

        await strip.evaluate((host, dir) => {
            host.setAttribute('dir', dir);
            const section = host.querySelector('section');
            const track = host.querySelector<HTMLElement>('[role="group"]');
            if (!section || !track) throw new Error('Horizontal Scroll track not found.');
            section.style.width = '200px';
            track.style.columnGap = '180px';
            for (const tile of track.querySelectorAll<HTMLElement>(
                '[data-ui-horizontal-scroll-item]',
            )) {
                tile.style.flex = '0 0 120px';
                tile.style.minWidth = '120px';
            }
        }, direction);
        await strip.scrollIntoViewIfNeeded();
        // WebKit may apply the new section width and gap on the next layout pass. At the previous
        // width the second card is already visible and needs no scrolling.
        await expect
            .poll(() =>
                scroller.evaluate((element) => {
                    const [first, second] = element.querySelectorAll(
                        '[data-ui-horizontal-scroll-item]',
                    );
                    if (!first || !second) return null;
                    const step =
                        second.getBoundingClientRect().left - first.getBoundingClientRect().left;
                    return { width: element.clientWidth, step: Math.round(Math.abs(step)) };
                }),
            )
            .toEqual({ width: 200, step: 300 });
        await cards.first().evaluate((element) => element.focus({ preventScroll: true }));
        await expect(cards.first()).toBeFocused();
        const near = direction === 'ltr' ? 'left' : 'right';
        const far = direction === 'ltr' ? 'right' : 'left';
        await expect(strip.locator('.ui-horizontal-scroll__arrow--' + near)).toHaveCount(0);
        await expect(strip.locator('.ui-horizontal-scroll__arrow--' + far)).toBeVisible();

        await scroller.evaluate((element) => {
            element.addEventListener(
                'scrollend',
                () => element.setAttribute('data-key-scroll-ended', ''),
                {
                    once: true,
                },
            );
        });
        await page.keyboard.press(direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft');
        await expect(cards.nth(1)).toBeFocused();
        await expect(scroller).toHaveAttribute('data-key-scroll-ended', '');
        await expect(strip.locator('.ui-horizontal-scroll__arrow')).toHaveCount(2);

        const dimensions = await strip.evaluate((host) => {
            const left = host
                .querySelector('.ui-horizontal-scroll__arrow--left')
                ?.getBoundingClientRect();
            const right = host
                .querySelector('.ui-horizontal-scroll__arrow--right')
                ?.getBoundingClientRect();
            const card = host
                .querySelector('[data-ui-horizontal-scroll-item]:focus')
                ?.getBoundingClientRect();
            if (!left || !right || !card)
                throw new Error('Navigation arrows or focused card not found.');
            return {
                scrollEnded: host
                    .querySelector('.ui-horizontal-scroll__scroller')
                    ?.hasAttribute('data-key-scroll-ended'),
                leftWidth: left.width,
                rightWidth: right.width,
                leftGap: card.left - left.right,
                rightGap: right.left - card.right,
            };
        });
        await info.attach('focus-geometry', {
            contentType: 'application/json',
            body: JSON.stringify({ direction, ...dimensions }),
        });
        expect(dimensions.leftWidth).toBeGreaterThan(0);
        expect(dimensions.rightWidth).toBeGreaterThan(0);
        expect(dimensions.leftGap).toBeGreaterThanOrEqual(-0.5);
        expect(dimensions.rightGap).toBeGreaterThanOrEqual(-0.5);
    });
}

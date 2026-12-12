import { expect, test, type Locator } from '@playwright/test';

/**
 * Extracts only generated tooltip, gradient, and arc IDs. Their order matters when the browser
 * reuses server markup.
 * @param html Server response before the client modules run.
 */
function chartIds(html: string): string[] {
    return [...html.matchAll(/\sid="(ui-chart-[^"]+)"/g)].map((match) => match[1]);
}

/**
 * Checks the RTL track’s rendered geometry. Two adjacent slides must fill the viewport with a 12
 * px gap and no part of a third slide showing.
 * @param carousel Named region of the carousel under test.
 * @param start Index of the first visible slide in the original item order.
 */
async function expectWholeSlides(carousel: Locator, start: number): Promise<void> {
    await expect
        .poll(() =>
            carousel.evaluate((element) => {
                const viewport = element.querySelector('ui-carousel-content > div');
                if (!viewport) return null;
                const bounds = viewport.getBoundingClientRect();
                const visible = [...element.querySelectorAll('ui-carousel-item')]
                    .map((slide, index) => ({ index, box: slide.getBoundingClientRect() }))
                    .filter(
                        ({ box }) => box.right > bounds.left + 1 && box.left < bounds.right - 1,
                    );
                if (visible.length !== 2) return null;
                const [first, second] = visible;
                return {
                    direction: getComputedStyle(viewport).direction,
                    indices: [first.index, second.index],
                    rightEdge: Math.abs(first.box.right - bounds.right) < 1,
                    leftEdge: Math.abs(second.box.left - bounds.left) < 1,
                    gap: Math.round(first.box.left - second.box.right),
                    equalWidths: Math.abs(first.box.width - second.box.width) < 1,
                };
            }),
        )
        .toEqual({
            direction: 'rtl',
            indices: [start, start + 1],
            rightEdge: true,
            leftEdge: true,
            gap: 12,
            equalWidths: true,
        });
}

/**
 * Verifies references within each chart. A matching ID elsewhere on the page cannot establish that
 * the label or fill belongs to this instance.
 * @param charts Both chart hosts in server markup order.
 */
async function expectLocalReferences(charts: Locator): Promise<void> {
    const references = await charts.evaluateAll((hosts) =>
        hosts.map((host) => {
            const cursor = host.querySelector('input[type="range"]');
            const tooltipId = host.querySelector('[role="tooltip"]')?.id;
            const ids = new Set([...host.querySelectorAll('svg [id]')].map((node) => node.id));
            const paints = [...host.querySelectorAll('[data-slot="chart-area"]')];
            const texts = [...host.querySelectorAll('textPath')];
            return {
                tooltip:
                    Boolean(tooltipId) && cursor?.getAttribute('aria-describedby') === tooltipId,
                fills: paints.map((path) => ids.has(path.getAttribute('fill')?.slice(5, -1) ?? '')),
                labels: texts.map((text) => ids.has(text.getAttribute('href')?.slice(1) ?? '')),
            };
        }),
    );
    expect(references[0]).toEqual({ tooltip: true, fills: [true, true], labels: [] });
    expect(references[1]?.tooltip).toBe(true);
    expect(references[1]?.labels.length).toBeGreaterThan(1);
    expect(references[1]?.labels.every(Boolean)).toBe(true);
}

/**
 * Pauses the client before Angular starts. In one document, check server-rendered SVGs, the RTL
 * track, and node reuse. After Embla initializes, verify that both cursors and the active slide
 * change independently.
 */
test('Chart and Carousel preserve SVGs, ARIA relationships, and two full slides during hydration', async ({
    page,
    request,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    const route = '/chart-carousel';
    const first = await request.get(route);
    const second = await request.get(route);
    expect(first.ok()).toBe(true);
    expect(second.ok()).toBe(true);
    const markup = await first.text();
    expect(markup).toContain('ngh=');
    expect(markup).toContain('data-hydrated="pending"');
    expect(markup).toContain('data-engine="pending"');
    const ids = chartIds(markup);
    expect(ids.filter((id) => id.startsWith('ui-chart-tooltip-'))).toHaveLength(2);
    expect(ids.filter((id) => id.startsWith('ui-chart-gradient-'))).toHaveLength(2);
    expect(ids.filter((id) => id.startsWith('ui-chart-guide-')).length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
    expect(chartIds(await second.text())).toEqual(ids);

    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/\.m?js(?:\?.*)?$/, async (script) => {
        await gate;
        await script.continue();
    });
    try {
        await page.goto(route, { waitUntil: 'commit' });
        const fixture = page.locator('#chart-carousel');
        const charts = fixture.locator('ui-chart');
        const cartesian = charts.first();
        const polar = charts.last();
        const traffic = cartesian.getByRole('slider', { name: 'Трафик' });
        const share = polar.getByRole('slider', { name: 'Распределение' });
        const carousel = fixture.getByRole('region', { name: 'Недели' });
        const next = carousel.locator('ui-carousel-next button');
        const previous = carousel.locator('ui-carousel-previous button');
        await expect(fixture).toHaveAttribute('data-hydrated', 'pending');
        await expect(carousel).toHaveAttribute('data-engine', 'pending');
        await expect(next).toBeDisabled();
        await expect(previous).toBeDisabled();
        await expect(traffic).toHaveAttribute('aria-valuetext', 'Март — ПК: 40, Телефон: 16');
        await expect(share).toHaveAttribute('aria-valuetext', 'Январь — ПК: 24, Телефон: 12');
        await expectLocalReferences(charts);
        await expectWholeSlides(carousel, 0);
        const nodes = await fixture
            .locator(
                'ui-chart svg, ui-chart input, [data-slot="chart-area"], [data-slot="chart-radial"], ui-carousel-content > div, ui-carousel-item',
            )
            .elementHandles();
        expect(nodes.length).toBeGreaterThan(10);

        release?.();
        await expect(fixture).toHaveAttribute('data-hydrated', 'ready');
        await expect(carousel).toHaveAttribute('data-engine', 'ready');
        await expect(carousel).toHaveAttribute('data-snaps', '3');
        for (const node of nodes) {
            expect(await node.evaluate((element) => element.isConnected)).toBe(true);
        }
        expect(
            await fixture
                .locator('[id^="ui-chart-"]')
                .evaluateAll((items) => items.map((item) => item.id)),
        ).toEqual(ids);
        await expectLocalReferences(charts);
        await expectWholeSlides(carousel, 0);

        await traffic.press('Home');
        await expect(cartesian).toHaveAttribute('data-index', '0');
        await expect(cartesian.getByRole('tooltip')).toContainText('36');
        await cartesian.getByRole('button', { name: 'Таблица трафика' }).click();
        await expect(cartesian.locator('tbody tr')).toHaveCount(3);
        await expect(cartesian.locator('tbody tr').nth(1).locator('td').first()).toHaveText('—');
        await share.press('End');
        await expect(polar).toHaveAttribute('data-index', '2');
        await expect(polar.locator('[data-slot="chart-radial"][data-active="true"]')).toHaveCount(
            2,
        );
        await expect(traffic).toHaveValue('0');
        await expect(polar.getByRole('table')).toHaveCount(0);

        await expect(previous).toBeDisabled();
        await expect(next).toBeEnabled();
        await carousel.press('ArrowLeft');
        await expect(carousel).toHaveAttribute('data-snap', '1');
        await expectWholeSlides(carousel, 1);
        await next.click();
        await expect(next).toBeDisabled();
        await expectWholeSlides(carousel, 2);
        await carousel.press('ArrowRight');
        await expectWholeSlides(carousel, 1);
        await previous.click();
        await expectWholeSlides(carousel, 0);
        await expect(previous).toBeDisabled();
        expect(errors).toEqual([]);
    } finally {
        release?.();
    }
});

import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';

import { UiChartCartesianComponent } from '@ui/components/chart/chart-cartesian.component';
import type { UiChartCartesianOptions } from '@ui/components/chart/chart-cartesian.types';
import type {
    UiChartCartesianVariant,
    UiChartRow,
    UiChartSeries,
} from '@ui/components/chart/chart.types';

const desktop: UiChartSeries = { key: 'desktop', label: 'ПК', color: 'var(--chart-1)' };
const mobile: UiChartSeries = { key: 'mobile', label: 'Телефон', color: 'var(--chart-2)' };
const categories: readonly UiChartRow[] = [
    { label: 'Пн', color: 'teal', values: [10, 30] },
    { label: 'Вт', color: 'purple', values: [null, -20] },
    { label: 'Ср', color: 'orange', values: [-5, 5] },
];

/**
 * Render an independent SVG chart without preprocessing data in the container. Inspect each series,
 * including empty categories.
 *
 * @param variant Cartesian chart type.
 * @param options Visible features, orientation, and stacking mode.
 * @param rows Categories in the original measurement order.
 * @param series Series matched to columns by position.
 */
async function chart(
    variant: UiChartCartesianVariant,
    options: UiChartCartesianOptions,
    rows: readonly UiChartRow[] = categories,
    series: readonly UiChartSeries[] = [desktop, mobile],
): Promise<{ fixture: ComponentFixture<UiChartCartesianComponent>; svg: SVGSVGElement }> {
    const fixture = TestBed.createComponent(UiChartCartesianComponent);
    fixture.componentRef.setInput('variant', variant);
    fixture.componentRef.setInput('label', 'Устройства');
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('series', series);
    fixture.componentRef.setInput('options', options);
    fixture.componentRef.setInput('activeIndex', 0);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const svg = host.querySelector('svg');
    if (!svg) throw new Error('Missing chart.');
    return { fixture, svg };
}

it('plots series on one scale with gaps only for missing observations', async () => {
    const { svg, fixture } = await chart('line', {});
    expect(svg.getAttribute('aria-label')).toBe('Устройства');
    const paths = svg.querySelectorAll('[data-slot="chart-line"]');
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute('d')?.match(/M/g)).toHaveLength(2);
    expect(paths[1].getAttribute('d')?.match(/M/g)).toHaveLength(1);
    expect(paths[1].getAttribute('stroke')).toBe(mobile.color);
    const markers = svg.querySelectorAll('[data-slot="chart-marker"]');
    expect(markers).toHaveLength(2);
    expect(markers[1].getAttribute('cy')).toBe('8');
    expect(Number(markers[0].getAttribute('cy'))).toBeGreaterThan(8);
    fixture.componentRef.setInput('activeIndex', 1);
    await fixture.whenStable();
    expect(svg.querySelectorAll('[data-slot="chart-marker"]')).toHaveLength(1);
    expect(svg.querySelector('[data-slot="chart-marker"]')?.getAttribute('cy')).toBe('152');
    expect(svg.querySelector('[data-slot="chart-line"]')).toBe(paths[0]);
});

it('separates grouped bars and stacks values of the same sign from a shared baseline', async () => {
    const { svg, fixture } = await chart('bar', {});
    const grouped = svg.querySelectorAll('[data-slot="chart-marker"]');
    expect(grouped).toHaveLength(2);
    expect(Number(grouped[0].getAttribute('cx'))).toBeLessThan(
        Number(grouped[1].getAttribute('cx')),
    );
    fixture.componentRef.setInput('options', { stacked: true });
    await fixture.whenStable();
    const stacked = svg.querySelectorAll('[data-slot="chart-marker"]');
    expect(stacked[0].getAttribute('cx')).toBe(stacked[1].getAttribute('cx'));
    expect(stacked[1].getAttribute('cy')).toBe('8');
    expect(stacked[0].getAttribute('cy')).toBe('80');
    expect(svg.querySelector('[data-slot="chart-zero"]')?.getAttribute('y1')).toBe('104');
    fixture.componentRef.setInput('activeIndex', 2);
    await fixture.whenStable();
    expect(stacked[0].getAttribute('cy')).toBe('116');
    expect(stacked[1].getAttribute('cy')).toBe('92');
    const bars = svg.querySelectorAll('[data-slot="chart-bars"]');
    expect(bars[0].getAttribute('d')?.match(/Z/g)).toHaveLength(2);
    expect(bars[1].getAttribute('d')?.match(/Z/g)).toHaveLength(3);
});

it('normalizes very large and small values within each category', async () => {
    const { svg, fixture } = await chart('area', { stacked: 'expand' }, [
        { label: 'А', color: 'teal', values: [Number.MAX_VALUE, Number.MAX_VALUE] },
        { label: 'Б', color: 'teal', values: [Number.MIN_VALUE, Number.MIN_VALUE] },
        { label: 'В', color: 'teal', values: [0, 0] },
    ]);
    const areas = svg.querySelectorAll('[data-slot="chart-area"]');
    expect(areas).toHaveLength(2);
    for (const index of [0, 1]) {
        fixture.componentRef.setInput('activeIndex', index);
        await fixture.whenStable();
        const markers = svg.querySelectorAll('[data-slot="chart-marker"]');
        expect(markers[0].getAttribute('cy')).toBe('80');
        expect(markers[1].getAttribute('cy')).toBe('8');
    }
    expect(areas[1].getAttribute('d')).toContain('80');
    expect(svg.outerHTML).not.toMatch(/NaN|Infinity/);
});

it('starts horizontal bars at a shared vertical axis', async () => {
    const { svg } = await chart('bar', { horizontal: true, stacked: true });
    const zero = svg.querySelector('[data-slot="chart-zero"]');
    expect(zero?.getAttribute('x1')).toBe(zero?.getAttribute('x2'));
    expect(zero?.getAttribute('y1')).not.toBe(zero?.getAttribute('y2'));
    const markers = svg.querySelectorAll('[data-slot="chart-marker"]');
    expect(markers[1].getAttribute('cx')).toBe('312');
    expect(markers[1].getAttribute('cy')).toBe(markers[0].getAttribute('cy'));
});

it('changes curve shape without connecting segments across gaps', async () => {
    const { svg, fixture } = await chart(
        'area',
        { curve: 'natural' },
        [
            { label: 'А', color: 'teal', values: [10] },
            { label: 'Б', color: 'teal', values: [90] },
            { label: 'В', color: 'teal', values: [50] },
            { label: 'Г', color: 'teal', values: [null] },
            { label: 'Д', color: 'teal', values: [30] },
        ],
        [desktop],
    );
    const line = svg.querySelector('[data-slot="chart-line"]');
    const area = svg.querySelector('[data-slot="chart-area"]');
    const natural = line?.getAttribute('d');
    expect(natural?.match(/C/g)).toHaveLength(2);
    expect(area?.getAttribute('d')?.match(/Z/g)).toHaveLength(2);
    fixture.componentRef.setInput('options', { curve: 'monotone' });
    await fixture.whenStable();
    const monotone = line?.getAttribute('d');
    expect(monotone?.match(/C/g)).toHaveLength(2);
    expect(monotone).not.toBe(natural);
    fixture.componentRef.setInput('options', { curve: 'step' });
    await fixture.whenStable();
    expect(line?.getAttribute('d')?.match(/H/g)).toHaveLength(4);
    expect(line?.getAttribute('d')?.match(/V/g)).toHaveLength(2);
    fixture.componentRef.setInput('options', { curve: 'step', horizontal: true });
    await fixture.whenStable();
    expect(line?.getAttribute('d')?.match(/V/g)).toHaveLength(4);
    expect(line?.getAttribute('d')?.match(/H/g)).toHaveLength(2);
    fixture.componentRef.setInput('options', { curve: 'linear' });
    await fixture.whenStable();
    expect(line?.getAttribute('d')?.match(/L/g)).toHaveLength(2);
    expect(line?.getAttribute('d')?.match(/M/g)).toHaveLength(2);
});

it('traces the previous layer in reverse to close a stacked area', async () => {
    const { svg } = await chart('area', { curve: 'monotone', stacked: true }, [
        { label: 'A', color: 'teal', values: [1, 5] },
        { label: 'B', color: 'teal', values: [3, 2] },
        { label: 'C', color: 'teal', values: [2, 1] },
    ]);
    const areas = svg.querySelectorAll('[data-slot="chart-area"]');
    expect(areas[1].getAttribute('d')?.match(/C/g)).toHaveLength(4);
    expect(areas[1].getAttribute('d')).not.toContain(' 152');
    expect(areas[0].getAttribute('d')).toContain(' 152');
});

/**
 * Closing a picker can uncover the SVG without any motion. Keep the selected datum
 * until the user actually moves the pointer or clicks the plot.
 */
it('ignores stationary pointer entry when a menu closes over the plot', async (): Promise<void> => {
    const { svg, fixture } = await chart('line', {});
    const picked = vi.fn();
    fixture.componentInstance.pick.subscribe(picked);
    const bounds = vi
        .spyOn(svg, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(50, 20, 640, 320));
    const point = { clientX: 60, clientY: 140, pointerType: 'mouse' };
    const menu = document.createElement('div');
    for (const relatedTarget of [menu, null]) {
        svg.dispatchEvent(new PointerEvent('pointerenter', { ...point, relatedTarget }));
        await fixture.whenStable();
        expect(picked).not.toHaveBeenCalled();
    }
    expect(bounds).not.toHaveBeenCalled();
    svg.dispatchEvent(new PointerEvent('pointermove', point));
    await fixture.whenStable();
    expect(picked).toHaveBeenCalledWith(0);
    svg.dispatchEvent(new MouseEvent('click', point));
    await fixture.whenStable();
    expect(picked).toHaveBeenCalledTimes(2);
    svg.dispatchEvent(new PointerEvent('pointerenter', { ...point, pointerType: 'touch' }));
    await fixture.whenStable();
    expect(picked).toHaveBeenCalledTimes(3);
});

it('resolves the original index on hover and click with SVG margins and RTL', async () => {
    const { svg, fixture } = await chart('line', {});
    const indexes: number[] = [];
    fixture.componentInstance.pick.subscribe((index) => indexes.push(index));
    const bounds = vi
        .spyOn(svg, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(50, 20, 640, 320));
    svg.dispatchEvent(new MouseEvent('pointerenter', { clientX: 60, clientY: 140 }));
    await fixture.whenStable();
    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: 370, clientY: 30 }));
    await fixture.whenStable();
    svg.dispatchEvent(new MouseEvent('click', { clientX: 680, clientY: 100 }));
    await fixture.whenStable();
    expect(indexes).toEqual([0, 1, 2]);
    svg.parentElement?.setAttribute('dir', 'rtl');
    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: 60, clientY: 110 }));
    await fixture.whenStable();
    expect(indexes.at(-1)).toBe(2);

    fixture.componentRef.setInput('options', { horizontal: true });
    await fixture.whenStable();
    svg.dispatchEvent(new MouseEvent('click', { clientX: 60, clientY: 36 }));
    await fixture.whenStable();
    expect(indexes.at(-1)).toBe(0);
    bounds.mockReturnValue(new DOMRect());
    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: 300, clientY: 110 }));
    await fixture.whenStable();
    expect(indexes).toEqual([0, 1, 2, 2, 0]);
    bounds.mockRestore();
});

it('thins both axes and grid lines while retaining source indexes in labels', async () => {
    const rows = Array.from({ length: 90 }, (_, index) => ({
        label: 'День ' + index,
        values: [index, 90 - index],
        color: 'teal',
    }));
    const tickFormatter = vi.fn((label: string, index: number) => label.slice(0, 1) + index);
    const { svg, fixture } = await chart(
        'area',
        {
            axis: 'both',
            grid: 'both',
            stacked: 'expand',
            tickFormatter,
        },
        rows,
    );
    const ticks = svg.querySelectorAll('[data-slot="chart-category"]');
    expect(ticks.length).toBeGreaterThanOrEqual(4);
    expect(ticks.length).toBeLessThanOrEqual(7);
    expect(tickFormatter).toHaveBeenCalledTimes(ticks.length);
    expect(tickFormatter).toHaveBeenLastCalledWith('День 89', 89);
    expect(ticks[0].textContent).toBe('Д0');
    expect(ticks[ticks.length - 1].textContent).toBe('Д89');
    expect(svg.querySelector('[data-slot="chart-grid"]')?.getAttribute('d')).toMatch(/H.*V/);
    expect(svg.textContent).toContain('100%');
    expect(svg.querySelectorAll('*').length).toBeLessThan(35);
    fixture.componentRef.setInput('activeIndex', 12);
    await fixture.whenStable();
    expect(tickFormatter).toHaveBeenCalledTimes(ticks.length);
    fixture.componentRef.setInput('options', { axis: true, grid: true, horizontal: true });
    await fixture.whenStable();
    const horizontal = svg.querySelectorAll('[data-slot="chart-category"]');
    expect(horizontal[0].getAttribute('x')).toBe(horizontal[1].getAttribute('x'));
    expect(horizontal[0].getAttribute('y')).not.toBe(horizontal[1].getAttribute('y'));
    expect(svg.querySelector('[data-slot="chart-grid"]')?.getAttribute('d')).not.toContain('H');
    expect(svg.querySelector('[data-slot="chart-value-tick"]')).toBeNull();
});

it('formats bar end labels without rebuilding markup on pointer movement', async () => {
    const formatter = vi.fn((value: number) => value + ' кг');
    const { svg, fixture } = await chart(
        'bar',
        {
            horizontal: true,
            labels: 'both',
            marker: false,
        },
        categories,
        [{ ...desktop, formatter }],
    );
    expect(svg.querySelector('[data-slot="chart-marker"]')).toBeNull();
    expect(svg.textContent).toContain('Пн');
    expect(svg.textContent).toContain('10 кг');
    expect(svg.textContent).toContain('-5 кг');
    expect(svg.textContent).not.toContain('Вт');
    expect(formatter).toHaveBeenCalledTimes(2);
    fixture.componentRef.setInput('activeIndex', 2);
    await fixture.whenStable();
    expect(formatter).toHaveBeenCalledTimes(2);
    fixture.componentRef.setInput('options', { labels: 'category' });
    await fixture.whenStable();
    expect(svg.textContent).toContain('Ср');
    expect(svg.textContent).not.toContain('кг');
    expect(formatter).toHaveBeenCalledTimes(2);
});

it('isolates gradients across series and charts with identical names', async () => {
    const { svg, fixture } = await chart('area', { gradient: true });
    const second = await chart('area', { gradient: true, horizontal: true });
    const gradients = svg.querySelectorAll('linearGradient');
    const other = second.svg.querySelectorAll('linearGradient');
    expect(gradients).toHaveLength(2);
    expect(new Set([...gradients, ...other].map((element) => element.id)).size).toBe(4);
    expect(gradients[0].querySelector('stop')?.getAttribute('stop-color')).toBe(desktop.color);
    expect(gradients[1].getAttribute('x2')).not.toBe(other[1].getAttribute('x2'));
    expect(svg.querySelector('[data-slot="chart-area"]')?.getAttribute('fill')).toBe(
        'url(#' + gradients[0].id + ')',
    );
    fixture.componentRef.setInput('options', {});
    await fixture.whenStable();
    expect(svg.querySelector('defs')).toBeNull();
    expect(svg.querySelector('[data-slot="chart-area"]')?.getAttribute('fill')).toBe(desktop.color);
});

it('groups markers by color and keeps paths compact for thousands of points', async () => {
    const rows = Array.from({ length: 5000 }, (_, index) => categories[index % categories.length]);
    const { svg, fixture } = await chart('line', { dots: 'colored', marker: false }, rows, [
        desktop,
    ]);
    const dots = svg.querySelectorAll('[data-slot="chart-dots"]');
    expect(dots).toHaveLength(2);
    expect(dots[0].getAttribute('fill')).toBe('teal');
    expect(dots[1].getAttribute('fill')).toBe('orange');
    expect(dots[0].getAttribute('d')?.match(/M/g)).toHaveLength(1667);
    expect(svg.querySelectorAll('*').length).toBeLessThan(9);
    fixture.componentRef.setInput('options', { dots: 'diamond' });
    await fixture.whenStable();
    const diamonds = svg.querySelectorAll('[data-slot="chart-dots"]');
    expect(diamonds).toHaveLength(1);
    expect(diamonds[0].getAttribute('d')).toContain('Z');
    expect(diamonds[0].getAttribute('fill')).toBe(desktop.color);
});

it('highlights only the selected bar and keeps internal stack edges square', async () => {
    const { svg, fixture } = await chart(
        'bar',
        {
            colors: true,
            active: true,
            radius: 5,
            horizontal: true,
        },
        categories,
        [mobile],
    );
    const bars = svg.querySelectorAll('[data-slot="chart-bars"]');
    expect(bars).toHaveLength(2);
    expect(bars[0].getAttribute('fill')).toBe('teal');
    expect(bars[1].getAttribute('fill')).toBe('orange');
    expect(bars[1].getAttribute('d')).toContain('Q');
    expect(svg.querySelector('[data-slot="chart-active-bar"]')?.getAttribute('d')).toBe(
        bars[0].getAttribute('d'),
    );
    fixture.componentRef.setInput('activeIndex', 2);
    await fixture.whenStable();
    expect(svg.querySelector('[data-slot="chart-active-bar"]')?.getAttribute('d')).toBe(
        bars[1].getAttribute('d'),
    );
    fixture.componentRef.setInput('series', [desktop, mobile]);
    fixture.componentRef.setInput('options', { stacked: true, radius: 500 });
    await fixture.whenStable();
    const layers = svg.querySelectorAll('[data-slot="chart-bars"]');
    expect(layers[0].getAttribute('d')?.match(/Q/g)).toHaveLength(2);
    expect(layers[1].getAttribute('d')?.match(/Q/g)).toHaveLength(6);
    expect(svg.querySelector('[data-slot="chart-active-bar"]')).toBeNull();
    expect(svg.outerHTML).not.toMatch(/NaN|Infinity/);
});

it('shows all seven abbreviated weekdays on the weekly axis', async () => {
    const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const rows = week.map((label, index) => ({ label, color: 'teal', values: [index] }));
    const { svg } = await chart('line', { axis: true }, rows, [desktop]);
    const days = svg.querySelectorAll('[data-slot="chart-category"]');
    expect(Array.from(days, (day) => day.textContent)).toEqual(week);
});

it('places the month inside a long bar and its value beyond the end', async () => {
    const { svg } = await chart(
        'bar',
        { horizontal: true, labels: 'both' },
        [
            { label: 'January', values: [250], color: 'teal' },
            { label: 'February', values: [130], color: 'teal' },
        ],
        [desktop],
    );
    const labels = Array.from(svg.querySelectorAll('[data-slot="chart-label"]'));
    const month = labels.find((label) => label.textContent === 'January');
    const number = labels.find((label) => label.textContent === '250');
    const zero = Number(svg.querySelector('[data-slot="chart-zero"]')?.getAttribute('x1'));
    const value = Number(svg.querySelector('[data-slot="chart-marker"]')?.getAttribute('cx'));
    expect(month).toBeDefined();
    expect(number).toBeDefined();
    expect(zero).toBeLessThan(16);
    expect(Number(month?.getAttribute('x'))).toBeGreaterThan(zero);
    expect(Number(month?.getAttribute('x'))).toBeLessThan(value);
    expect(Number(number?.getAttribute('x'))).toBeGreaterThan(value);
    expect(month?.getAttribute('fill')).toBe('var(--background)');
});

it.each([true, false])(
    'returns both edges of a rounded bar to the baseline (horizontal=%s)',
    async (horizontal) => {
        const { svg } = await chart(
            'bar',
            { horizontal, radius: 5 },
            [
                { label: 'Январь', values: [100], color: 'teal' },
                { label: 'Февраль', values: [-100], color: 'teal' },
            ],
            [desktop],
        );
        const zero = svg
            .querySelector('[data-slot="chart-zero"]')
            ?.getAttribute(horizontal ? 'x1' : 'y1');
        const bars = svg
            .querySelector('[data-slot="chart-bars"]')
            ?.getAttribute('d')
            ?.split('Z')
            .filter(Boolean);
        expect(bars).toHaveLength(2);
        for (const bar of bars ?? []) {
            expect(bar.endsWith((horizontal ? 'H' : 'V') + zero)).toBe(true);
        }
    },
);

it('keeps date labels evenly spaced when insetting the endpoints', async () => {
    const rows = Array.from({ length: 90 }, (_, index) => ({
        label: 'День ' + (index + 1),
        color: 'teal',
        values: [index],
    }));
    const { svg } = await chart('area', { axis: true }, rows, [desktop]);
    const ticks = svg.querySelectorAll('[data-slot="chart-category"]');
    const x = Array.from(ticks, (tick) => Number(tick.getAttribute('x')));
    const step = (x[x.length - 1] - x[0]) / (x.length - 1);
    for (const [index, position] of x.entries()) {
        // The nearest day must fall within half of the original sampling interval.
        expect(Math.abs(position - x[0] - index * step)).toBeLessThanOrEqual(160 / rows.length);
    }
});

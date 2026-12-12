import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { UiChartPolarComponent } from '@ui/components/chart/chart-polar.component';
import type { UiChartPolarOptions } from '@ui/components/chart/chart-polar.types';
import type {
    UiChartPolarVariant,
    UiChartRow,
    UiChartSeries,
} from '@ui/components/chart/chart.types';

const series: readonly UiChartSeries[] = [
    { key: 'first', label: 'Первый', color: 'var(--a)' },
    { key: 'second', label: 'Второй', color: 'var(--b)' },
];

/**
 * Color rows distinctly to track source indexes across gaps.
 *
 * @param values Values from multiple series for one category.
 * @param index Original array index.
 */
function row(values: readonly (number | null)[], index: number): UiChartRow {
    return { label: 'Строка ' + index, values, color: 'var(--item-' + index + ')' };
}

/**
 * Render directly through the internal UiChart contract.
 *
 * @param variant Chart type, with additional settings supplied through options.
 * @param values Observations in source order.
 * @param options Geometry and label settings.
 */
async function render(
    variant: UiChartPolarVariant,
    values: readonly (readonly (number | null)[])[],
    options: UiChartPolarOptions = {},
): Promise<ComponentFixture<UiChartPolarComponent>> {
    const fixture = TestBed.createComponent(UiChartPolarComponent);
    fixture.componentRef.setInput('variant', variant);
    fixture.componentRef.setInput('label', 'Категории');
    fixture.componentRef.setInput('rows', values.map(row));
    fixture.componentRef.setInput('series', series.slice(0, values[0]?.length ?? 1));
    fixture.componentRef.setInput('options', options);
    await fixture.whenStable();
    return fixture;
}

it('draws a full circle with two arcs and preserves original indexes across gaps', async () => {
    const fixture = await render('pie', [[null], [0], [-3], [10], [NaN]]);
    const root: HTMLElement = fixture.nativeElement;
    const paths = root.querySelectorAll('[data-slot="chart-sector"]');
    expect(paths).toHaveLength(1);
    expect(paths[0].getAttribute('d')?.match(/A/g)).toHaveLength(2);
    expect(paths[0].getAttribute('fill')).toBe('var(--item-3)');
    expect(root.querySelector('svg[role="img"]')?.getAttribute('aria-label')).toBe('Категории');
    const picked = vi.fn();
    fixture.componentInstance.pick.subscribe(picked);
    paths[0].dispatchEvent(new Event('pointerenter'));
    paths[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(picked.mock.calls).toEqual([[3], [3]]);
});

it('shares slice boundaries and avoids overflow when summing large values', async () => {
    const big = Number.MAX_VALUE;
    const fixture = await render('pie', [[big], [big], [Infinity]], { separator: false });
    const root: HTMLElement = fixture.nativeElement;
    const paths = root.querySelectorAll('[data-slot="chart-sector"]');
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute('stroke')).toBe('none');
    expect(paths[0].getAttribute('d')).not.toBe(paths[1].getAttribute('d'));
    expect(root.querySelector('svg')?.innerHTML).not.toMatch(/NaN|Infinity/);
    fixture.componentRef.setInput('rows', [[0], [null]].map(row));
    await fixture.whenStable();
    expect(root.querySelectorAll('[data-slot="chart-sector"]')).toHaveLength(0);
});

it('updates the selected sector and center label without reformatting other slices', async () => {
    const format = vi.fn((datum: UiChartRow) => datum.label);
    const fixture = await render('donut', [[25], [75]], {
        active: true,
        center: 'active',
        labelFormatter: format,
        labelLines: true,
    });
    const root: HTMLElement = fixture.nativeElement;
    const first = root.querySelector('[data-slot="chart-sector"]');
    const path = first?.getAttribute('d');
    expect(path).toMatch(/A.*A/);
    expect(root.querySelectorAll('[data-slot="chart-label-line"]')).toHaveLength(2);
    expect(root.querySelectorAll('[data-slot="chart-label"]')).toHaveLength(2);
    expect(format).toHaveBeenCalledTimes(2);
    fixture.componentRef.setInput('activeIndex', 0);
    await fixture.whenStable();
    expect(first?.getAttribute('data-active')).toBe('true');
    expect(first?.getAttribute('d')).not.toBe(path);
    expect(root.querySelector('[data-slot="chart-center"]')?.textContent).toBe('25');
    expect(root.querySelector('[data-slot="chart-center-label"]')?.textContent).toBe('Строка 0');
    fixture.componentRef.setInput('activeIndex', 1);
    await fixture.whenStable();
    expect(first?.getAttribute('d')).toBe(path);
    expect(root.querySelector('[data-slot="chart-center"]')?.textContent).toBe('75');
    expect(format).toHaveBeenCalledTimes(2);
});

it('computes series shares separately, separates rings, and formats the total', async () => {
    const fixture = await render(
        'donut',
        [
            [25, 0],
            [75, 100],
        ],
        {
            stacked: true,
            center: 'total',
            centerLabel: 'Всего',
            labels: 'percent',
            labelPosition: 'inside',
        },
    );
    const root: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('series', [
        { ...series[0], formatter: (n: number) => n + ' шт.' },
        series[1],
    ]);
    await fixture.whenStable();
    const paths = root.querySelectorAll('[data-slot="chart-sector"]');
    expect(paths).toHaveLength(3);
    expect(paths[2].getAttribute('d')?.match(/A/g)).toHaveLength(4);
    expect(root.querySelector('[data-slot="chart-center"]')?.textContent).toBe('200 шт.');
    expect(root.querySelector('[data-slot="chart-center-label"]')?.textContent).toBe('Всего');
    expect(
        Array.from(root.querySelectorAll('[data-slot="chart-label"]'), (el) => el.textContent),
    ).toEqual(['25%', '75%', '100%']);
    expect(root.querySelector('[data-slot="chart-label-line"]')).toBeNull();
});

it('treats labels as text and separates crowded outer labels', async () => {
    const fixture = await render('pie', [[1], [1], [1], [1], [90]], {
        labelFormatter: () => '<i>A</i>',
    });
    const root: HTMLElement = fixture.nativeElement;
    const labels = Array.from(root.querySelectorAll('[data-slot="chart-label"]'));
    expect(labels).toHaveLength(5);
    expect(labels[0].textContent).toBe('<i>A</i>');
    expect(root.querySelector('svg i')).toBeNull();
    const right = labels
        .filter((el) => Number(el.getAttribute('x')) > 0)
        .map((el) => Number(el.getAttribute('y')))
        .sort((a, b) => a - b);
    expect(right.length).toBeGreaterThan(1);
    for (let index = 1; index < right.length; index++) {
        expect(right[index] - right[index - 1]).toBeGreaterThanOrEqual(12);
    }
});

it('uses one radial bar scale, keeps the zero track, and preserves order', async () => {
    const fixture = await render('radial', [[25], [null], [50], [-1], [0]], {
        max: 100,
        rounded: true,
        grid: 'circle',
        labels: 'percent',
    });
    const root: HTMLElement = fixture.nativeElement;
    const tracks = root.querySelectorAll('[data-slot="chart-track"]');
    const bars = root.querySelectorAll('[data-slot="chart-radial"]');
    expect(tracks).toHaveLength(3);
    expect(bars).toHaveLength(2);
    expect(bars[0].getAttribute('d')).toContain('Q');
    expect(bars[1].getAttribute('fill')).toBe('var(--item-2)');
    expect(root.querySelector('[data-slot="chart-grid"]')).not.toBeNull();
    const picked = vi.fn();
    fixture.componentInstance.pick.subscribe(picked);
    tracks[2].dispatchEvent(new Event('pointerenter'));
    await fixture.whenStable();
    expect(picked).toHaveBeenCalledExactlyOnceWith(4);
    expect(root.textContent).toContain('25%');
    expect(root.textContent).toContain('50%');
    fixture.componentRef.setInput('options', { max: 100, track: false, rounded: false });
    await fixture.whenStable();
    expect(root.querySelector('[data-slot="chart-track"]')).toBeNull();
    expect(root.querySelector('[data-slot="chart-grid"]')).toBeNull();
    expect(bars[0].getAttribute('d')).not.toContain('Q');
});

it('colors stacked series separately on a shared semicircle and totals their values', async () => {
    const fixture = await render('radial', [[20, 30]], {
        stacked: true,
        center: 'total',
        centerLabel: 'Пользователи',
        innerRadius: 70,
        startAngle: -90,
        endAngle: 90,
    });
    const root: HTMLElement = fixture.nativeElement;
    const bars = root.querySelectorAll('[data-slot="chart-radial"]');
    expect(bars).toHaveLength(2);
    expect(root.querySelectorAll('[data-slot="chart-track"]')).toHaveLength(1);
    expect(Array.from(bars, (bar) => bar.getAttribute('fill'))).toEqual(
        series.map((item) => item.color),
    );
    expect(root.querySelector('[data-slot="chart-center"]')?.textContent).toBe('50');
    expect(root.querySelector('[data-slot="chart-center-label"]')?.textContent).toBe(
        'Пользователи',
    );
    expect(root.querySelector('svg')?.viewBox.baseVal.height).toBeLessThan(240);
    fixture.componentRef.setInput('rows', [[Number.MAX_VALUE, Number.MAX_VALUE]].map(row));
    await fixture.whenStable();
    expect(root.querySelectorAll('[data-slot="chart-radial"]')).toHaveLength(2);
    expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
});

it('handles reverse direction, value limits, and nonnumeric radius options', async () => {
    const fixture = await render('radial', [[200]], {
        max: 100,
        innerRadius: NaN,
        startAngle: 0,
        endAngle: -240,
        centerText: 'Цель',
    });
    const root: HTMLElement = fixture.nativeElement;
    const bar = root.querySelector('[data-slot="chart-radial"]');
    expect(bar?.getAttribute('d')).toBe(
        root.querySelector('[data-slot="chart-track"]')?.getAttribute('d'),
    );
    expect(bar?.getAttribute('d')).toMatch(/A[\d.]+ [\d.]+ 0 1 0 /);
    expect(root.querySelector('[data-slot="chart-center"]')?.textContent).toBe('Цель');
    expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
});

it('distinguishes closed series outlines, breaks lines at gaps, and keeps coordinates finite', async () => {
    const fixture = await render(
        'radar',
        [
            [-Number.MAX_VALUE, 6],
            [Number.MAX_VALUE, null],
            [0, 4],
            [5, 3],
        ],
        { dots: true, active: true },
    );
    const root: HTMLElement = fixture.nativeElement;
    const paths = root.querySelectorAll('[data-slot="chart-radar"]');
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute('d')).toMatch(/Z$/);
    expect(paths[0].getAttribute('fill')).toBe(series[0].color);
    expect(paths[1].getAttribute('d')).not.toContain('Z');
    expect(paths[1].getAttribute('fill')).toBe('none');
    expect(root.querySelectorAll('[data-slot="chart-dot"]')).toHaveLength(7);
    expect(root.querySelectorAll('[data-slot="chart-label"]')).toHaveLength(4);
    expect(root.querySelector('[data-slot="chart-spokes"]')).not.toBeNull();
    expect(
        root.querySelector('[data-slot="chart-grid"]')?.getAttribute('d')?.match(/Z/g),
    ).toHaveLength(5);
    expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
    fixture.componentRef.setInput('activeIndex', 1);
    await fixture.whenStable();
    expect(root.querySelectorAll('[data-slot="chart-marker"]')).toHaveLength(1);
});

/**
 * Rounding the largest finite value to four significant digits must keep the outer tick label
 * finite.
 */
it('keeps the radial scale limit finite for extreme values', async () => {
    const fixture = await render('radar', [[0], [Number.MAX_VALUE], [3]], {
        radiusAxis: true,
        gridLevels: 2,
    });
    const root: HTMLElement = fixture.nativeElement;
    const ticks = root.querySelectorAll('[data-slot="chart-radius"]');
    expect(ticks).toHaveLength(2);
    expect(Number(ticks[1].textContent)).toBe(Number.MAX_VALUE);
    expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
});

it('switches level shape, count, fill, scale labels, and line-only mode', async () => {
    const fixture = await render('radar', [[1], [2], [3], [4]], {
        grid: 'circle',
        gridLines: false,
        gridFill: true,
        gridLevels: 3,
        max: 6,
        radiusAxis: true,
        fill: false,
        labelFormatter: (r) => r.label.toUpperCase(),
    });
    const root: HTMLElement = fixture.nativeElement;
    const grid = root.querySelector('[data-slot="chart-grid"]');
    expect(grid?.getAttribute('d')?.match(/A/g)).toHaveLength(6);
    expect(grid?.getAttribute('fill')).not.toBe('none');
    expect(root.querySelector('[data-slot="chart-spokes"]')).toBeNull();
    expect(root.querySelector('[data-slot="chart-radar"]')?.getAttribute('fill')).toBe('none');
    expect(root.querySelector('[data-slot="chart-label"]')?.textContent).toBe('СТРОКА 0');
    expect(
        Array.from(root.querySelectorAll('[data-slot="chart-radius"]'), (el) => el.textContent),
    ).toEqual(['2', '4', '6']);
    fixture.componentRef.setInput('options', { grid: 'none', labels: 'none' });
    await fixture.whenStable();
    expect(root.querySelector('[data-slot="chart-grid"]')).toBeNull();
    expect(root.querySelector('[data-slot="chart-label"]')).toBeNull();
    expect(root.querySelector('[data-slot="chart-radius"]')).toBeNull();
});

it('selects the nearest populated axis using the start angle', async () => {
    const fixture = await render('radar', [[1], [2], [null], [4]], { startAngle: 90 });
    const root: HTMLElement = fixture.nativeElement;
    const target = root.querySelector('[data-slot="chart-radar-target"]');
    if (!target) throw new Error('Expected a shared spoke selection area.');
    const picked = vi.fn();
    fixture.componentInstance.pick.subscribe(picked);
    const bounds = vi
        .spyOn(target, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(20, 30, 200, 200));
    try {
        target.dispatchEvent(new MouseEvent('pointerenter', { clientX: 200, clientY: 130 }));
        target.dispatchEvent(new MouseEvent('pointermove', { clientX: 120, clientY: 210 }));
        target.dispatchEvent(new MouseEvent('pointermove', { clientX: 40, clientY: 130 }));
        target.dispatchEvent(new MouseEvent('click', { clientX: 120, clientY: 50 }));
        await fixture.whenStable();
        expect(picked.mock.calls).toEqual([[0], [1], [3]]);
    } finally {
        bounds.mockRestore();
    }
});

it('uses separate label arcs, clears the grid center, and keeps IDs unique across charts', async () => {
    const first = await render('radial', [[50], [70]], {
        labels: 'name',
        grid: 'circle',
        endAngle: 240,
        center: 'total',
    });
    const second = await render('radial', [[50], [70]], { labels: 'name' });
    const root: HTMLElement = first.nativeElement;
    const other: HTMLElement = second.nativeElement;
    const labels = root.querySelectorAll('textPath');
    expect(labels).toHaveLength(2);
    expect(labels[0].textContent).toBe('Строка 0');
    const target = labels[0].getAttribute('href');
    if (!target) throw new Error('Expected a reference to the guide line.');
    expect(root.querySelector(target)?.getAttribute('d')).toContain('A');
    expect(other.querySelector(target)).toBeNull();
    expect(root.querySelector('[data-slot="chart-grid"]')?.getAttribute('d')).not.toContain('L0 0');
    first.componentRef.setInput('options', { labels: 'name', labelPosition: 'outside' });
    await first.whenStable();
    expect(root.querySelector('textPath')).toBeNull();
    expect(root.querySelectorAll('[data-slot="chart-label-line"]')).toHaveLength(2);
});

it('clamps radial values before rendering even with a tiny maximum', async () => {
    const fixture = await render('radial', [[Number.MIN_VALUE], [Number.MAX_VALUE]], {
        max: Number.MIN_VALUE,
    });
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('[data-slot="chart-radial"]')).toHaveLength(2);
    expect(root.innerHTML).not.toMatch(/NaN|Infinity/);
});

it('preserves nearly full circles when rounded SVG endpoints coincide', async () => {
    const fixture = await render('pie', [[10_000_000], [1]]);
    const root: HTMLElement = fixture.nativeElement;
    const path = root.querySelector('[data-slot="chart-sector"]')?.getAttribute('d');
    expect(path?.match(/A/g)).toHaveLength(2);
});

it('switches chart types without retaining labels, hit areas, or duplicate markup', async () => {
    const fixture = await render('radar', [[1], [2], [3]]);
    const root: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('variant', 'radial');
    fixture.componentRef.setInput('options', { labels: 'name' });
    await fixture.whenStable();
    expect(root.querySelector('[data-slot="chart-radar-target"]')).toBeNull();
    expect(root.querySelectorAll('textPath')).toHaveLength(3);
    fixture.componentRef.setInput('variant', 'donut');
    fixture.componentRef.setInput('options', { center: 'total' });
    await fixture.whenStable();
    expect(root.querySelector('textPath')).toBeNull();
    expect(root.querySelectorAll('[data-slot="chart-sector"]')).toHaveLength(3);
    expect(root.querySelectorAll('svg')).toHaveLength(1);
    expect(root.querySelector('[data-slot="chart-center"]')?.textContent).toBe('6');
});

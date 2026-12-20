import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { UiChartComponent, type UiChartMultiDatum } from '@ui/components/chart';

/**
 * Source labels can repeat. Missing measurements must neither become zero nor connect adjacent
 * points.
 */
const measurements: readonly UiChartMultiDatum[] = [
    { label: 'Пн', values: { value: -20 } },
    { label: 'Вт', values: { value: 10 } },
    { label: 'Ср', values: { value: null } },
    { label: 'Чт', values: { value: 30 } },
    { label: 'Пт', values: { value: 0 } },
];

it('supports keyboard access to values and opens the source table on request', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const selected = vi.fn();
    const subscription = fixture.componentInstance.pointChange.subscribe(selected);
    fixture.componentRef.setInput('label', 'Температура');
    fixture.componentRef.setInput('data', measurements);
    fixture.componentRef.setInput('formatter', (value: number) => value + ' °C');
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const image = root.querySelector('svg[role="img"]');
    expect(image?.getAttribute('aria-label')).toBe('Температура');
    expect(root.querySelector('table')).toBeNull();
    const control = root.querySelector<HTMLInputElement>('input[type="range"]');
    if (!control) {
        throw new Error('Expected an accessible data point selector.');
    }
    expect(control.getAttribute('aria-valuetext')).toContain('Пт');
    expect(control.max).toBe('3');
    control.value = '2';
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(control.getAttribute('aria-valuetext')).toContain('Чт');
    expect(control.getAttribute('aria-valuetext')).toContain('30 °C');
    expect(selected).toHaveBeenCalledWith(measurements[3]);
    subscription.unsubscribe();

    const open = root.querySelector('button');
    open?.click();
    await fixture.whenStable();
    expect(open?.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('caption')?.textContent).toContain('Температура');
    expect(root.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(root.querySelector('tbody tr:nth-child(3) td')?.textContent).toContain('—');
    expect(root.querySelector('tbody tr:nth-child(1) td')?.textContent).toContain('-20 °C');
    open?.click();
    await fixture.whenStable();
    expect(root.querySelector('table')).toBeNull();
});

it('breaks paths at gaps and retains the zero axis for mixed signs', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    fixture.componentRef.setInput('data', measurements);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const line = root.querySelector('[data-slot="chart-line"]')?.getAttribute('d');
    expect(line?.match(/M/g)).toHaveLength(2);
    const baseline = Number(root.querySelector('[data-slot="chart-zero"]')?.getAttribute('y1'));
    expect(baseline).toBeGreaterThan(0);
    expect(baseline).toBeLessThan(160);

    fixture.componentRef.setInput('variant', 'area');
    await fixture.whenStable();
    expect(
        root.querySelector('[data-slot="chart-area"]')?.getAttribute('d')?.match(/Z/g),
    ).toHaveLength(2);
    fixture.componentRef.setInput('variant', 'bar');
    await fixture.whenStable();
    expect(
        root.querySelector('[data-slot="chart-bars"]')?.getAttribute('d')?.match(/Z/g),
    ).toHaveLength(4);
    expect(root.querySelector('[data-slot="chart-line"]')).toBeNull();
});

it('preserves selection across chart types and selects the latest new measurement without extra events', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const root: HTMLElement = fixture.nativeElement;
    const selected = vi.fn();
    fixture.componentInstance.pointChange.subscribe(selected);
    fixture.componentRef.setInput('data', measurements);
    await fixture.whenStable();
    const control = root.querySelector<HTMLInputElement>('input[type="range"]');
    if (!control) throw new Error('Missing chart slider.');
    control.focus();
    control.value = '0';
    control.dispatchEvent(new Event('input'));
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(selected).toHaveBeenCalledOnce();
    expect(selected).toHaveBeenCalledWith(measurements[0]);

    fixture.componentRef.setInput('variant', 'bar');
    fixture.componentRef.setInput('formatter', (value: number) => value + ' м');
    await fixture.whenStable();
    expect(document.activeElement).toBe(control);
    expect(control.valueAsNumber).toBe(0);
    expect(control.getAttribute('aria-valuetext')).toContain('Пн — -20 м');
    const refreshed = measurements.map((point) => ({ ...point, label: 'Новый ' + point.label }));
    fixture.componentRef.setInput('data', refreshed);
    await fixture.whenStable();
    expect(document.activeElement).toBe(control);
    expect(control.valueAsNumber).toBe(3);
    expect(control.getAttribute('aria-valuetext')).toContain('Новый Пт — 0 м');
    expect(selected).toHaveBeenCalledOnce();

    fixture.componentRef.setInput('data', [refreshed[0], refreshed[1]]);
    await fixture.whenStable();
    expect(control.valueAsNumber).toBe(1);
    expect(control.max).toBe('1');
    expect(control.getAttribute('aria-valuetext')).toContain('Новый Вт — 10 м');
    expect(selected).toHaveBeenCalledOnce();
});

it('preserves gaps and scale endpoints for very large values', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const root: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('variant', 'area');
    fixture.componentRef.setInput(
        'data',
        [-Number.MAX_VALUE, Number.NaN, 0, Number.POSITIVE_INFINITY, Number.MAX_VALUE].map(
            (value) => ({ label: 'Значение', values: { value } }),
        ),
    );
    await fixture.whenStable();
    const marker = root.querySelector('[data-slot="chart-marker"]');
    const area = root.querySelector('[data-slot="chart-area"]')?.getAttribute('d');
    expect(area?.match(/Z/g)).toHaveLength(3);
    expect(area).not.toMatch(/NaN|Infinity/);
    expect(root.querySelector('[data-slot="chart-zero"]')?.getAttribute('y1')).toBe('80');
    expect(marker?.getAttribute('cy')).toBe('8');
    const control = root.querySelector('input');
    if (!control) throw new Error('Missing point selector.');
    expect(control.max).toBe('2');
    control.value = '1';
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(marker?.getAttribute('cx')).toBe('160');
    expect(marker?.getAttribute('cy')).toBe('80');
    control.value = '0';
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(marker?.getAttribute('cy')).toBe('152');
});

it('reuses formatted labels during pointer movement with the table open', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const root: HTMLElement = fixture.nativeElement;
    const formatter = vi.fn((value: number) => value + ' °C');
    const data = Array.from({ length: 120 }, (_, value) => ({ label: 'День ' + value, values: { value } }));
    fixture.componentRef.setInput('data', data);
    fixture.componentRef.setInput('formatter', formatter);
    fixture.componentRef.setInput('showTable', true);
    await fixture.whenStable();
    const cursor = root.querySelector('input');
    if (!cursor) throw new Error('The chart cursor did not appear.');
    expect(root.querySelectorAll('tbody tr')).toHaveLength(120);
    formatter.mockClear();
    cursor.value = '25';
    cursor.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(cursor.getAttribute('aria-valuetext')).toBe('День 25 — 25 °C');
    expect(root.querySelector('figcaption strong')?.textContent).toBe('25 °C');
    expect(formatter).not.toHaveBeenCalled();

    fixture.componentRef.setInput('formatter', (value: number) => value + ' градусов');
    await fixture.whenStable();
    expect(cursor.getAttribute('aria-valuetext')).toBe('День 25 — 25 градусов');
    expect(root.querySelector('tbody tr:nth-child(26) td')?.textContent).toContain('25 градусов');
    fixture.componentRef.setInput('showTable', false);
    fixture.componentRef.setInput('formatter', formatter);
    await fixture.whenStable();
    expect(root.querySelector('table')).toBeNull();
    expect(formatter).toHaveBeenCalledOnce();
    expect(formatter).toHaveBeenCalledWith(25);
});

it('renders an empty state and bounds DOM size for large arrays', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const root: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('emptyText', 'Измерений пока нет');
    fixture.componentRef.setInput('data', [{ label: 'A', values: { value: Number.NaN } }]);
    await fixture.whenStable();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Измерений пока нет');
    expect(root.querySelector('svg')).toBeNull();
    const data = Array.from({ length: 5000 }, (_, i) => ({ label: String(i), values: { value: i % 17 } }));
    fixture.componentRef.setInput('data', data);
    await fixture.whenStable();
    expect(root.querySelectorAll('*').length).toBeLessThan(30);
    expect(root.querySelector('input')?.max).toBe('4999');
    for (const values of [[0], [Number.MAX_VALUE, -Number.MAX_VALUE], [Number.MIN_VALUE, 0]]) {
        fixture.componentRef.setInput(
            'data',
            values.map((value) => ({ label: 'A', values: { value } })),
        );
        await fixture.whenStable();
        const image = root.querySelector('svg');
        expect(image).not.toBeNull();
        expect(image?.outerHTML).not.toMatch(/NaN|Infinity/);
    }
});

import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { UiChartComponent, type UiChartTooltipOptions } from '@ui/components/chart';

/**
 * The first observation lacks a mobile value. Exclude it from totals and formatter calls.
 */
const traffic = [
    { label: 'Пн', values: { desktop: 10, mobile: null } },
    { label: 'Вт', values: { desktop: 18, mobile: 12 } },
];

/**
 * Switching to one observation removes the slider without necessarily firing blur. The new series
 * must wait for focus before showing a tooltip or setting aria-describedby.
 */
it('clears the tooltip on slider removal and preserves it during in-place updates', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    fixture.componentRef.setInput('data', traffic);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const cursor = root.querySelector('input');
    if (!cursor) throw new Error('Missing chart data point selector.');
    cursor.focus();
    await fixture.whenStable();
    fixture.componentRef.setInput('data', [...traffic, { label: 'Ср', values: { value: 9 } }]);
    await fixture.whenStable();
    expect(document.activeElement).toBe(cursor);
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain('Ср');

    fixture.componentRef.setInput('data', traffic.slice(0, 1));
    await fixture.whenStable();
    expect(cursor.isConnected).toBe(false);
    expect(root.querySelector('[role="tooltip"]')).toBeNull();
    fixture.componentRef.setInput('data', traffic);
    await fixture.whenStable();
    expect(root.querySelector('input')?.hasAttribute('aria-describedby')).toBe(false);
});

/**
 * Removing all data from a hovered chart prevents pointerleave. A recreated chart must wait for a
 * fresh hover.
 */
it('clears hover state when an empty chart receives a new series', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    fixture.componentRef.setInput('data', traffic);
    fixture.componentRef.setInput('variant', 'pie');
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    root.querySelector('[data-slot="chart-sector"]')?.dispatchEvent(new Event('pointerenter'));
    await fixture.whenStable();
    expect(root.querySelector('[role="tooltip"]')).not.toBeNull();
    fixture.componentRef.setInput('data', []);
    await fixture.whenStable();
    expect(root.querySelector('[data-slot="chart-plot"]')).toBeNull();
    fixture.componentRef.setInput('data', traffic);
    await fixture.whenStable();
    expect(root.querySelector('[data-slot="chart-plot"]')).not.toBeNull();
    expect(root.querySelector('[role="tooltip"]')).toBeNull();
});

/**
 * Escape dismisses the pinned tooltip for the current chart, including subsequent index changes. A
 * newly created chart starts with its tooltip visible.
 */
it('resets pinned tooltip dismissal when the chart is removed', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    fixture.componentRef.setInput('data', traffic);
    fixture.componentRef.setInput('tooltip', { persistent: true });
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const cursor = root.querySelector('input');
    if (!cursor) throw new Error('Missing chart data point selector.');
    cursor.focus();
    await fixture.whenStable();
    cursor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    fixture.componentRef.setInput('activeIndex', 0);
    await fixture.whenStable();
    expect(root.querySelector('[role="tooltip"]')).toBeNull();
    fixture.componentRef.setInput('data', []);
    await fixture.whenStable();
    fixture.componentRef.setInput('data', traffic);
    await fixture.whenStable();
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain('Пн');
});

it('shows the tooltip on focus and dismisses it with Escape without losing selection', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    fixture.componentRef.setInput('data', traffic);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const cursor = root.querySelector('input');
    if (!cursor) throw new Error('Missing chart data point selector.');
    expect(root.querySelector('[role="tooltip"]')).toBeNull();
    cursor.focus();
    await fixture.whenStable();
    const tooltip = root.querySelector('[role="tooltip"]');
    expect(tooltip?.textContent).toContain('Вт');
    expect(tooltip?.querySelectorAll('[data-indicator="dot"]')).toHaveLength(2);
    expect(cursor.getAttribute('aria-describedby')).toBe(tooltip?.id);
    cursor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(root.querySelector('[role="tooltip"]')).toBeNull();
    expect(cursor.hasAttribute('aria-describedby')).toBe(false);
    expect(cursor.valueAsNumber).toBe(1);
    cursor.value = '0';
    cursor.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain('Пн');
    cursor.blur();
    await fixture.whenStable();
    expect(root.querySelector('[role="tooltip"]')).toBeNull();
});

it('synchronizes labels, icons, and totals while preserving accessible table values', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const formatter = vi.fn((value: number, key: string) => key + '=' + value + ' ГБ');
    const options: UiChartTooltipOptions = {
        persistent: true,
        indicator: 'dashed',
        totalLabel: 'Итого',
        labelFormatter: (label) => 'Дата ' + label,
        formatter,
    };
    fixture.componentRef.setInput('tooltip', options);
    fixture.componentRef.setInput('config', { desktop: { label: 'Экран', icon: '↗' } });
    fixture.componentRef.setInput('data', traffic);
    fixture.componentRef.setInput('showTable', true);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const tooltip = root.querySelector('[role="tooltip"]');
    expect(tooltip?.textContent).toContain('Дата Вт');
    expect(tooltip?.textContent).toContain('↗');
    expect(tooltip?.textContent).toContain('Экран');
    expect(tooltip?.querySelectorAll('[data-indicator="dashed"]')).toHaveLength(1);
    expect(tooltip?.textContent).toContain('mobile=12 ГБ');
    expect(tooltip?.textContent).toContain('Итого');
    expect(tooltip?.textContent).toContain('total=30 ГБ');
    expect(root.querySelector('tbody')?.textContent).not.toContain('ГБ');
    formatter.mockClear();
    fixture.componentRef.setInput('activeIndex', 0);
    fixture.componentRef.setInput('tooltip', { ...options, hideIndicator: true, hideLabel: true });
    await fixture.whenStable();
    expect(tooltip?.textContent).not.toContain('Дата');
    expect(tooltip?.querySelector('[data-indicator]')).toBeNull();
    expect(tooltip?.textContent).toContain('total=10 ГБ');
    expect(formatter).toHaveBeenCalledTimes(2);
    fixture.componentRef.setInput('tooltip', false);
    await fixture.whenStable();
    expect(root.querySelector('[role="tooltip"]')).toBeNull();
});

it('highlights the hovered sector and hides the tooltip on pointer exit', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    fixture.componentRef.setInput('data', [
        { label: 'Android', values: { value: 40 } },
        { label: 'iOS', values: { value: 60 } },
    ]);
    fixture.componentRef.setInput('variant', 'pie');
    fixture.componentRef.setInput('tooltip', { indicator: 'line', hideLabel: true });
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    root.querySelector('[data-slot="chart-sector"]')?.dispatchEvent(new Event('pointerenter'));
    await fixture.whenStable();
    const tooltip = root.querySelector('[role="tooltip"]');
    expect(tooltip?.textContent).toContain('Android');
    expect(tooltip?.textContent).toContain('40');
    expect(tooltip?.querySelector('[data-indicator="line"]')).not.toBeNull();
    root.querySelector('[data-slot="chart-plot"]')?.dispatchEvent(new Event('pointerleave'));
    await fixture.whenStable();
    expect(root.querySelector('[role="tooltip"]')).toBeNull();
});

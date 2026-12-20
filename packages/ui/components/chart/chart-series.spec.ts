import { TestBed } from '@angular/core/testing';
import { expect, it, onTestFinished, vi } from 'vitest';
import { UiChartComponent } from '@ui/components/chart';

/**
 * The second series starts later. Only the table shows the empty row. Duplicate labels must
 * preserve measurement indexes.
 */
const visits = [
    { label: 'Пн', values: { desktop: 30, mobile: null } },
    { label: 'Вт', values: { desktop: Number.NaN, mobile: null } },
    { label: 'Пн', values: { desktop: 18, mobile: 12 } },
];

it('merges series keys and preserves row order in the accessible table', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const changes = vi.fn();
    const subscription = fixture.componentInstance.pointChange.subscribe(changes);
    onTestFinished(() => subscription.unsubscribe());
    fixture.componentRef.setInput('data', visits);
    fixture.componentRef.setInput('showTable', true);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const cursor = root.querySelector('input');
    expect(cursor?.max).toBe('1');
    expect(cursor?.getAttribute('aria-valuetext')).toBe('Пн — desktop: 18, mobile: 12');
    expect(root.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(root.querySelectorAll('tbody tr:nth-child(2) td')).toHaveLength(2);
    expect(root.querySelector('tbody tr:nth-child(2) td')?.textContent).toContain('—');
    if (!cursor) throw new Error('Missing row selector.');
    cursor.value = '0';
    cursor.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(changes.mock.calls[0]?.[0]).toBe(visits[0]);
});

it('shares series titles, theme colors, and number formats across the legend and table', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    fixture.componentRef.setInput('data', visits);
    fixture.componentRef.setInput('config', {
        desktop: { label: 'Компьютеры', color: '#123456', icon: '↗' },
        mobile: {
            label: 'Телефоны',
            theme: { light: '#654321', dark: '#aabbcc' },
            formatter: (value: number) => value + ' раз',
        },
        unused: { label: 'Нет наблюдений' },
    });
    fixture.componentRef.setInput('formatter', (value: number) => value + ' шт.');
    fixture.componentRef.setInput('showTable', true);
    fixture.componentRef.setInput('legend', { position: 'top' });
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const items = root.querySelectorAll('[data-slot="chart-legend"] li');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('↗');
    expect(items[0].textContent).toContain('Компьютеры');
    expect(items[1].textContent).toContain('Телефоны');
    expect(items[1].innerHTML).toContain('light-dark(#654321, #aabbcc)');
    expect(root.querySelector('thead th')?.textContent).toContain('Компьютеры');
    expect(root.querySelector('tbody tr:last-child td')?.textContent).toContain('18 шт.');
    expect(root.querySelector('tbody tr:last-child td:last-child')?.textContent).toContain(
        '12 раз',
    );
    expect(root.querySelector('input')?.getAttribute('aria-valuetext')).toContain(
        'Телефоны: 12 раз',
    );

    fixture.componentRef.setInput('legend', { hideIcon: true });
    fixture.componentRef.setInput('config', {
        desktop: { label: 'Новая серия', icon: '↗', color: 'url(https://example.invalid/x)' },
        mobile: { label: 'В пути', color: 'var(--custom-series)' },
    });
    await fixture.whenStable();
    const legend = root.querySelector('[data-slot="chart-legend"]');
    expect(legend?.textContent).not.toContain('↗');
    expect(legend?.textContent).toContain('Новая серия');
    expect(legend?.innerHTML).toContain('var(--custom-series)');
    expect(root.innerHTML).not.toContain('example.invalid');
    fixture.componentRef.setInput('legend', false);
    await fixture.whenStable();
    expect(root.querySelector('[data-slot="chart-legend"]')).toBeNull();
});

it('maps indexes to source rows and skips gaps without emitting on input updates', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const changes = vi.fn();
    const subscription = fixture.componentInstance.activeIndexChange.subscribe(changes);
    onTestFinished(() => subscription.unsubscribe());
    fixture.componentRef.setInput('data', visits);
    fixture.componentRef.setInput('activeIndex', 0);
    fixture.componentRef.setInput('showCaption', false);
    fixture.componentRef.setInput('showCursor', false);
    fixture.componentRef.setInput('showTableToggle', false);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const cursor = root.querySelector('input');
    if (!cursor) throw new Error('Expected the slider to remain keyboard accessible.');
    expect(cursor.valueAsNumber).toBe(0);
    expect(cursor.classList.contains('sr-only')).toBe(true);
    expect(root.querySelector('figcaption')?.classList.contains('sr-only')).toBe(true);
    expect(root.querySelector('button')).toBeNull();
    expect(changes).not.toHaveBeenCalled();
    cursor.value = '1';
    cursor.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(changes).toHaveBeenCalledExactlyOnceWith(2);
    fixture.componentRef.setInput('activeIndex', -15);
    await fixture.whenStable();
    expect(cursor.valueAsNumber).toBe(0);
    fixture.componentRef.setInput('activeIndex', 999);
    await fixture.whenStable();
    expect(cursor.valueAsNumber).toBe(1);
    expect(changes).toHaveBeenCalledOnce();
});

it('plots both series on one axis and carries the selection into the pie chart', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const selected = vi.fn();
    const subscription = fixture.componentInstance.pointChange.subscribe(selected);
    onTestFinished(() => subscription.unsubscribe());
    fixture.componentRef.setInput('variant', 'bar');
    fixture.componentRef.setInput('data', visits);
    fixture.componentRef.setInput('config', { desktop: { color: '#00ccee' } });
    fixture.componentRef.setInput('cartesian', { stacked: true });
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const bars = root.querySelectorAll('[data-slot="chart-bars"]');
    expect(bars).toHaveLength(2);
    expect(bars[0].getAttribute('fill')).toBe('#00ccee');
    const values = [
        { label: 'a', values: { value: 40 } },
        { label: 'b', values: { value: 60 }, color: '#0088ff' },
    ];
    fixture.componentRef.setInput('data', values);
    fixture.componentRef.setInput('legend', true);
    fixture.componentRef.setInput('config', { a: { label: 'Почта', color: '#00ccaa' } });
    fixture.componentRef.setInput('polar', { active: true });
    fixture.componentRef.setInput('variant', 'donut');
    await fixture.whenStable();
    const sectors = root.querySelectorAll('[data-slot="chart-sector"]');
    expect(sectors).toHaveLength(2);
    expect(sectors[0].getAttribute('fill')).toBe('#00ccaa');
    expect(sectors[1].getAttribute('fill')).toBe('#0088ff');
    expect(sectors[1].getAttribute('data-active')).toBe('true');
    expect(root.querySelector('[data-slot="chart-legend"]')?.textContent).toContain('Почта');
    sectors[0].dispatchEvent(new Event('pointerenter'));
    await fixture.whenStable();
    expect(selected).toHaveBeenCalledExactlyOnceWith(values[0]);
    expect(sectors[0].getAttribute('data-active')).toBe('true');
    expect(root.querySelector('input')?.valueAsNumber).toBe(0);
    fixture.componentRef.setInput('variant', 'line');
    await fixture.whenStable();
    expect(root.querySelector('input')?.valueAsNumber).toBe(0);
    expect(root.querySelector('[data-slot="chart-line"]')).not.toBeNull();
    expect(root.querySelector('[data-slot="chart-sector"]')).toBeNull();
});

it('distinguishes zero on an axis from a pie with no positive slices', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const root: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('data', [
        { label: 'Пн', values: { value: 0 } },
        { label: 'Вт', values: { value: -10 } },
        { label: 'Ср', values: { value: null } },
    ]);
    for (const variant of ['pie', 'donut', 'radial']) {
        fixture.componentRef.setInput('variant', variant);
        await fixture.whenStable();
        expect(root.querySelector('svg')).toBeNull();
        expect(root.querySelector('[role="status"]')).not.toBeNull();
    }
    fixture.componentRef.setInput('variant', 'radar');
    await fixture.whenStable();
    expect(root.querySelector('svg')).not.toBeNull();
    expect(root.querySelector('input')?.max).toBe('1');
});

it('keeps the zero radial track accessible between positive values', async () => {
    const fixture = TestBed.createComponent(UiChartComponent);
    const data = [
        { label: 'Первая', values: { value: 25 } },
        { label: 'Пустая', values: { value: 0 } },
        { label: 'Пропуск', values: { value: null } },
        { label: 'Последняя', values: { value: 10 } },
    ];
    fixture.componentRef.setInput('variant', 'radial');
    fixture.componentRef.setInput('data', data);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const cursor = root.querySelector('input');
    expect(cursor?.max).toBe('2');
    root.querySelectorAll('[data-slot="chart-track"]')[1].dispatchEvent(new Event('pointerenter'));
    await fixture.whenStable();
    expect(cursor?.getAttribute('aria-valuetext')).toBe('Пустая — 0');
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain('Пустая');
    fixture.componentRef.setInput('variant', 'pie');
    await fixture.whenStable();
    expect(cursor?.max).toBe('1');
    expect(cursor?.getAttribute('aria-valuetext')).toBe('Первая — 25');
});

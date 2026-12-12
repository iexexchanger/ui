import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import { CalendarDate, JapaneseCalendar, PersianCalendar, toCalendar } from '@internationalized/date';
import {
    UiCalendarComponent,
    UiCalendarDayDirective,
    normalizeCalendarSelection,
    toCalendarDate,
    toCalendarDateArray,
    isCalendarRange,
    buildWeekdayLabels,
    buildYearOptions,
    isSameMonthValue,
} from '@ui/components/calendar';
import type { UiCalendarSelection } from '@ui/components/calendar';
import {UiRangeCalendarComponent} from '@ui/components/range-calendar';
import {UiDatePickerComponent} from '@ui/components/date-picker';

/**
 * Exercise a custom day template and native reset. The form stores calendar dates independently of
 * the machine’s time zone.
 */
@Component({
    imports: [UiCalendarComponent, UiCalendarDayDirective],
    template: `
        <form>
            <ui-calendar
                name="day"
                [(value)]="value"
                [defaultMonth]="month"
                [required]="required()"
                [mode]="mode()"
            >
                <ng-template uiCalendarDay let-date>
                    <span class="custom-day">{{ date.day }} ₽</span>
                </ng-template>
            </ui-calendar>
            <button type="reset">Сбросить</button>
        </form>
    `,
})
class CalendarHost {
    readonly required = signal(false);
    readonly mode = signal<'single' | 'range'>('single');
    readonly value = signal<UiCalendarSelection>(new CalendarDate(2026, 9, 9));
    readonly month = new CalendarDate(2026, 9, 1);
}

/** Forms without FormGroupDirective retain the CVA model on native reset. */
@Component({
    imports: [UiCalendarComponent, UiRangeCalendarComponent, UiDatePickerComponent, ReactiveFormsModule],
    template: `
        <form><ui-calendar required [formControl]="date" /></form>
        <form><ui-range-calendar required [formControl]="range" /></form>
        <form><ui-date-picker required [formControl]="picker" /></form>
    `,
})
class NativeCalendarValidityHost {
    readonly date = new FormControl<UiCalendarSelection>(new CalendarDate(2026, 10, 1));
    readonly picker = new FormControl<UiCalendarSelection>(new CalendarDate(2026, 10, 1));
    readonly range = new FormControl({start: new CalendarDate(2026, 10, 1), end: new CalendarDate(2026, 10, 2)});
}

/**
 * Find the day in its own month’s grid because adjacent grids may contain a duplicate.
 */
function day(root: HTMLElement, date: string): HTMLButtonElement {
    const button = root.querySelector<HTMLButtonElement>(`button[data-date="${date}"]:not([data-outside])`);
    if (!button) {
        throw new Error(`No calendar day matches ${date}.`);
    }
    return button;
}

describe('Calendar day normalization', () => {
    it('orders years chronologically across Japanese and BC/AD era boundaries', () => {
        const japanese = new JapaneseCalendar();
        const view = toCalendar(new CalendarDate(2019, 4, 1), japanese);
        const years = buildYearOptions(view, new CalendarDate(2018, 1, 1), new CalendarDate(2020, 12, 31));
        expect(years.map((option) => option.value)).toEqual(['heisei:30', 'heisei:31', 'reiwa:1', 'reiwa:2']);
        const bounded = buildYearOptions(view, new CalendarDate(2018, 1, 1), new CalendarDate(2019, 4, 30));
        expect(bounded.map((option) => option.value)).toEqual(['heisei:30', 'heisei:31']);
        const ancient = buildYearOptions(new CalendarDate(1, 1, 1), new CalendarDate('BC', 2, 1, 1), new CalendarDate(2, 12, 31));
        expect(ancient.map((option) => option.value)).toEqual(['BC:2', 'BC:1', '1', '2']);
    });

    it('keeps January dates in the same month across a midmonth Japanese era change', async () => {
        const japanese = new JapaneseCalendar();
        const before = toCalendar(new CalendarDate(1989, 1, 1), japanese);
        const after = toCalendar(new CalendarDate(1989, 1, 8), japanese);
        expect(isSameMonthValue(before, after)).toBe(true);
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('calendar', 'japanese');
        fixture.componentRef.setInput('defaultMonth', '1989-01-01');
        await fixture.whenStable();
        expect(day(fixture.nativeElement as HTMLElement, '1989-01-08').hasAttribute('data-outside')).toBe(false);
        expect(day(fixture.nativeElement as HTMLElement, '1989-01-31').hasAttribute('data-outside')).toBe(false);
    });

    it('updates the grid month when selecting a year from another Japanese era', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('calendar', 'japanese');
        fixture.componentRef.setInput('captionLayout', 'dropdown');
        fixture.componentRef.setInput('defaultMonth', '2018-06-01');
        fixture.componentRef.setInput('minValue', '2018-01-01');
        fixture.componentRef.setInput('maxValue', '2020-12-31');
        await fixture.whenStable();
        const trigger = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button[data-slot="select-trigger"]')[1];
        trigger?.click();
        await fixture.whenStable();
        const option = [...document.querySelectorAll<HTMLButtonElement>('button[role="option"]')]
            .find((node) => node.textContent?.trim() === '2 Reiwa');
        expect(option).toBeDefined();
        option?.click();
        await fixture.whenStable();
        expect(day(fixture.nativeElement as HTMLElement, '2020-06-01')).toBeDefined();
        // An absolute month key recreates the caption on year changes. Check the current trigger
        // instead of a stale DOM node.
        const currentTrigger = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button[data-slot="select-trigger"]')[1];
        expect(currentTrigger?.textContent?.trim()).toBe('2 Reiwa');
    });
    it.each([
        null,
        {},
        { year: 2026, month: 2, day: 30 },
        { year: 2026, month: 0, day: 1 },
        { year: 2026.5, month: 1, day: 1 },
        '2026-02-29',
        '09/09/2026',
        new Date(NaN),
    ])('rejects invalid value %s', (value) => {
        expect(toCalendarDate(value)).toBeNull();
    });

    it.each(['ar-SA', 'fa-IR'])('preserves full %s weekday names while shortening wide headers', (locale) => {
        const weekdays = buildWeekdayLabels(locale, 'mon');
        expect(weekdays).toHaveLength(7);
        expect(weekdays.every((entry) => Array.from(entry.label).length <= 3)).toBe(true);
        expect(new Set(weekdays.map((entry) => entry.fullLabel)).size).toBe(7);
        expect(weekdays.some((entry) => entry.fullLabel !== entry.label)).toBe(true);
    });

    it('accepts leap days and applies the time zone only to Date values', () => {
        expect(toCalendarDate('2024-02-29')?.toString()).toBe('2024-02-29');
        const instant = new Date('2026-09-09T23:00:00Z');
        expect(toCalendarDate(instant, 'Asia/Dubai')?.toString()).toBe('2026-09-10');
        expect(toCalendarDate(instant, 'America/Los_Angeles')?.toString()).toBe('2026-09-09');
        expect(toCalendarDate(new CalendarDate(2026, 9, 9), 'Asia/Dubai')?.toString()).toBe('2026-09-09');
    });

    it('preserves the Persian calendar and deduplicates without mutating the array', () => {
        const persian = toCalendar(new CalendarDate(2026, 9, 9), new PersianCalendar());
        expect(toCalendarDate(persian)?.calendar.identifier).toBe('persian');
        const source = ['2026-09-09', persian, 'invalid'];
        expect(toCalendarDateArray(source)).toHaveLength(1);
        expect(source).toHaveLength(3);
    });

    it('orders range endpoints and preserves incomplete ranges', () => {
        const value = normalizeCalendarSelection({ start: '2026-09-20', end: '2026-09-10' }, 'range');
        expect(isCalendarRange(value) && value.start?.toString()).toBe('2026-09-10');
        expect(isCalendarRange(value) && value.end?.toString()).toBe('2026-09-20');
        expect(normalizeCalendarSelection({ start: 'invalid', end: '2026-09-10' }, 'range')).toBeNull();
    });
});

describe('Calendar selection, navigation, and forms', () => {
    it('preserves required validity across native reset for all three composite CVA calendars', async () => {
        const fixture = TestBed.createComponent(NativeCalendarValidityHost);
        await fixture.whenStable();
        const forms = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLFormElement>('form')];
        for (const formElement of forms) {
            expect(formElement.checkValidity()).toBe(true);
            formElement.reset();
        }
        await fixture.whenStable();
        expect(forms.map((formElement) => formElement.checkValidity())).toEqual([true, true, true]);
    });
    it('keeps both grids visible after selecting in the second month', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('mode', 'range');
        fixture.componentRef.setInput('numberOfMonths', 2);
        fixture.componentRef.setInput('defaultMonth', '2026-09-01');
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const before = Array.from(root.querySelectorAll('[role="grid"]')).map((grid) =>
            grid.getAttribute('aria-label'),
        );
        day(root, '2026-10-10').click();
        await fixture.whenStable();
        day(root, '2026-10-16').click();
        await fixture.whenStable();
        expect(
            Array.from(root.querySelectorAll('[role="grid"]')).map((grid) => grid.getAttribute('aria-label')),
        ).toEqual(before);
        expect(root.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1);
        const range = fixture.componentInstance.value();
        expect(isCalendarRange(range) && range.end?.toString()).toBe('2026-10-16');
    });

    it('validates completed ranges in native forms and focuses the grid on error', async () => {
        const fixture = TestBed.createComponent(CalendarHost);
        await fixture.whenStable();
        fixture.componentInstance.required.set(true);
        fixture.componentInstance.mode.set('range');
        fixture.componentInstance.value.set({ start: new CalendarDate(2026, 9, 9), end: null });
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = root.querySelector('form');
        expect(form?.checkValidity()).toBe(false);
        expect(document.activeElement?.getAttribute('role')).toBe('gridcell');
        day(root, '2026-09-14').click();
        await fixture.whenStable();
        expect(form?.checkValidity()).toBe(true);
        expect(form && new FormData(form).getAll('day')).toEqual(['2026-09-09', '2026-09-14']);
    });

    it('enforces minimum, maximum, and required constraints for multiple selection', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('mode', 'multiple');
        fixture.componentRef.setInput('required', true);
        fixture.componentRef.setInput('maxSelection', 2);
        fixture.componentRef.setInput('defaultMonth', '2026-09-01');
        await fixture.whenStable();
        const calendar = fixture.componentInstance;
        calendar.selectDate(new CalendarDate(2026, 9, 10));
        calendar.selectDate(new CalendarDate(2026, 9, 10));
        expect(calendar.value()).toHaveLength(1);
        calendar.selectDate(new CalendarDate(2026, 9, 11));
        calendar.selectDate(new CalendarDate(2026, 9, 12));
        expect(calendar.value()).toHaveLength(2);
        calendar.selectDate(new CalendarDate(2026, 9, 10));
        expect(calendar.value()).toHaveLength(1);
    });

    it('restarts ranges that are too short or contain an unavailable day', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('mode', 'range');
        fixture.componentRef.setInput('excludeDisabled', true);
        fixture.componentRef.setInput('bookedDates', ['2026-09-12']);
        fixture.componentRef.setInput('minSelection', 2);
        await fixture.whenStable();
        const calendar = fixture.componentInstance;
        calendar.selectDate(new CalendarDate(2026, 9, 10));
        calendar.selectDate(new CalendarDate(2026, 9, 14));
        const result = calendar.value();
        expect(isCalendarRange(result) && result.start?.day).toBe(14);
        expect(isCalendarRange(result) && result.end).toBeNull();
        calendar.selectDate(new CalendarDate(2026, 9, 15));
        const next = calendar.value();
        expect(isCalendarRange(next) && next.end).toBeNull();
    });

    it.each([
        [10, 13],
        [13, 10],
        [10, 10],
    ])('checks each day in %i → %i once per selection', async (first, last) => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        const checked: number[] = [];
        const calendar = fixture.componentInstance;
        fixture.componentRef.setInput('mode', 'range');
        fixture.componentRef.setInput('value', { start: new CalendarDate(2026, 9, first), end: null });
        fixture.componentRef.setInput('maxSelection', 3);
        fixture.componentRef.setInput('excludeDisabled', true);
        fixture.componentRef.setInput('isDateUnavailable', (date: CalendarDate): boolean => {
            checked.push(date.day);
            return false;
        });
        await fixture.whenStable();

        // Count only checks performed during selection, excluding grid rendering.
        checked.length = 0;
        let checkedAtSelection: number[] = [];
        const subscription = calendar.dateSelect.subscribe(() => {
            checkedAtSelection = checked.slice();
        });
        try {
            calendar.selectDate(new CalendarDate(2026, 9, last));
            await fixture.whenStable();
        } finally {
            subscription.unsubscribe();
        }

        const value = calendar.value();
        expect(isCalendarRange(value) && value.start?.day).toBe(Math.min(first, last));
        expect(isCalendarRange(value) && value.end?.day).toBe(Math.max(first, last));
        expect(checkedAtSelection.sort((a, b) => a - b)).toEqual(
            first === last ? [10] : [10, 11, 12, 13],
        );
    });

    it('rechecks the start date when the filter changes between selections', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        const calendar = fixture.componentInstance;
        fixture.componentRef.setInput('mode', 'range');
        fixture.componentRef.setInput('excludeDisabled', true);
        fixture.componentRef.setInput('defaultMonth', '2026-09-01');
        await fixture.whenStable();

        calendar.selectDate(new CalendarDate(2026, 9, 13));
        await fixture.whenStable();
        fixture.componentRef.setInput('isDateUnavailable', (date: CalendarDate): boolean => date.day === 13);
        await fixture.whenStable();
        calendar.selectDate(new CalendarDate(2026, 9, 10));
        await fixture.whenStable();

        const value = calendar.value();
        expect(isCalendarRange(value) && value.start?.day).toBe(10);
        expect(isCalendarRange(value) && value.end).toBeNull();
    });

    it('stops keyboard search at the boundary after a booked day', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        const unavailable = vi.fn((_date: CalendarDate): boolean => false);
        fixture.componentRef.setInput('value', new CalendarDate(2026, 9, 10));
        fixture.componentRef.setInput('minValue', '2026-09-09');
        fixture.componentRef.setInput('maxValue', '2026-09-11');
        fixture.componentRef.setInput('bookedDates', ['2026-09-09', '2026-09-11']);
        fixture.componentRef.setInput('isDateUnavailable', unavailable);
        await fixture.whenStable();

        const button = day(fixture.nativeElement, '2026-09-10');
        button.focus();
        await fixture.whenStable();
        unavailable.mockClear();
        for (const key of ['ArrowLeft', 'ArrowRight']) {
            button.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
            await fixture.whenStable();
            expect(document.activeElement).toBe(button);
            expect(unavailable).not.toHaveBeenCalled();
        }
    });

    it('respects RTL keyboard navigation and skips disabled days', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('dir', 'rtl');
        fixture.componentRef.setInput('value', new CalendarDate(2026, 9, 10));
        fixture.componentRef.setInput('bookedDates', ['2026-09-09']);
        await fixture.whenStable();
        const button = day(fixture.nativeElement, '2026-09-10');
        button.focus();
        button.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(document.activeElement?.getAttribute('data-date')).toBe('2026-09-08');
        expect((fixture.componentInstance.value() as CalendarDate).day).toBe(10);
    });

    it('blocks selection in readonly and CVA-disabled states', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        const change = vi.fn();
        fixture.componentInstance.registerOnChange(change);
        fixture.componentRef.setInput('readonly', true);
        await fixture.whenStable();
        fixture.componentInstance.selectDate(new CalendarDate(2026, 9, 10));
        fixture.componentRef.setInput('readonly', false);
        fixture.componentInstance.setDisabledState(true);
        await fixture.whenStable();
        fixture.componentInstance.selectDate(new CalendarDate(2026, 9, 10));
        expect(change).not.toHaveBeenCalled();
        expect(fixture.nativeElement.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(0);
    });

    it('renders custom days, submits ISO dates, and supports native reset', async () => {
        const fixture = TestBed.createComponent(CalendarHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(day(root, '2026-09-09').querySelector('.custom-day')?.textContent).toContain('9 ₽');
        day(root, '2026-09-11').click();
        await fixture.whenStable();
        const form = root.querySelector('form')!;
        expect(new FormData(form).get('day')).toBe('2026-09-11');
        form.reset();
        await fixture.whenStable();
        expect((fixture.componentInstance.value() as CalendarDate).day).toBe(9);
    });

    it('does not emit changes for external form writes', async () => {
        const fixture = TestBed.createComponent(CalendarHost);
        await fixture.whenStable();
        const calendar = fixture.debugElement
            .query(By.directive(UiCalendarComponent))
            .injector.get(UiCalendarComponent);
        const change = vi.fn();
        calendar.registerOnChange(change);
        calendar.writeValue('2026-10-01');
        await fixture.whenStable();
        expect(change).not.toHaveBeenCalled();
        expect((calendar.value() as CalendarDate).toString()).toBe('2026-10-01');
    });
});

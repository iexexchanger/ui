import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
    CalendarDate,
    GregorianCalendar,
    HebrewCalendar,
    toCalendar,
} from '@internationalized/date';
import { UiCalendarComponent } from '@ui/components/calendar';
import {
    UiFormControlDirective,
    UiFormItemComponent,
    UiFormLabelDirective,
} from '@ui/components/form';
import {
    UiRangeCalendarComponent,
    compareCalendarDate,
    getCalendarDateKey,
    getMonthEnd,
    getMonthStart,
    isSameCalendarDate,
    isSameCalendarMonth,
    normalizeRange,
} from '@ui/components/range-calendar';
import type { UiRangeCalendarRange } from '@ui/components/range-calendar';

const initialRange = (): UiRangeCalendarRange => ({
    start: new CalendarDate(2026, 10, 1),
    end: new CalendarDate(2026, 10, 2),
});

@Component({
    imports: [ReactiveFormsModule, UiRangeCalendarComponent],
    template: `
        <form [formGroup]="form"><ui-range-calendar formControlName="range" /></form>
    `,
})
class ReactiveRangeHost {
    readonly control = new FormControl<UiRangeCalendarRange | null>(initialRange());
    readonly form = new FormGroup({ range: this.control });
}

@Component({
    imports: [ReactiveFormsModule, UiRangeCalendarComponent, UiCalendarComponent],
    template: `
        <ui-range-calendar [formControl]="range" defaultMonth="2026-10-01" />
        <ui-calendar [formControl]="calendar" defaultMonth="2026-10-01" />
        <button type="button">Внешняя цель</button>
    `,
})
class BlurCalendarHost {
    readonly range = new FormControl<UiRangeCalendarRange | null>(null, { updateOn: 'blur' });
    readonly calendar = new FormControl<CalendarDate | null>(null, { updateOn: 'blur' });
}

@Component({
    imports: [UiRangeCalendarComponent],
    template: `
        <form><ui-range-calendar [(value)]="range" name="range" /></form>
    `,
})
class NativeRangeHost {
    readonly range = signal<UiRangeCalendarRange | null>(initialRange());
}

@Component({
    imports: [
        UiFormItemComponent,
        UiFormLabelDirective,
        UiFormControlDirective,
        UiRangeCalendarComponent,
    ],
    template: `
        <ui-form-item>
            <label uiFormLabel>Период</label>
            <ui-range-calendar uiFormControl />
        </ui-form-item>
    `,
})
class RangeLabelHost {}

afterEach(() => TestBed.resetTestingModule());

describe('RangeCalendar reset ownership and form association', () => {
    it('keeps Calendar and RangeCalendar selection pending until focus leaves the entire grid', async () => {
        const fixture = TestBed.createComponent(BlurCalendarHost);
        await fixture.whenStable();
        const outside = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
            'button:not([data-slot])',
        )!;
        for (const selector of [
            'ui-range-calendar',
            'ui-calendar:not(ui-range-calendar ui-calendar)',
        ]) {
            const node = (fixture.nativeElement as HTMLElement).querySelector(selector)!;
            const button = node.querySelector<HTMLButtonElement>(
                'button[data-date="2026-10-10"]:not([data-outside])',
            )!;
            const control =
                selector === 'ui-range-calendar'
                    ? fixture.componentInstance.range
                    : fixture.componentInstance.calendar;
            button.focus();
            button.click();
            await fixture.whenStable();
            expect(control.value).toBeNull();
            expect(control.untouched).toBe(true);
            outside.focus();
            await fixture.whenStable();
            expect(control.value).not.toBeNull();
            expect(control.touched).toBe(true);
            control.reset();
            await fixture.whenStable();
            expect(control.untouched).toBe(true);
            button.focus();
            outside.focus();
            await fixture.whenStable();
            expect(control.touched).toBe(true);
        }
    });
    it('prevents a nested Calendar microtask from restoring the original range after native Reactive Forms reset', async () => {
        const fixture = TestBed.createComponent(ReactiveRangeHost);
        await fixture.whenStable();
        (fixture.nativeElement.querySelector('form') as HTMLFormElement).reset();
        await fixture.whenStable();
        const calendar = fixture.debugElement.query(By.directive(UiCalendarComponent))
            .componentInstance as UiCalendarComponent;
        expect(fixture.componentInstance.control.value).toBeNull();
        expect(calendar.value()).toBeNull();
    });

    it('restores the initial model and updates FormData on native reset without Angular Forms', async () => {
        const fixture = TestBed.createComponent(NativeRangeHost);
        await fixture.whenStable();
        fixture.componentInstance.range.set({
            start: new CalendarDate(2026, 11, 3),
            end: new CalendarDate(2026, 11, 5),
        });
        await fixture.whenStable();
        const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.range()?.start?.toString()).toBe('2026-10-01');
        expect(new FormData(form).getAll('range')).toEqual(['2026-10-01', '2026-10-02']);
    });

    it('preserves the latest model when native reset is canceled', async () => {
        const fixture = TestBed.createComponent(NativeRangeHost);
        await fixture.whenStable();
        fixture.componentInstance.range.set({ start: new CalendarDate(2026, 11, 3), end: null });
        await fixture.whenStable();
        const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
        const preventReset = (event: Event): void => event.preventDefault();
        form.addEventListener('reset', preventReset);
        try {
            form.reset();
            await fixture.whenStable();
            expect(fixture.componentInstance.range()?.start?.toString()).toBe('2026-11-03');
        } finally {
            form.removeEventListener('reset', preventReset);
        }
    });

    it('links the uiFormControl label to the calendar group instead of the previous month button', async () => {
        const fixture = TestBed.createComponent(RangeLabelHost);
        await fixture.whenStable();
        const label = fixture.nativeElement.querySelector('label') as HTMLLabelElement;
        const target = document.getElementById(label.htmlFor);
        expect(target?.getAttribute('role')).toBe('group');
        expect(target?.classList.contains('ui-calendar-root')).toBe(true);
        expect(target?.tagName).not.toBe('BUTTON');
        const range = fixture.debugElement.query(By.directive(UiRangeCalendarComponent))
            .componentInstance as UiRangeCalendarComponent;
        range.focus();
        expect(document.activeElement?.getAttribute('role')).toBe('gridcell');
    });
});

describe('RangeCalendar public calendar and era arithmetic', () => {
    it('compares absolute days across calendar systems', () => {
        const gregorian = new CalendarDate(2026, 10, 1);
        const hebrew = toCalendar(gregorian, new HebrewCalendar());
        expect(isSameCalendarDate(gregorian, hebrew)).toBe(true);
        expect(getCalendarDateKey(hebrew)).toBe(getCalendarDateKey(gregorian));
        expect(compareCalendarDate(hebrew.add({ days: 1 }), gregorian)).toBe(1);
        expect(isSameCalendarMonth(gregorian, hebrew)).toBe(false);
    });

    it('distinguishes BC and AD dates with matching year and month numbers', () => {
        const calendar = new GregorianCalendar();
        const beforeEra = new CalendarDate(calendar, 'BC', 1, 1, 1);
        const currentEra = new CalendarDate(calendar, 'AD', 1, 1, 1);
        expect(compareCalendarDate(beforeEra, currentEra)).toBe(-1);
        expect(isSameCalendarMonth(beforeEra, currentEra)).toBe(false);
        expect(getCalendarDateKey(beforeEra)).not.toBe(getCalendarDateKey(currentEra));
        expect(normalizeRange({ start: currentEra, end: beforeEra })?.start).toBe(beforeEra);
    });

    it('preserves the calendar and era at month boundaries including Hebrew leap months', () => {
        const date = new CalendarDate(new HebrewCalendar(), 5784, 6, 14);
        const start = getMonthStart(date);
        const end = getMonthEnd(date);
        expect(start.calendar.identifier).toBe('hebrew');
        expect(start.era).toBe(date.era);
        expect(start.year).toBe(5784);
        expect(start.month).toBe(6);
        expect(start.day).toBe(1);
        expect(end.day).toBe(date.calendar.getDaysInMonth(date));
        expect(end.month).toBe(date.month);
        expect(end.add({ days: 1 }).month).toBe(7);
    });
});

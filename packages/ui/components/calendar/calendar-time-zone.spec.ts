import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { CalendarDate, resetLocalTimeZone, setLocalTimeZone } from '@internationalized/date';
import { UiCalendarComponent } from '@ui/components/calendar';
import type { UiCalendarSelection } from '@ui/components/calendar';

/**
 * Check that native reset restores the original instant after selection. A plain HTML form leaves
 * the calendar’s initial value independent of Angular form adapters.
 */
@Component({
    imports: [UiCalendarComponent],
    template: `
        <form><ui-calendar [defaultValue]="instant" /></form>
    `,
})
class DefaultInstantCalendarHost {
    readonly instant = new Date('2026-10-24T22:30:00Z');
}

/**
 * Verify that the form value takes precedence over defaultValue before the first browser render.
 */
@Component({
    imports: [UiCalendarComponent, ReactiveFormsModule],
    template: `
        <ui-calendar [defaultValue]="instant" [formControl]="control" />
    `,
})
class ControlledInstantCalendarHost {
    readonly instant = new Date('2026-10-24T22:30:00Z');
    readonly control = new FormControl<UiCalendarSelection>(new CalendarDate(2026, 10, 20));
}

afterEach(() => {
    resetLocalTimeZone();
});

describe('Calendar Date defaults after browser time zone detection', () => {
    it('preserves the local day of an instant and restores it on native reset', async () => {
        setLocalTimeZone('Asia/Dubai');
        const fixture = TestBed.createComponent(DefaultInstantCalendarHost);
        await fixture.whenStable();
        const calendar = fixture.debugElement
            .query(By.directive(UiCalendarComponent))
            .injector.get(UiCalendarComponent);
        expect(calendar.value()?.toString()).toBe('2026-10-25');
        calendar.selectDate(new CalendarDate(2026, 10, 28));
        await fixture.whenStable();
        const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
        form.reset();
        await fixture.whenStable();
        expect(calendar.value()?.toString()).toBe('2026-10-25');
    });

    it.each([
        ['UTC', '2026-10-24'],
        ['America/Los_Angeles', '2026-10-24'],
        ['Asia/Dubai', '2026-10-25'],
    ])('honors the explicit timeZone %s', async (timeZone, expected) => {
        setLocalTimeZone('Asia/Dubai');
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('defaultValue', new Date('2026-10-24T22:30:00Z'));
        fixture.componentRef.setInput('timeZone', timeZone);
        await fixture.whenStable();
        expect(fixture.componentInstance.value()?.toString()).toBe(expected);
    });

    it('keeps Angular Forms values when normalizing defaultValue', async () => {
        setLocalTimeZone('Asia/Dubai');
        const fixture = TestBed.createComponent(ControlledInstantCalendarHost);
        await fixture.whenStable();
        const calendar = fixture.debugElement
            .query(By.directive(UiCalendarComponent))
            .injector.get(UiCalendarComponent);
        expect(calendar.value()?.toString()).toBe('2026-10-20');
        expect(fixture.componentInstance.control.value?.toString()).toBe('2026-10-20');
    });

    it('preserves date-only values when resolving the time zone', async () => {
        setLocalTimeZone('America/Los_Angeles');
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('defaultValue', new CalendarDate(2026, 10, 25));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()?.toString()).toBe('2026-10-25');
    });

    it('normalizes Date defaults in multiple mode without losing calendar dates', async () => {
        setLocalTimeZone('Asia/Dubai');
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('mode', 'multiple');
        fixture.componentRef.setInput('defaultValue', [
            new Date('2026-10-24T22:30:00Z'),
            new CalendarDate(2026, 10, 26),
        ]);
        await fixture.whenStable();
        const value = fixture.componentInstance.value();
        expect(Array.isArray(value) && value.map((date) => date.toString())).toEqual([
            '2026-10-25',
            '2026-10-26',
        ]);
    });
});

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { CalendarDate } from '@internationalized/date';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import type { UiCalendarSelection } from '@ui/components/calendar';
import { ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Apply the same time constraint to HTML, CVA, and Signal Forms. All three supported compositions
 * share a separate time model.
 */
@Component({
    imports: [UiDatePickerComponent, ReactiveFormsModule, FormField],
    template: `
        <form id="native-time-form">
            <ui-date-picker
                showTime
                timeName="time"
                [(time)]="time"
                [timeStep]="step()"
                [readonly]="readonly()"
                defaultMonth="2026-10-01"
            />
        </form>
        <form id="reactive-time-form">
            <ui-date-picker
                showTime
                timeName="time"
                [(time)]="time"
                [timeStep]="step()"
                [readonly]="readonly()"
                [formControl]="control"
                defaultMonth="2026-10-01"
            />
        </form>
        <form id="signal-time-form">
            <ui-date-picker
                showTime
                timeName="time"
                [(time)]="time"
                [timeStep]="step()"
                [readonly]="readonly()"
                [formField]="fields.date"
                defaultMonth="2026-10-01"
            />
        </form>
    `,
})
class TimeStepFormsHost {
    readonly time = signal('14:00');
    readonly step = signal(900);
    readonly readonly = signal(false);
    readonly control = new FormControl<UiCalendarSelection>(new CalendarDate(2026, 10, 1));
    readonly data = signal<{ date: UiCalendarSelection }>({ date: new CalendarDate(2026, 10, 1) });
    readonly fields = form(this.data);
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
});
afterEach(() => {
    vi.unstubAllGlobals();
});

describe('DatePicker timeStep in forms and the calendar portal', () => {
    it('rejects off-step times from the portal and omits them from FormData in every adapter', async () => {
        const fixture = TestBed.createComponent(TimeStepFormsHost);
        await fixture.whenStable();
        const trigger: HTMLButtonElement = fixture.nativeElement.querySelector(
            'button[uiPopoverTrigger]',
        );
        trigger.click();
        await fixture.whenStable();
        const timeInput = document.querySelector<HTMLInputElement>(
            'input[type="time"]:not([aria-hidden])',
        );
        expect(timeInput).not.toBeNull();
        if (!timeInput) throw new Error('Missing time field in the calendar portal.');
        timeInput.value = '14:07';
        timeInput.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(timeInput.validity.stepMismatch).toBe(true);
        const forms = Array.from(
            fixture.nativeElement.querySelectorAll('form'),
        ) as HTMLFormElement[];
        expect(forms.map((element) => element.checkValidity())).toEqual([false, false, false]);
        expect(forms.map((element) => new FormData(element).get('time'))).toEqual([
            null,
            null,
            null,
        ]);
        expect(fixture.componentInstance.control.hasError('timeStep')).toBe(true);
        expect(fixture.componentInstance.fields.date().invalid()).toBe(true);
    });

    it('recalculates the step while closed and preserves time on native reset with a standalone CVA', async () => {
        const fixture = TestBed.createComponent(TimeStepFormsHost);
        await fixture.whenStable();
        fixture.componentInstance.time.set('14:07');
        fixture.componentInstance.step.set(60);
        await fixture.whenStable();
        const formElement: HTMLFormElement =
            fixture.nativeElement.querySelector('#reactive-time-form');
        expect(formElement.checkValidity()).toBe(true);
        fixture.componentInstance.step.set(900);
        await fixture.whenStable();
        expect(formElement.checkValidity()).toBe(false);
        formElement.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.time()).toBe('14:07');
        expect(formElement.checkValidity()).toBe(false);
        fixture.componentInstance.step.set(60);
        await fixture.whenStable();
        expect(formElement.checkValidity()).toBe(true);
        expect(new FormData(formElement).get('time')).toBe('14:07');
        expect(fixture.componentInstance.control.valid).toBe(true);
        expect(fixture.componentInstance.fields.date().valid()).toBe(true);
    });

    it('honors native readonly behavior without invoking the date change callback', async () => {
        const fixture = TestBed.createComponent(TimeStepFormsHost);
        await fixture.whenStable();
        const changed = vi.fn();
        const subscription = fixture.componentInstance.control.valueChanges.subscribe(changed);
        fixture.componentInstance.time.set('14:07');
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        const formElement: HTMLFormElement =
            fixture.nativeElement.querySelector('#reactive-time-form');
        expect(formElement.checkValidity()).toBe(true);
        expect(new FormData(formElement).get('time')).toBe('14:07');
        expect(fixture.componentInstance.control.valid).toBe(true);
        expect(changed).not.toHaveBeenCalled();
        subscription.unsubscribe();
        fixture.componentInstance.readonly.set(false);
        await fixture.whenStable();
        expect(formElement.checkValidity()).toBe(false);
        expect(fixture.componentInstance.control.hasError('timeStep')).toBe(true);
    });

    it('excludes a disabled CVA from validation and submission while preserving the time model', async () => {
        const fixture = TestBed.createComponent(TimeStepFormsHost);
        await fixture.whenStable();
        fixture.componentInstance.time.set('14:07');
        fixture.componentInstance.control.disable();
        await fixture.whenStable();
        const formElement: HTMLFormElement =
            fixture.nativeElement.querySelector('#reactive-time-form');
        expect(formElement.checkValidity()).toBe(true);
        expect(new FormData(formElement).get('time')).toBeNull();
        expect(fixture.componentInstance.time()).toBe('14:07');
        fixture.componentInstance.control.enable();
        await fixture.whenStable();
        expect(formElement.checkValidity()).toBe(false);
        expect(fixture.componentInstance.control.hasError('timeStep')).toBe(true);
    });
});

describe('DatePicker native time step precision', () => {
    it.each([
        ['14:15', 900, true],
        ['14:07', 900, false],
        ['14:07:30', 60, false],
        ['14:07:30', 30, true],
        ['14:07:30.500', 0.5, true],
        ['14:07:30.250', 0.5, false],
        ['00:00', 86400, true],
        ['00:00:00.001', 86400, false],
        ['23:59:59.999', 0.001, true],
        ['00:00:00.003', 0.003, true],
        ['00:00:00.001', 0.003, false],
        ['14:07', 0, true],
        ['14:07:30', 0, false],
        ['14:07', -1, true],
        ['14:07:30', Number.NaN, false],
        ['14:07:30', Number.POSITIVE_INFINITY, false],
        ['', 900, true],
    ] as const)(
        'preserves native validity for %s with a step of %s seconds',
        async (time, step, expected) => {
            const fixture = TestBed.createComponent(TimeStepFormsHost);
            fixture.componentInstance.time.set(time);
            fixture.componentInstance.step.set(step);
            await fixture.whenStable();
            const nativeInput = document.createElement('input');
            nativeInput.type = 'time';
            nativeInput.min = '00:00';
            nativeInput.step = String(step);
            nativeInput.value = time;
            expect(nativeInput.checkValidity()).toBe(expected);
            const formElement: HTMLFormElement =
                fixture.nativeElement.querySelector('#native-time-form');
            expect(formElement.checkValidity()).toBe(expected);
            expect(fixture.componentInstance.control.valid).toBe(expected);
            expect(fixture.componentInstance.fields.date().valid()).toBe(expected);
        },
    );
});

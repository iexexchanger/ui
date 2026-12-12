import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiTimeInputDirective } from '@ui/components/time-input';

/**
 * Check local time in HTML format without adding a date, UTC conversion, or time zone.
 */
@Component({
    imports: [ReactiveFormsModule, FormField, UiTimeInputDirective],
    template: `
        <form>
            <label for="start">Начало</label>
            <input
                uiTimeInput
                id="start"
                type="time"
                required
                name="start"
                uiSize="lg"
                min="08:00"
                max="21:00"
                step="900"
                value="09:30"
                aria-invalid="true"
            />
        </form>
        <input uiTimeInput type="time" aria-label="Будильник" step="1" [formControl]="alarm" />
        <input uiTimeInput type="time" aria-label="Закат" [formField]="fields.sunset" />
    `,
})
class TimeInputHost {
    readonly alarm = new FormControl('07:00:30', { nonNullable: true });
    readonly data = signal({ sunset: '19:00' });
    readonly fields = form(this.data);
}

it('matches Input dimensions and preserves browser validation of range, step, and required state', async () => {
    const fixture = TestBed.createComponent(TimeInputHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const input = root.querySelector('input');
    if (!input?.form) throw new Error('Expected a time field inside the form.');
    expect(input.getAttribute('data-slot')).toBe('time-input');
    expect(input.getAttribute('data-size')).toBe('lg');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.classList).toContain('tabular-nums');
    expect(input.classList).toContain('bg-input-background');
    expect(input.labels?.[0]?.textContent).toBe('Начало');
    expect(new FormData(input.form).get('start')).toBe('09:30');
    input.value = '07:00';
    expect(input.validity.rangeUnderflow).toBe(true);
    input.value = '09:35';
    expect(input.validity.stepMismatch).toBe(true);
    input.value = '';
    expect(input.validity.valueMissing).toBe(true);
    input.form.reset();
    await fixture.whenStable();
    expect(input.value).toBe('09:30');
});

it('passes seconds to FormControl and an empty value to Signal Forms without creating a Date', async () => {
    const fixture = TestBed.createComponent(TimeInputHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const [, alarm, sunset] = root.querySelectorAll('input');
    expect(alarm.value).toBe('07:00:30');
    expect(sunset.value).toBe('19:00');
    alarm.value = '07:01:50';
    alarm.dispatchEvent(new Event('input', { bubbles: true }));
    sunset.value = '';
    sunset.dispatchEvent(new Event('input', { bubbles: true }));
    sunset.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(fixture.componentInstance.alarm.value).toBe('07:01:50');
    expect(fixture.componentInstance.data().sunset).toBe('');
    expect(fixture.componentInstance.fields.sunset().touched()).toBe(true);
});

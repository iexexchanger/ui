import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { CalendarDate } from '@internationalized/date';
import {
    UiComboboxComponent,
    UiComboboxInputComponent,
    type UiComboboxValue,
} from '@ui/components/combobox';
import { UiInputOtpComponent } from '@ui/components/input-otp';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { UiCalendarComponent, type UiCalendarSelection } from '@ui/components/calendar';
import { UiRangeCalendarComponent, type UiRangeCalendarRange } from '@ui/components/range-calendar';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
/**
 * Compare native serialization across supported Signal Forms controls without using a forbidden
 * name binding. The existing Select serves as a positive control for the shared field name.
 */
@Component({
    imports: [
        FormField,
        UiComboboxComponent,
        UiComboboxInputComponent,
        UiInputOtpComponent,
        UiDatePickerComponent,
        UiCalendarComponent,
        UiRangeCalendarComponent,
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <form id="audit-native">
            <ui-combobox [formField]="activeCombo()" [items]="options">
                <ui-combobox-input aria-label="Combo" />
            </ui-combobox>
            <ui-input-otp [formField]="fields.otp" />
            <ui-date-picker [formField]="fields.date" />
            <ui-calendar [formField]="fields.calendar" />
            <ui-range-calendar [formField]="fields.range" />
            <ui-select [formField]="fields.select" [items]="options">
                <ui-select-trigger><ui-select-value /></ui-select-trigger>
            </ui-select>
        </form>
    `,
})
class Host {
    readonly options = [{ value: 'a', label: 'A' }];
    readonly data = signal<{
        combo: UiComboboxValue;
        otp: string;
        date: UiCalendarSelection;
        calendar: UiCalendarSelection;
        range: UiRangeCalendarRange | null;
        select: string;
    }>({
        combo: 'a',
        otp: '123456',
        date: new CalendarDate(2026, 10, 12),
        calendar: new CalendarDate(2026, 10, 12),
        range: { start: new CalendarDate(2026, 10, 12), end: new CalendarDate(2026, 10, 14) },
        select: 'a',
    });
    readonly fields = form(this.data, { name: 'audit' });
    readonly otherData = signal({ combo: 'b' });
    readonly otherFields = form(this.otherData, { name: 'other' });
    readonly activeCombo = signal(this.fields.combo);
}
for (const [key, value] of [
    ['combo', 'a'],
    ['otp', '123456'],
    ['date', '2026-10-12'],
    ['calendar', '2026-10-12'],
    ['range', '2026-10-12'],
    ['select', 'a'],
] as const) {
    it(`${key} submits the Signal Forms value under its generated name`, async () => {
        const f = TestBed.createComponent(Host);
        await f.whenStable();
        const form = document.querySelector<HTMLFormElement>('#audit-native');
        if (!form) throw Error('No form');
        expect(new FormData(form).get(`audit.${key}`)).toBe(value);
    });
}

it('serializes only the current native name and value after rebinding Signal Forms', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const nativeForm = document.querySelector<HTMLFormElement>('#audit-native');
    if (!nativeForm) throw new Error('Missing native form.');
    fixture.componentInstance.activeCombo.set(fixture.componentInstance.otherFields.combo);
    await fixture.whenStable();
    expect(new FormData(nativeForm).has('audit.combo')).toBe(false);
    expect(new FormData(nativeForm).get('other.combo')).toBe('b');
    fixture.componentInstance.otherData.set({ combo: 'a' });
    await fixture.whenStable();
    expect(new FormData(nativeForm).get('other.combo')).toBe('a');
});

import { TestBed } from '@angular/core/testing';
import { clearTranslations, loadTranslations } from '@angular/localize';

import { UiInputOtpComponent } from '@ui/components/input-otp';
import { UiRangeCalendarComponent } from '@ui/components/range-calendar';
import { UiSegmentedControlComponent } from '@ui/components/segmented-control';

/**
 * Scope the runtime dictionary to this test. The next component instance should use the original
 * language again.
 */
afterEach(() => {
    clearTranslations();
    TestBed.resetTestingModule();
});

describe('Localized accessible names for composite controls', () => {
    it('passes the translated OTP name to the native input', async () => {
        loadTranslations({ 'ui.inputOtp.ariaLabel': 'Verification code' });
        const fixture = TestBed.createComponent(UiInputOtpComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;

        expect(root.querySelector('input')?.getAttribute('aria-label')).toBe('Verification code');

        fixture.componentRef.setInput('ariaLabel', 'Код входа');
        await fixture.whenStable();
        expect(root.querySelector('input')?.getAttribute('aria-label')).toBe('Код входа');
    });

    it('localizes the option group name and preserves an explicit consumer label', async () => {
        loadTranslations({ 'ui.segmentedControl.ariaLabel': 'Display mode' });
        const fixture = TestBed.createComponent(UiSegmentedControlComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;

        expect(root.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe('Display mode');

        fixture.componentRef.setInput('ariaLabel', 'Режим просмотра');
        await fixture.whenStable();
        expect(root.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe('Режим просмотра');
    });

    it('passes the translated range name to the nested calendar group', async () => {
        loadTranslations({
            'ui.rangeCalendar.ariaLabel': 'Booking dates',
            'ui.calendar.previousMonth': 'Previous month',
            'ui.calendar.nextMonth': 'Next month',
            'ui.calendar.chooseMonth': 'Choose a month',
            'ui.calendar.chooseYear': 'Choose a year',
            'ui.calendar.weekNumber': 'Week number',
        });
        const fixture = TestBed.createComponent(UiRangeCalendarComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;

        expect(root.querySelector('.ui-calendar-root')?.getAttribute('aria-label')).toBe('Booking dates');

        fixture.componentRef.setInput('ariaLabel', 'Даты бронирования');
        await fixture.whenStable();
        expect(root.querySelector('.ui-calendar-root')?.getAttribute('aria-label')).toBe('Даты бронирования');
    });
});

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CalendarDate } from '@internationalized/date';
import { UiCalendarComponent, UiCalendarDayDirective } from '@ui/components/calendar';
import type { UiCalendarDayAriaLabelFormatter } from '@ui/components/calendar';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { UiRangeCalendarComponent } from '@ui/components/range-calendar';
import {
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormItemComponent,
} from '@ui/components/form';

/**
 * Combine a custom hint with the dynamic FormItem description. Each variant exposes its own
 * accessible element inside the component.
 */
@Component({
    imports: [
        UiCalendarComponent, UiDatePickerComponent, UiRangeCalendarComponent,
        UiFormControlDirective, UiFormDescriptionComponent, UiFormItemComponent,
    ],
    template: `
        <span id="date-help">Формат даты</span>
        <ui-form-item>
            @switch (kind()) {
                @case ('calendar') {
                    <ui-calendar uiFormControl aria-label="Дата" aria-describedby="date-help" />
                }
                @case ('range') { <ui-range-calendar uiFormControl aria-describedby="date-help" /> }
                @case ('picker') { <ui-date-picker uiFormControl aria-describedby="date-help" /> }
            }
            <ui-form-description [id]="descriptionId()">Доступные даты</ui-form-description>
        </ui-form-item>
    `,
})
class CalendarDescriptionsHost {
    readonly kind = signal<'calendar' | 'range' | 'picker'>('calendar');
    readonly descriptionId = signal('form-help');
}

/**
 * Start the accessible name with the visible day and price, then append the full date.
 *
 * @param date Date rendered by the custom cell template.
 * @param defaultLabel Localized date label provided by the calendar.
 * @returns A label suitable for voice control and screen readers.
 */
function formatPricedDay(date: CalendarDate, defaultLabel: string): string {
    return `${date.day} 90 ₽, ${defaultLabel}`;
}

/**
 * Include a price in the accessible day label and verify that changing the formatter updates it
 * under zoneless change detection.
 */
@Component({
    imports: [UiCalendarComponent, UiCalendarDayDirective],
    template: `
        <ui-calendar defaultMonth="2026-09-01" locale="en-US">
            <ng-template uiCalendarDay [ariaLabel]="formatDayLabel()" let-date>
                {{ date.day }} 90 ₽
            </ng-template>
        </ui-calendar>
    `,
})
class PricedCalendarAccessibilityHost {
    readonly formatDayLabel = signal<UiCalendarDayAriaLabelFormatter | null>(formatPricedDay);
}

describe('Calendar grid header accessibility', () => {
    it('places the static name and description on the calendar group only', async () => {
        const fixture = TestBed.createComponent(CalendarDescriptionsHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;

        expect(root.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Дата');
        expect(root.querySelector('ui-calendar')?.hasAttribute('aria-label')).toBe(false);
        expect(root.querySelector('ui-calendar')?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('describes a required calendar and exposes read-only state on each month grid', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('id', 'booking');
        fixture.componentRef.setInput('aria-describedby', 'booking-help');
        fixture.componentRef.setInput('required', true);
        fixture.componentRef.setInput('readonly', true);
        fixture.componentRef.setInput('numberOfMonths', 2);
        await fixture.whenStable();

        const root: HTMLElement = fixture.nativeElement;
        const group = root.querySelector('[role="group"]');
        expect(group?.hasAttribute('aria-required')).toBe(false);
        expect(group?.hasAttribute('aria-readonly')).toBe(false);
        expect(group?.getAttribute('aria-describedby')).toBe('booking-help booking-required');
        expect(root.querySelector('#booking-required')?.textContent?.trim()).toBe(
            'Обязательное поле',
        );
        expect(root.querySelectorAll('[role="grid"][aria-readonly="true"]')).toHaveLength(2);

        fixture.componentRef.setInput('readonly', false);
        fixture.componentRef.setInput('required', false);
        await fixture.whenStable();
        expect(group?.getAttribute('aria-describedby')).toBe('booking-help');
        expect(root.querySelector('#booking-required')).toBeNull();
        expect(root.querySelector('[aria-readonly]')).toBeNull();
    });

    it.each(['calendar', 'range', 'picker'] as const)(
        'combines the %s hint with the current form description',
        async (kind) => {
            const fixture = TestBed.createComponent(CalendarDescriptionsHost);
            fixture.componentInstance.kind.set(kind);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const selector = kind === 'picker' ? 'button[aria-haspopup="dialog"]' : '[role="group"]';
            const control = root.querySelector(selector);
            expect(control?.getAttribute('aria-describedby')).toBe('date-help form-help');

            fixture.componentInstance.descriptionId.set('new-help');
            await fixture.whenStable();
            expect(control?.getAttribute('aria-describedby')).toBe('date-help new-help');
        },
    );

    it('keeps full weekday names and week numbers in header content', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        fixture.componentRef.setInput('defaultMonth', '2026-09-01');
        fixture.componentRef.setInput('locale', 'en-US');
        fixture.componentRef.setInput('showWeekNumbers', true);
        await fixture.whenStable();

        const root: HTMLElement = fixture.nativeElement;
        const headers = [...root.querySelectorAll<HTMLElement>('[role="columnheader"]')];

        expect(headers).toHaveLength(8);
        for (const header of headers) {
            const label = header.getAttribute('aria-label');
            expect(label).toBeTruthy();
            expect(header.textContent).toContain(label);
        }
    });

    it('announces the visible price and full date and retains the date for empty formatter output', async () => {
        const fixture = TestBed.createComponent(PricedCalendarAccessibilityHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const day = root.querySelector<HTMLButtonElement>('[data-date="2026-09-02"]');
        if (!day) {
            throw new Error('Missing calendar day with a custom price.');
        }

        expect(day.textContent).toContain('2 90 ₽');
        expect(day.getAttribute('aria-label')).toMatch(/^2 90 ₽, .*September.*2026/);

        fixture.componentInstance.formatDayLabel.set(() => ' ');
        await fixture.whenStable();

        expect(day.getAttribute('aria-label')).toMatch(/September.*2026/);
        expect(day.getAttribute('aria-label')).not.toContain('90 ₽');

        fixture.componentInstance.formatDayLabel.set(null);
        await fixture.whenStable();

        expect(day.getAttribute('aria-label')).toMatch(/September.*2026/);
        expect(day.textContent).toContain('2 90 ₽');
    });
});

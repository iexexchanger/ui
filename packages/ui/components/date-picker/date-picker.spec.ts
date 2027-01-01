import { Component, signal } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideUiLocale } from '@ui/core/behavior';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { CalendarDate, HebrewCalendar, toCalendar } from '@internationalized/date';
import {
    UiDatePickerComponent,
    parseDatePickerInput,
    parseNaturalDate,
} from '@ui/components/date-picker';
import type { UiDateParser, UiDateParserContext } from '@ui/components/date-picker';
import { UiCalendarComponent, UiCalendarDayDirective, isCalendarRange } from '@ui/components/calendar';
import type { UiCalendarSelection } from '@ui/components/calendar';
import { ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Check initial date retention and reset without an Angular Forms adapter.
 */
@Component({
    imports: [UiDatePickerComponent],
    template: `
        <form>
            <ui-date-picker
                name="date"
                [(value)]="value"
                [aria-label]="ariaLabel()"
                [required]="required()"
                aria-describedby="date-hint"
                [showTime]="true"
                timeName="time"
                time="14:30"
            />
            <p id="date-hint">Дата поездки</p>
            <button type="reset">Сбросить</button>
        </form>
    `,
})
class DatePickerHost {
    readonly ariaLabel = signal<string | null>('Дата');
    readonly required = signal(false);
    readonly value = signal<UiCalendarSelection>(new CalendarDate(2026, 9, 9));
}

/**
 * Exercise both public forms adapters without calling internal handlers.
 */
@Component({
    imports: [UiDatePickerComponent, ReactiveFormsModule, FormField],
    template: `
        <form><ui-date-picker [formControl]="control" aria-label="Reactive дата" /></form>
        <ui-date-picker [formField]="fields.date" aria-label="Signal дата" />
    `,
})
class DatePickerFormsHost {
    readonly control = new FormControl<UiCalendarSelection>(new CalendarDate(2026, 9, 9));
    readonly data = signal<{ date: UiCalendarSelection }>({ date: null });
    readonly fields = form(this.data);
}

/** Use the same parse validator in both supported forms adapters. */
@Component({
    imports: [UiDatePickerComponent, ReactiveFormsModule, FormField],
    template: `
        <form><ui-date-picker editable name="reactiveDate" [formControl]="control" /></form>
        <form><ui-date-picker editable name="signalDate" [formField]="fields.date" /></form>
    `,
})
class EditableDateFormsHost {
    readonly control = new FormControl<UiCalendarSelection>(new CalendarDate(2026, 10, 1));
    readonly data = signal<{ date: UiCalendarSelection }>({ date: new CalendarDate(2026, 10, 1) });
    readonly fields = form(this.data);
}

@Component({
    imports: [UiDatePickerComponent, ReactiveFormsModule],
    template: `
        <ui-date-picker [formControl]="control" defaultMonth="2026-10-01" />
        <button type="button" id="outside-date-picker">Внешняя цель</button>
    `,
})
class BlurDatePickerHost {
    readonly control = new FormControl<UiCalendarSelection>(null, { updateOn: 'blur' });
}

/**
 * The async parser finishes after native blur, but its result still belongs to that blur event.
 */
@Component({
    imports: [UiDatePickerComponent, ReactiveFormsModule],
    template: `
        <ui-date-picker editable [formControl]="control" [parser]="parser" />
        <button type="button" id="outside-editable-date">Следующее поле</button>
    `,
})
class EditableBlurDateHost {
    readonly control = new FormControl<UiCalendarSelection>(new CalendarDate(2026, 10, 1), {updateOn: 'blur'});
    readonly parser: UiDateParser = parseDatePickerInput;
}

/**
 * Create a deterministic parser context for the locale and test time zone.
 */
function context(locale = 'ru-RU'): UiDateParserContext {
    return {
        locale,
        timeZone: 'Asia/Dubai',
        referenceDate: new CalendarDate(2026, 9, 9),
        signal: new AbortController().signal,
    };
}

/**
 * Find a native element, including elements inside the calendar portal.
 */
function element<T extends HTMLElement = HTMLElement>(selector: string): T {
    const found = document.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
}

/**
 * Confirm text from the keyboard through the actual input-to-resource flow.
 */
function enter(text: string): void {
    const input = element<HTMLInputElement>('input[type="text"]:not([aria-hidden])');
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
}

/**
 * Supply the layout data missing in jsdom for Popover autofocus. Hidden branches retain empty
 * geometry. Real disabled and inert attributes still govern focus so the calendar day must actually
 * receive it.
 *
 * @returns A minimal measurable rectangle for visible elements only.
 */
function visibleClientRects(this: HTMLElement): DOMRectList {
    let visible = this.isConnected;
    for (let element: HTMLElement | null = this; visible && element; element = element.parentElement) {
        visible = !element.hidden && getComputedStyle(element).display !== 'none';
    }
    const rectangles = visible ? [new DOMRect(0, 0, 100, 40)] : [];
    return Object.assign(rectangles, {
        item: (index: number): DOMRect | null => rectangles[index] ?? null,
    });
}

beforeEach(() => {
    ResizeObserverProbe.instances.length = 0;
    vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(visibleClientRects);
});
afterEach(() => {
    TestBed.resetTestingModule();
    document.querySelectorAll('[data-slot="date-picker"]').forEach((element) => element.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('Date Picker text parsing', () => {
    it('commits a pending CVA value when parsing finishes after blur without requiring another visit', async () => {
        const fixture = TestBed.createComponent(EditableBlurDateHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[type="text"]:not([aria-hidden])');
        const outside = element<HTMLButtonElement>('#outside-editable-date');
        for (const [text, iso] of [['05.10.2026', '2026-10-05'], ['07.10.2026', '2026-10-07']]) {
            input.focus();
            input.value = text!;
            input.dispatchEvent(new Event('input', {bubbles: true}));
            outside.focus();
            await fixture.whenStable();
            expect((fixture.componentInstance.control.value as CalendarDate)?.toString()).toBe(iso);
            expect(fixture.componentInstance.control.touched).toBe(true);
        }
    });
    it.each([
        ['ru-RU', '23.09.2026'],
        ['en-US', '09/23/2026'],
        ['en-GB', '23/09/2026'],
        ['ar-EG', '٢٣/٠٩/٢٠٢٦'],
        ['ja-JP', '2026/09/23'],
    ])('accepts the numeric date %s', (locale, text) => {
        expect(parseDatePickerInput(text, context(locale))?.toString()).toBe('2026-09-23');
    });
    it.each([
        '31.02.2026',
        '29.02.2025',
        '2026-13-01',
        '09.09.26',
        '23.09.2026 дополнительный текст',
        '2026-09-09T23:00:00Z',
    ])('rejects the invalid date %s without guessing', (text) => {
        expect(parseDatePickerInput(text, context())).toBeNull();
    });
    it('parses natural language dates in Russian relative to the supplied day', async () => {
        expect((await parseNaturalDate('завтра', context()))?.toString()).toBe('2026-09-10');
        expect((await parseNaturalDate('tomorrow', context('en-US')))?.toString()).toBe(
            '2026-09-10',
        );
    });
    it('uses the absolute day of a non-Gregorian referenceDate for natural language parsing', async () => {
        const referenceDate = toCalendar(new CalendarDate(2026, 9, 9), new HebrewCalendar());
        expect((await parseNaturalDate('tomorrow', {...context('en-US'), referenceDate}))?.toString()).toBe('2026-09-10');
    });
    it('cancels recognition after loading the optional parser', async () => {
        const abort = new AbortController();
        abort.abort();
        expect(await parseNaturalDate('завтра', { ...context(), signal: abort.signal })).toBeNull();
    });
});

describe('Date Picker input, calendar, and request cancellation', () => {
    it('names the portaled calendar and updates its accessible name while open', async () => {
        const locale = signal({ locale: 'ru-RU' });
        TestBed.configureTestingModule({ providers: [provideUiLocale(locale)] });
        const fixture = TestBed.createComponent(DatePickerHost);
        await fixture.whenStable();
        element<HTMLButtonElement>('button[uiPopoverTrigger]').click();
        await fixture.whenStable();
        const panel = element('[role="dialog"]');
        expect(panel.getAttribute('aria-label')).toBe('Выбор даты');
        locale.set({ locale: 'en-US' });
        await fixture.whenStable();
        expect(panel.getAttribute('aria-label')).toBe('Choose date');
        expect(element('[role="dialog"]')).toBe(panel);
    });

    it('names a matching placeholder once and retains distinct field and date text', async () => {
        const fixture = TestBed.createComponent(UiDatePickerComponent);
        fixture.componentRef.setInput('aria-label', 'Pick a date');
        fixture.componentRef.setInput('placeholder', 'Pick a date');
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('button[uiPopoverTrigger]');
        expect(trigger.getAttribute('aria-label')).toBe('Pick a date');

        fixture.componentRef.setInput('aria-label', 'Departure');
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-label')).toBe('Departure Pick a date');

        fixture.componentRef.setInput('value', new CalendarDate(2026, 9, 9));
        await fixture.whenStable();
        const date = trigger.querySelector('span')?.textContent?.trim();
        expect(date).toBeTruthy();
        expect(date).not.toBe('Pick a date');
        expect(trigger.getAttribute('aria-label')).toBe(`Departure ${date}`);

        fixture.componentRef.setInput('value', null);
        fixture.componentRef.setInput('placeholder', '');
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-label')).toBe('Departure');
    });

    it('appends the selected date to the name supplied by the forms adapter', async () => {
        const fixture = TestBed.createComponent(DatePickerHost);
        fixture.componentInstance.ariaLabel.set(null);
        await fixture.whenStable();
        const picker = fixture.debugElement.query(By.directive(UiDatePickerComponent))
            .injector.get(UiDatePickerComponent);
        picker.setUiFormControlState({
            id: 'labelled-date', labelledBy: 'date-hint', describedBy: null,
            required: false, invalid: false, disabled: false,
        });
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('#labelled-date');
        const labelledBy = trigger.getAttribute('aria-labelledby')?.split(/\s+/) ?? [];
        expect(labelledBy).toHaveLength(2);
        expect(labelledBy[0]).toBe('date-hint');
        expect(element(`#${labelledBy[1]}`).textContent?.trim())
            .toBe(trigger.querySelector('span')?.textContent?.trim());
        expect(trigger.getAttribute('aria-label')).toBeNull();
    });

    it('includes the date in the button name and announces the required state alongside the external hint', async () => {
        const fixture = TestBed.createComponent(DatePickerHost);
        fixture.componentInstance.required.set(true);
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('ui-date-picker button[aria-haspopup="dialog"]');
        const displayedDate = trigger.querySelector('span')?.textContent?.trim();
        expect(displayedDate).toBeTruthy();
        expect(trigger.getAttribute('aria-label')).toBe(`Дата ${displayedDate}`);
        expect(trigger.getAttribute('aria-required')).toBeNull();
        const descriptions = trigger.getAttribute('aria-describedby')?.split(/\s+/)
            .map((id) => element(`#${id}`).textContent?.trim());
        expect(descriptions).toContain('Дата поездки');
        expect(descriptions).toContain('Обязательное поле');

        fixture.componentInstance.value.set(new CalendarDate(2026, 10, 12));
        await fixture.whenStable();
        const updatedDate = trigger.querySelector('span')?.textContent?.trim();
        expect(updatedDate).not.toBe(displayedDate);
        expect(trigger.getAttribute('aria-label')).toBe(`Дата ${updatedDate}`);
        fixture.componentInstance.required.set(false);
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-describedby')).toBe('date-hint');
    });

    it('keeps the standalone FormControl draft and visible input in sync on native reset', async () => {
        const fixture = TestBed.createComponent(EditableDateFormsHost);
        await fixture.whenStable();
        fixture.componentInstance.control.setValue(new CalendarDate(2026, 11, 3));
        await fixture.whenStable();
        const formElement = fixture.nativeElement.querySelector('form') as HTMLFormElement;
        const input = formElement.querySelector<HTMLInputElement>(
            'input[type="text"]:not([aria-hidden])',
        )!;
        const formatted = input.value;
        formElement.reset();
        await fixture.whenStable();
        expect(input.value).toBe(formatted);
        expect((fixture.componentInstance.control.value as CalendarDate).toString()).toBe(
            '2026-11-03',
        );
        expect(new FormData(formElement).get('reactiveDate')).toBe('2026-11-03');
    });
    it('defers CVA updateOn blur until focus leaves the picker after entering the calendar portal and selecting a date', async () => {
        const fixture = TestBed.createComponent(BlurDatePickerHost);
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('button[uiPopoverTrigger]');
        trigger.focus();
        trigger.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.untouched).toBe(true);
        element<HTMLButtonElement>('button[data-date="2026-10-02"]:not([data-outside])').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBeNull();
        expect(fixture.componentInstance.control.untouched).toBe(true);
        expect(document.activeElement).toBe(trigger);
        element<HTMLButtonElement>('#outside-date-picker').focus();
        await fixture.whenStable();
        expect((fixture.componentInstance.control.value as CalendarDate).toString()).toBe(
            '2026-10-02',
        );
        expect(fixture.componentInstance.control.touched).toBe(true);
    });
    it('blocks native, Reactive, and Signal Forms submission on an invalid draft and removes the old date from FormData', async () => {
        const fixture = TestBed.createComponent(EditableDateFormsHost);
        await fixture.whenStable();
        const forms = Array.from(
            fixture.nativeElement.querySelectorAll('form'),
        ) as HTMLFormElement[];
        for (const formElement of forms) {
            const input = formElement.querySelector<HTMLInputElement>(
                'input[type="text"]:not([aria-hidden])',
            )!;
            input.value = '31.02.2026';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            // Update HTML constraint validation in the input handler in case submission starts
            // before Angular renders again.
            expect(input.validity.customError).toBe(true);
            input.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
            );
        }
        await fixture.whenStable();
        expect(fixture.componentInstance.control.hasError('dateParse')).toBe(true);
        expect(fixture.componentInstance.fields.date().invalid()).toBe(true);
        for (const formElement of forms) {
            expect(formElement.checkValidity()).toBe(false);
            expect([...new FormData(formElement).values()]).toEqual([]);
        }
        expect((fixture.componentInstance.control.value as CalendarDate).toString()).toBe(
            '2026-10-01',
        );

        for (const formElement of forms) {
            const input = formElement.querySelector<HTMLInputElement>(
                'input[type="text"]:not([aria-hidden])',
            )!;
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        }
        await fixture.whenStable();
        expect(fixture.componentInstance.control.valid).toBe(true);
        expect(fixture.componentInstance.fields.date().valid()).toBe(true);
        expect(new FormData(forms[0]!).get('reactiveDate')).toBe('2026-10-01');
        // Signal Forms may derive the field name from the schema path instead of the name input.
        // The value should return only after the user explicitly discards the draft.
        expect([...new FormData(forms[1]!).values()]).toEqual(['2026-10-01']);
    });

    it('withholds the old date during async parsing and unblocks submission after successful confirmation', async () => {
        let resolve: ((value: CalendarDate | null) => void) | undefined;
        const parser: UiDateParser = () =>
            new Promise((done) => {
                resolve = done;
            });
        const standalone = TestBed.createComponent(UiDatePickerComponent);
        standalone.componentRef.setInput('editable', true);
        standalone.componentRef.setInput('parser', parser);
        standalone.componentInstance.writeValue(new CalendarDate(2026, 10, 1));
        await standalone.whenStable();
        enter('завтра');
        TestBed.tick();
        await vi.waitFor(() => expect(resolve).toBeDefined());
        expect(
            element<HTMLInputElement>('input[type="text"]:not([aria-hidden])').checkValidity(),
        ).toBe(false);
        expect(standalone.componentInstance.validate()).toMatchObject({
            dateParse: { pending: true },
        });
        resolve!(new CalendarDate(2026, 10, 2));
        await standalone.whenStable();
        expect(standalone.componentInstance.validate()).toBeNull();
        expect(
            element<HTMLInputElement>('input[type="text"]:not([aria-hidden])').checkValidity(),
        ).toBe(true);
        expect((standalone.componentInstance.value() as CalendarDate).toString()).toBe(
            '2026-10-02',
        );
    });
    it('emits one event for an available date and reports errors without losing the value', async () => {
        const fixture = TestBed.createComponent(UiDatePickerComponent);
        fixture.componentRef.setInput('editable', true);
        const change = vi.fn();
        fixture.componentInstance.registerOnChange(change);
        await fixture.whenStable();
        enter('23.09.2026');
        await fixture.whenStable();
        expect((fixture.componentInstance.value() as CalendarDate).day).toBe(23);
        expect(change).toHaveBeenCalledTimes(1);
        fixture.componentRef.setInput('bookedDates', ['2026-09-24']);
        await fixture.whenStable();
        enter('24.09.2026');
        await fixture.whenStable();
        expect(document.querySelector('[role="alert"]')?.textContent).toContain('корректную');
        expect((fixture.componentInstance.value() as CalendarDate).day).toBe(23);
        expect(change).toHaveBeenCalledTimes(1);
        enter('23.09.2026');
        await fixture.whenStable();
        expect(document.querySelector('[role="alert"]')).toBeNull();
    });

    it('applies only the latest async parser response', async () => {
        const pending = new Map<
            string,
            { resolve: (date: CalendarDate | null) => void; signal: AbortSignal }
        >();
        const parser: UiDateParser = (text, context) =>
            new Promise((resolve) => pending.set(text, { resolve, signal: context.signal }));
        const fixture = TestBed.createComponent(UiDatePickerComponent);
        fixture.componentRef.setInput('editable', true);
        fixture.componentRef.setInput('parser', parser);
        await fixture.whenStable();
        enter('первый');
        TestBed.tick();
        await vi.waitFor(() => expect(pending.has('первый')).toBe(true));
        enter('второй');
        TestBed.tick();
        await vi.waitFor(() => expect(pending.has('второй')).toBe(true));
        expect(pending.get('первый')!.signal.aborted).toBe(true);
        pending.get('второй')!.resolve(new CalendarDate(2026, 9, 20));
        await fixture.whenStable();
        pending.get('первый')!.resolve(new CalendarDate(2026, 9, 10));
        await fixture.whenStable();
        expect((fixture.componentInstance.value() as CalendarDate).day).toBe(20);
    });

    it.each(['disabled', 'readonly', 'destroy'] as const)(
        'cancels the pending response on %s',
        async (action) => {
            let pending:
                { resolve: (date: CalendarDate | null) => void; signal: AbortSignal } | undefined;
            const parser: UiDateParser = (_text, context) =>
                new Promise((resolve) => {
                    pending = { resolve, signal: context.signal };
                });
            const fixture = TestBed.createComponent(UiDatePickerComponent);
            fixture.componentRef.setInput('editable', true);
            fixture.componentRef.setInput('parser', parser);
            await fixture.whenStable();
            enter('завтра');
            TestBed.tick();
            await vi.waitFor(() => expect(pending).toBeDefined());
            if (action === 'destroy') {
                fixture.destroy();
            } else {
                fixture.componentRef.setInput(action, true);
                TestBed.tick();
            }
            await vi.waitFor(() => expect(pending!.signal.aborted).toBe(true));
            pending!.resolve(new CalendarDate(2026, 9, 10));
            if (action !== 'destroy') {
                await fixture.whenStable();
            }
            expect(fixture.componentInstance.value()).toBeNull();
        },
    );

    it('opens the selected month, focuses the day, and completes the range on the second press', async () => {
        const fixture = TestBed.createComponent(UiDatePickerComponent);
        fixture.componentRef.setInput('mode', 'range');
        fixture.componentRef.setInput('defaultMonth', '2026-09-01');
        await fixture.whenStable();
        element<HTMLButtonElement>('button[uiPopoverTrigger]').click();
        await fixture.whenStable();
        expect(document.activeElement?.getAttribute('role')).toBe('gridcell');
        element<HTMLButtonElement>('button[data-date="2026-09-10"]:not([data-outside])').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        element<HTMLButtonElement>('button[data-date="2026-09-15"]:not([data-outside])').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
        const range = fixture.componentInstance.value();
        expect(isCalendarRange(range) && range.end?.day).toBe(15);
    });

    it('keeps the date and time picker open until Done and submits separate values', async () => {
        const fixture = TestBed.createComponent(DatePickerHost);
        await fixture.whenStable();
        element<HTMLButtonElement>('button[uiPopoverTrigger]').click();
        await fixture.whenStable();
        element<HTMLButtonElement>('button[data-date="2026-09-12"]:not([data-outside])').click();
        await fixture.whenStable();
        const picker = fixture.debugElement
            .query(By.directive(UiDatePickerComponent))
            .injector.get(UiDatePickerComponent);
        expect(picker.open()).toBe(true);
        const input = element<HTMLInputElement>('input[type="time"]');
        input.value = '16:45';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        const form = element<HTMLFormElement>('form');
        expect(new FormData(form).get('date')).toBe('2026-09-12');
        expect(new FormData(form).get('time')).toBe('16:45');
        form.reset();
        await fixture.whenStable();
        expect(picker.time()).toBe('14:30');
        expect((fixture.componentInstance.value() as CalendarDate).day).toBe(9);
        expect(picker.open()).toBe(false);
    });

    it('respects Angular form reset without restoring its own initial date snapshot', async () => {
        const fixture = TestBed.createComponent(DatePickerFormsHost);
        await fixture.whenStable();
        const pickers = fixture.debugElement
            .queryAll(By.directive(UiDatePickerComponent))
            .map((node) => node.injector.get(UiDatePickerComponent));
        const second = fixture.debugElement.queryAll(By.directive(UiDatePickerComponent))[1]!;
        second.nativeElement.querySelector('button[uiPopoverTrigger]').click();
        await fixture.whenStable();
        const calendar = second
            .query(By.directive(UiCalendarComponent))
            .injector.get(UiCalendarComponent);
        calendar.selectDate(new CalendarDate(2026, 9, 20));
        await fixture.whenStable();
        expect((fixture.componentInstance.data().date as CalendarDate).day).toBe(20);
        fixture.componentInstance.control.reset(new CalendarDate(2026, 10, 5));
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect((pickers[0]!.value() as CalendarDate).toString()).toBe('2026-10-05');
    });

    it('releases the pending parse and calendar portal on external writes and destroy', async () => {
        const fixture = TestBed.createComponent(UiDatePickerComponent);
        await fixture.whenStable();
        fixture.componentInstance.writeValue('2026-09-09');
        element<HTMLButtonElement>('button[uiPopoverTrigger]').click();
        await fixture.whenStable();
        expect(document.querySelector('ui-calendar')).not.toBeNull();
        fixture.destroy();
        expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
        expect(ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0)).toBe(
            true,
        );
    });
});

/**
 * Two independent fields share the calendar code, but only the active grid should mount. Content
 * projection preserves a distinct accessible name for each day.
 */
@Component({
    imports: [UiDatePickerComponent, UiCalendarDayDirective],
    template: `
        <ui-date-picker
            [open]="opened()"
            defaultMonth="2026-10-01"
            [isDateUnavailable]="availability"
        >
            <ng-template uiCalendarDay [ariaLabel]="dayLabel" let-day>
                <span data-custom-cell>{{ day.day }}</span>
            </ng-template>
        </ui-date-picker>
        <ui-date-picker defaultMonth="2026-11-01" [isDateUnavailable]="otherAvailability" />
        <button id="other" type="button">Перейти</button>
    `,
})
class LazyDatesHost {
    readonly opened = signal(false);
    readonly availability = vi.fn((): boolean => false);
    readonly otherAvailability = vi.fn((): boolean => false);

    /**
     * Mark the custom content that should appear in the cell's accessible name.
     */
    readonly dayLabel = (_date: CalendarDate, label: string): string => label + ', План на день';
}

describe('Date Picker lazy panel', () => {
    it.each([DeferBlockState.Loading, DeferBlockState.Error])(
        'cancels a pending open on outside press without moving focus in state %s',
        async (state) => {
            TestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });
            const fixture = TestBed.createComponent(UiDatePickerComponent);
            await fixture.whenStable();
            const trigger = element<HTMLButtonElement>('button[uiPopoverTrigger]');
            trigger.focus();
            trigger.click();
            await fixture.whenStable();
            const [panel] = await fixture.getDeferBlocks();
            await panel.render(state);
            await fixture.whenStable();
            expect(trigger.getAttribute('aria-expanded')).toBe('true');

            document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            await fixture.whenStable();
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            expect(trigger.hasAttribute('aria-controls')).toBe(false);
            expect(document.querySelector('[role="status"], [role="alert"]')).toBeNull();
            expect(document.activeElement).toBe(trigger);
        },
    );

    it('cancels opening from the text field on Escape even while the grid is loading', async () => {
        TestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });
        const fixture = TestBed.createComponent(UiDatePickerComponent);
        fixture.componentRef.setInput('editable', true);
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[type="text"]');
        const trigger = element('button[uiPopoverTrigger]');
        input.focus();
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        const [panel] = await fixture.getDeferBlocks();
        await panel.render(DeferBlockState.Loading);
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-controls')).toBe(element('[role="status"]').id);

        const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        input.dispatchEvent(escape);
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(escape.defaultPrevented).toBe(true);
        expect(document.querySelector('[role="status"]')).toBeNull();
        await panel.render(DeferBlockState.Complete);
        await fixture.whenStable();
        expect(document.activeElement).toBe(input);
        expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    });

    it('reports a loading error and clears the panel association after closing', async () => {
        TestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });
        const fixture = TestBed.createComponent(UiDatePickerComponent);
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('button[uiPopoverTrigger]');
        trigger.focus();
        trigger.click();
        await fixture.whenStable();
        const [panel] = await fixture.getDeferBlocks();
        await panel.render(DeferBlockState.Error);
        await fixture.whenStable();
        const alert = element('[role="alert"]');
        expect(alert.textContent).toContain('Не удалось загрузить календарь');
        expect(trigger.getAttribute('aria-controls')).toBe(alert.id);

        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(trigger.hasAttribute('aria-controls')).toBe(false);
        expect(document.querySelector('[role="alert"]')).toBeNull();
        expect(document.activeElement).toBe(trigger);
    });

    it('defers calendar creation and day validation until the corresponding field opens', async () => {
        const fixture = TestBed.createComponent(LazyDatesHost);
        const host = fixture.componentInstance;
        await fixture.whenStable();
        expect(fixture.debugElement.queryAll(By.directive(UiCalendarComponent))).toHaveLength(0);
        expect(host.availability).not.toHaveBeenCalled();
        expect(host.otherAvailability).not.toHaveBeenCalled();

        host.opened.set(true);
        await fixture.whenStable();
        expect(fixture.debugElement.queryAll(By.directive(UiCalendarComponent))).toHaveLength(1);
        expect(host.availability).toHaveBeenCalled();
        expect(host.otherAvailability).not.toHaveBeenCalled();
        expect(document.activeElement?.getAttribute('role')).toBe('gridcell');
        fixture.destroy();
        expect(document.querySelector('ui-calendar')).toBeNull();
    });

    it('cancels opening if focus leaves before the portal is ready', async () => {
        const fixture = TestBed.createComponent(LazyDatesHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const trigger = root.querySelector<HTMLButtonElement>('button[uiPopoverTrigger]');
        const outside = root.querySelector<HTMLButtonElement>('#other');
        if (!trigger || !outside) {
            throw new Error('Missing controls in the validation fixture.');
        }
        trigger.focus();
        trigger.click();
        outside.focus();
        await fixture.whenStable();
        expect(document.activeElement).toBe(outside);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    });

    it('preserves the day template and its accessible name after the lazy panel loads', async () => {
        const fixture = TestBed.createComponent(LazyDatesHost);
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();
        const day = document.querySelector('[role="gridcell"][data-date="2026-10-12"]');
        expect(day?.querySelector('[data-custom-cell]')?.textContent).toBe('12');
        expect(day?.getAttribute('aria-label')).toContain('План на день');
    });
});

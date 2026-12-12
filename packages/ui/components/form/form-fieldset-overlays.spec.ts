import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CalendarDate } from '@internationalized/date';
import {
    UiComboboxComponent,
    UiComboboxTriggerComponent,
    UiComboboxContentComponent,
    UiComboboxListComponent,
    UiComboboxItemComponent,
    type UiComboboxValue,
} from '@ui/components/combobox';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { type UiCalendarSelection } from '@ui/components/calendar';
/**
 * An external portal remains part of the disabled fieldset. Controls must read the native disabled
 * state before the observer runs and end the session afterward.
 */
@Component({
    imports: [
        UiComboboxComponent,
        UiComboboxTriggerComponent,
        UiComboboxContentComponent,
        UiComboboxListComponent,
        UiComboboxItemComponent,
        UiDatePickerComponent,
    ],
    template: `
        <fieldset #owner [disabled]="blocked()">
            <ui-combobox [(value)]="combo">
                <ui-combobox-trigger aria-label="Field Combo" />
                <ui-combobox-content>
                    <ui-combobox-list>
                        <ui-combobox-item value="a" label="A">A</ui-combobox-item>
                        <ui-combobox-item value="b" label="B">B</ui-combobox-item>
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
            <ui-date-picker
                [(value)]="date"
                (valueChange)="blockAfterDate() ? (owner.disabled = true) : null"
                (dateSelect)="dateSelections.push($event)"
                id="field-date"
                defaultMonth="2026-10-01"
            />
        </fieldset>
    `,
})
class FieldsetOverlayHost {
    readonly blocked = signal(false);
    readonly combo = signal<UiComboboxValue>('a');
    readonly date = signal<UiCalendarSelection>(new CalendarDate(2026, 10, 12));
    readonly dateSelections: CalendarDate[] = [];
    readonly blockAfterDate = signal(false);
}
afterEach(() => vi.restoreAllMocks());

it('blocks an open Combo popup when its native fieldset is disabled', async () => {
    const f = TestBed.createComponent(FieldsetOverlayHost);
    await f.whenStable();
    const trigger = document.querySelector<HTMLButtonElement>('ui-combobox-trigger button');
    if (!trigger) throw Error('No combo trigger');
    trigger.click();
    await f.whenStable();
    const fieldset = document.querySelector('fieldset');
    if (!fieldset) throw new Error('No fieldset');
    fieldset.disabled = true;
    expect(trigger.matches(':disabled')).toBe(true);
    const b = [...document.querySelectorAll<HTMLButtonElement>('[role=option]')].find(
        (el) => el.textContent?.trim() === 'B',
    );
    if (!b) throw Error('No option B');
    b.click();
    await f.whenStable();
    expect(f.componentInstance.combo()).toBe('a');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
});
it('blocks an open DatePicker popup when its native fieldset is disabled', async () => {
    const f = TestBed.createComponent(FieldsetOverlayHost);
    await f.whenStable();
    const trigger = document.querySelector<HTMLButtonElement>('button#field-date');
    if (!trigger) throw Error('No date trigger');
    trigger.click();
    await f.whenStable();
    const fieldset = document.querySelector('fieldset');
    if (!fieldset) throw new Error('No fieldset');
    fieldset.disabled = true;
    expect(trigger.matches(':disabled')).toBe(true);
    const day = [...document.querySelectorAll<HTMLButtonElement>('button[role=gridcell]')].find(
        (el) => el.textContent?.trim() === '20' && !el.disabled,
    );
    if (!day) throw Error('No day 20');
    day.click();
    await f.whenStable();
    expect(f.componentInstance.date()?.toString()).toBe('2026-10-12');
    expect(f.componentInstance.dateSelections).toEqual([]);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
});

it('preserves an accepted dateSelect when the value handler disables the form', async () => {
    const fixture = TestBed.createComponent(FieldsetOverlayHost);
    fixture.componentInstance.blockAfterDate.set(true);
    await fixture.whenStable();
    const trigger = document.querySelector<HTMLButtonElement>('#field-date');
    if (!trigger) throw new Error('Missing date trigger.');
    trigger.click();
    await fixture.whenStable();
    const day = document.querySelector<HTMLButtonElement>(
        'button[data-date="2026-10-20"]:not([data-outside])',
    );
    if (!day) throw new Error('Missing selected calendar day.');
    day.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.date()?.toString()).toBe('2026-10-20');
    expect(fixture.componentInstance.dateSelections.map((date) => date.toString())).toEqual([
        '2026-10-20',
    ]);
});

it('reenables the fieldset without leaving native disabled state set', async () => {
    const fixture = TestBed.createComponent(FieldsetOverlayHost);
    await fixture.whenStable();
    const trigger = document.querySelector<HTMLButtonElement>('ui-combobox-trigger button');
    const fieldset = document.querySelector('fieldset');
    if (!trigger || !fieldset) throw new Error('No controls');
    trigger.click();
    await fixture.whenStable();
    fieldset.disabled = true;
    await Promise.resolve();
    await fixture.whenStable();
    expect(trigger.disabled).toBe(true);
    fieldset.disabled = false;
    await Promise.resolve();
    await fixture.whenStable();
    expect(trigger.disabled).toBe(false);
    trigger.click();
    await fixture.whenStable();
    const option = [...document.querySelectorAll<HTMLButtonElement>('[role=option]')].find(
        (el) => el.textContent?.trim() === 'B',
    );
    if (!option) throw new Error('No B');
    option.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.combo()).toBe('b');
});

it.each(['combobox', 'date'] as const)('keeps %s available inside the first legend', async (kind) => {
    const fixture = TestBed.createComponent(FieldsetOverlayHost);
    await fixture.whenStable();
    const fieldset = document.querySelector('fieldset');
    const control = document.querySelector(kind === 'combobox' ? 'ui-combobox' : 'ui-date-picker');
    const trigger = document.querySelector<HTMLButtonElement>(
        kind === 'combobox' ? 'ui-combobox-trigger button' : '#field-date',
    );
    if (!fieldset || !control || !trigger) throw new Error('Missing input or fieldset.');
    const legend = document.createElement('legend');
    fieldset.prepend(legend);
    legend.appendChild(control);
    fieldset.disabled = true;
    await Promise.resolve();
    await fixture.whenStable();
    expect(trigger.matches(':disabled')).toBe(false);
    trigger.click();
    await fixture.whenStable();
    const option =
        kind === 'combobox'
            ? [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(
                  (element) => element.textContent?.trim() === 'B',
              )
            : [...document.querySelectorAll<HTMLButtonElement>('[role="gridcell"]')].find(
                  (element) => element.textContent?.trim() === '20' && !element.disabled,
              );
    if (!option) throw new Error('Missing enabled option.');
    option.click();
    await fixture.whenStable();
    expect(
        kind === 'combobox'
            ? fixture.componentInstance.combo()
            : fixture.componentInstance.date()?.toString(),
    ).toBe(kind === 'combobox' ? 'b' : '2026-10-20');
});

it('closes the old portal when Combo moves into a disabled fieldset', async () => {
    const fixture = TestBed.createComponent(FieldsetOverlayHost);
    await fixture.whenStable();
    const control = document.querySelector('ui-combobox');
    const trigger = document.querySelector<HTMLButtonElement>('ui-combobox-trigger button');
    if (!control || !trigger) throw new Error('Missing Combo.');
    trigger.click();
    await fixture.whenStable();
    const nextOwner = document.createElement('fieldset');
    nextOwner.disabled = true;
    fixture.nativeElement.appendChild(nextOwner);
    nextOwner.appendChild(control);
    await Promise.resolve();
    await fixture.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.componentInstance.combo()).toBe('a');
});

it('observes a bounded ancestor chain without subtree and disconnects observers on destroy', async () => {
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
    const fixture = TestBed.createComponent(FieldsetOverlayHost);
    await fixture.whenStable();
    const fieldsetObservers = new Set<MutationObserver>();
    observe.mock.calls.forEach(([, options], index) => {
        if (options?.attributeFilter?.includes('disabled')) {
            expect(options.subtree).not.toBe(true);
            const observer = observe.mock.contexts[index];
            if (!(observer instanceof MutationObserver)) {
                throw new Error('Expected a MutationObserver for the fieldset.');
            }
            fieldsetObservers.add(observer);
        }
    });
    expect(fieldsetObservers.size).toBe(2);
    disconnect.mockClear();
    fixture.destroy();
    for (const observer of fieldsetObservers) {
        expect(disconnect.mock.contexts).toContain(observer);
    }
});

it('creates no fieldset observers during server rendering', async () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    const fixture = TestBed.createComponent(FieldsetOverlayHost);
    await fixture.whenStable();
    expect(
        observe.mock.calls.some(([, options]) => options?.attributeFilter?.includes('disabled')),
    ).toBe(false);
});

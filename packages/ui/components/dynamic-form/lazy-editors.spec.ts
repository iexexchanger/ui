import type { Type } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import {
    UiDynamicFormComponent,
    type UiDeferredPicker,
    type UiPickerLoader,
} from '@ui/components/dynamic-form';
import { provideUiLazyComboboxEditor } from '@ui/integrations/form-editors/combobox/lazy';
import { provideUiLazyDateEditor } from '@ui/integrations/form-editors/date/lazy';
import { UiFormSelectEditorComponent } from '@ui/integrations/form-editors/select/select-editor.component';
import { deferred } from '../../../../tests/helpers/deferred';
import { provideUiLazySelectEditor } from '@ui/integrations/form-editors/select/lazy';

const options = [
    { label: 'City', value: 'city' },
    { label: 'Lake', value: 'lake' },
];

const venue = { type: 'select', label: 'Venue', name: 'venue', options };

/**
 * Exercise a pending request with the real form row and its associated label.
 */
async function mountVenue(loader: UiPickerLoader): Promise<{
    fixture: ComponentFixture<UiDynamicFormComponent>;
    root: HTMLElement;
    trigger: HTMLElement;
}> {
    TestBed.configureTestingModule({ providers: [provideUiLazySelectEditor(loader)] });
    const fixture = TestBed.createComponent(UiDynamicFormComponent);
    fixture.componentRef.setInput('fields', [venue]);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const trigger = root.querySelector('label')?.control;
    if (!trigger) throw new Error('Missing picker trigger.');
    return { fixture, root, trigger };
}

describe('Deferred schema pickers', () => {
    it('keeps draft values and label targets before loading only the activated row', async () => {
        TestBed.configureTestingModule({ providers: [provideUiLazySelectEditor()] });
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        fixture.componentRef.setInput('fields', [
            venue,
            { type: 'multi-select', label: 'Stops', name: 'stops', options },
        ]);
        fixture.componentRef.setInput('value', { venue: 'city', stops: '["lake","city"]' });
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = document.createElement('form');
        root.before(form);
        form.append(root);
        expect(new FormData(form).getAll('stops')).toEqual(['lake', 'city']);
        expect(new FormData(form).get('venue')).toBe('city');
        expect(root.querySelector('ui-select')).toBeNull();
        const labels = root.querySelectorAll('label');
        const trigger = labels[0].control;
        expect(trigger?.textContent).toContain('City');
        expect(labels[1].control?.textContent).toContain('Lake');
        trigger?.click();
        await vi.dynamicImportSettled();
        await fixture.whenStable();
        expect(root.querySelectorAll('ui-select')).toHaveLength(1);
        expect(labels[0].control?.getAttribute('aria-expanded')).toBe('true');
        expect(new FormData(form).getAll('stops')).toEqual(['lake', 'city']);
        expect(new FormData(form).getAll('venue')).toEqual(['city']);
        form.replaceWith(root);
        expect(fixture.componentInstance.data()).toEqual({
            venue: 'city',
            stops: '["lake","city"]',
        });
    });

    it('falls back to a native control on rejection and preserves edits on retry', async () => {
        const loader = vi
            .fn<UiPickerLoader>()
            .mockRejectedValueOnce(new Error('internal loader details'))
            .mockResolvedValueOnce(UiFormSelectEditorComponent);
        const { fixture, root, trigger } = await mountVenue(loader);
        expect(loader).not.toHaveBeenCalled();
        trigger.click();
        await fixture.whenStable();
        expect(root.querySelector('[role=alert]')).toBeTruthy();
        expect(root.textContent).not.toContain('internal loader details');
        const native = root.querySelector('select');
        if (!native) throw new Error('Expected the native editor.');
        expect(root.querySelector('label')?.control).toBe(native);
        native.value = 'lake';
        native.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.data()['venue']).toBe('lake');
        trigger.click();
        await fixture.whenStable();
        expect(root.querySelector('ui-select')).toBeTruthy();
        expect(root.querySelector('select,[role=alert]')).toBeNull();
        expect(root.querySelector<HTMLInputElement>('[name=venue]')?.value).toBe('lake');
        expect(loader).toHaveBeenCalledTimes(2);
    });

    it('cancels on Escape, ignores stale imports and opens a later keyboard request once', async () => {
        const first = deferred<Type<UiDeferredPicker>>();
        const second = deferred<Type<UiDeferredPicker>>();
        const loader = vi
            .fn<UiPickerLoader>()
            .mockReturnValueOnce(first.promise)
            .mockReturnValueOnce(second.promise);
        const { fixture, root, trigger } = await mountVenue(loader);
        trigger.click();
        trigger.click();
        await fixture.whenStable();
        expect(loader).toHaveBeenCalledTimes(1);
        expect(trigger.getAttribute('aria-busy')).toBe('true');
        const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        trigger.dispatchEvent(escape);
        await fixture.whenStable();
        expect(escape.defaultPrevented).toBe(true);
        expect(loader.mock.calls[0][0].aborted).toBe(true);
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
        first.resolve(UiFormSelectEditorComponent);
        await fixture.whenStable();
        expect(root.querySelector('ui-select')).toBeNull();
        expect(trigger.getAttribute('aria-busy')).toBe('true');
        second.resolve(UiFormSelectEditorComponent);
        await second.promise;
        await fixture.whenStable();
        expect(root.querySelector('ui-select')).toBeTruthy();
        expect(loader).toHaveBeenCalledTimes(2);
    });

    it('never steals focus after a response settles but before the picker renders', async () => {
        const pending = deferred<Type<UiDeferredPicker>>();
        const loader = vi.fn<UiPickerLoader>().mockReturnValue(pending.promise);
        const { fixture, root, trigger } = await mountVenue(loader);
        trigger.click();
        await fixture.whenStable();
        pending.resolve(UiFormSelectEditorComponent);
        await pending.promise;
        const submit = root.querySelector<HTMLButtonElement>(':scope > div:last-child button');
        if (!submit) throw new Error('Missing submit button.');
        submit.focus();
        await fixture.whenStable();
        expect(document.activeElement).toBe(submit);
        expect(root.querySelector('[aria-expanded=true]')).toBeNull();
    });

    it('keeps required validation and omits disabled values before a bundle arrives', async () => {
        TestBed.configureTestingModule({ providers: [provideUiLazySelectEditor()] });
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        fixture.componentRef.setInput('fields', [{ ...venue, required: true }]);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = document.createElement('form');
        root.before(form);
        form.append(root);
        try {
            expect(form.checkValidity()).toBe(false);
            expect(document.activeElement).toBe(root.querySelector('label')?.control);
            fixture.componentRef.setInput('value', { venue: 'city' });
            await fixture.whenStable();
            expect(form.checkValidity()).toBe(true);
            expect(new FormData(form).get('venue')).toBe('city');
            fixture.componentRef.setInput('disabled', true);
            await fixture.whenStable();
            expect(new FormData(form).has('venue')).toBe(false);
        } finally {
            form.replaceWith(root);
        }
    });

    it('blocks native submission of an incomplete required range before loading', async () => {
        const loader = vi.fn<UiPickerLoader>();
        TestBed.configureTestingModule({ providers: [provideUiLazyDateEditor(loader)] });
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        fixture.componentRef.setInput('fields', [
            { type: 'date-range', label: 'Trip', name: 'trip', required: true },
        ]);
        fixture.componentRef.setInput('value', { trip: '2026-05-02/' });
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = document.createElement('form');
        root.before(form);
        form.append(root);
        try {
            expect(form.checkValidity()).toBe(false);
            expect(document.activeElement).toBe(root.querySelector('label')?.control);
            expect(new FormData(form).get('trip')).toBe('2026-05-02/');
            fixture.componentRef.setInput('value', { trip: '2026-05-02/2026-05-06' });
            await fixture.whenStable();
            expect(form.checkValidity()).toBe(true);
            expect(loader).not.toHaveBeenCalled();
        } finally {
            form.replaceWith(root);
        }
    });

    it.each(['blur', 'disable', 'replace', 'destroy'])(
        'prevents a late module from taking focus after %s',
        async (reason) => {
            const pending = deferred<Type<UiDeferredPicker>>();
            const loader = vi.fn<UiPickerLoader>().mockReturnValue(pending.promise);
            const { fixture, root, trigger } = await mountVenue(loader);
            trigger.click();
            await fixture.whenStable();
            if (reason === 'blur') trigger.blur();
            if (reason === 'disable') fixture.componentRef.setInput('disabled', true);
            if (reason === 'replace')
                fixture.componentRef.setInput('fields', [{ ...venue, label: 'Next' }]);
            if (reason === 'destroy') fixture.destroy();
            else await fixture.whenStable();
            expect(loader.mock.calls[0][0].aborted).toBe(true);
            pending.resolve(UiFormSelectEditorComponent);
            await pending.promise;
            if (reason !== 'destroy') await fixture.whenStable();
            expect(root.querySelector('ui-select')).toBeNull();
        },
    );

    it.each([
        ['combobox', 'ui-combobox'],
        ['date', 'ui-date-picker'],
        ['date-range', 'ui-date-picker'],
    ])('opens only the requested %s adapter', async (type, selector) => {
        TestBed.configureTestingModule({
            providers: [provideUiLazyComboboxEditor(), provideUiLazyDateEditor()],
        });
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        const field = { type, label: 'Details', name: 'details' };
        fixture.componentRef.setInput('fields', [
            type === 'combobox' ? { ...field, options } : field,
        ]);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector(selector)).toBeNull();
        const label = root.querySelector('label');
        label?.control?.click();
        // The import and the zoneless render complete on separate schedules.
        await vi.dynamicImportSettled();
        await fixture.whenStable();
        expect(root.querySelector(selector)).toBeTruthy();
        expect(label?.control?.getAttribute('aria-expanded')).toBe('true');
        if (type === 'combobox') expect(document.activeElement).toBe(label?.control);
    });
});

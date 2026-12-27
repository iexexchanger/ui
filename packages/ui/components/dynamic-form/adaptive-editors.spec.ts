import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UI_FORM_PICKERS, UiDynamicFormComponent } from '@ui/components/dynamic-form';
import { provideUi } from '@ui/components/drawer';
import { provideUiFormEditors } from '@ui/integrations/form-editors';
import { provideUiComboboxEditor } from '@ui/integrations/form-editors/combobox';
import { provideUiDateEditor } from '@ui/integrations/form-editors/date';
import { provideUiSelectEditor } from '@ui/integrations/form-editors/select';

describe('Installed schema pickers', () => {
    it('hands native labels to the installed adaptive controls', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideUiFormEditors(),
                ...provideUi({ adaptive: { families: { select: 'drawer' } } }),
            ],
        });
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        const options = [{ label: 'City', value: 'city' }];
        fixture.componentRef.setInput('fields', [
            { type: 'select', label: 'Venue', name: 'venue', options },
            { type: 'combobox', label: 'Destination', name: 'destination', options },
            { type: 'date', label: 'Arrival', name: 'arrival' },
        ]);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('ui-select')).toBeTruthy();
        expect(root.querySelector('ui-combobox')).toBeTruthy();
        expect(root.querySelector('ui-date-picker')).toBeTruthy();
        for (const label of root.querySelectorAll('label')) expect(label.control).toBeTruthy();
    });

    it('leaves excluded families native, including both date modes', async () => {
        TestBed.configureTestingModule({
            providers: [provideUiFormEditors({ combobox: false, date: false })],
        });
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        const options = [{ label: 'City', value: 'city' }];
        fixture.componentRef.setInput('fields', [
            { type: 'select', label: 'Venue', name: 'venue', options },
            { type: 'multi-select', label: 'Cities', name: 'cities', options },
            { type: 'combobox', label: 'Destination', name: 'destination', options },
            { type: 'date', label: 'Arrival', name: 'arrival' },
            { type: 'date-range', label: 'Stay', name: 'stay' },
        ]);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelectorAll('ui-select')).toHaveLength(2);
        expect(root.querySelector('select[name=destination]')).toBeTruthy();
        expect(root.querySelectorAll('input[type=date]')).toHaveLength(3);
        expect(root.querySelector('ui-combobox,ui-date-picker')).toBeNull();
    });

    it('composes narrow providers across injectors without mutating the ancestor map', () => {
        const outer = Injector.create({
            providers: [provideUiSelectEditor(), provideUiDateEditor()],
        });
        const inner = Injector.create({ parent: outer, providers: [provideUiComboboxEditor()] });
        const nativeDates = Injector.create({
            parent: inner,
            providers: [provideUiFormEditors({ date: false })],
        });
        try {
            const inherited = outer.get(UI_FORM_PICKERS);
            const combined = inner.get(UI_FORM_PICKERS);
            expect(combined.select).toBe(inherited.select);
            expect(combined.select).toBe(combined['multi-select']);
            expect(combined.date).toBe(combined['date-range']);
            expect(combined.combobox).toBeDefined();
            expect(inherited.combobox).toBeUndefined();
            expect(nativeDates.get(UI_FORM_PICKERS).date).toBeUndefined();
            expect(inherited.date).toBeDefined();
        } finally {
            nativeDates.destroy();
            inner.destroy();
            outer.destroy();
        }
    });
});

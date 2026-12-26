import { provideUiFormEditors } from '@ui/integrations/form-editors';
import { TestBed } from '@angular/core/testing';
import { UiDynamicFormComponent } from '@ui/components/dynamic-form';
import { provideUi } from '@ui/components/drawer';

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
});

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
} from '@ui/components/combobox';
import type { UiComboboxValue } from '@ui/components/combobox';

/**
 * Reproduce the interval between a new query and replacement server rows. Select through the real
 * portal and ControlValueAccessor.
 */
@Component({
    imports: [
        ReactiveFormsModule, UiComboboxComponent, UiComboboxInputComponent,
        UiComboboxContentComponent, UiComboboxListComponent, UiComboboxItemComponent,
    ],
    template: `
        <ui-combobox [formControl]="control" [items]="items()" [filter]="false" autoHighlight
            [multiple]="multiple()" [canSelect]="canSelect">
            <ui-combobox-input aria-label="Справочник" />
            <ui-combobox-content>
                <ui-combobox-list>
                    @for (row of items(); track row.value) {
                        <ui-combobox-item [value]="row.value" [label]="row.label">{{ row.label }}</ui-combobox-item>
                    }
                </ui-combobox-list>
            </ui-combobox-content>
        </ui-combobox>
    `,
})
class RemoteSelectionHost {
    readonly multiple = signal(false);
    readonly control = new FormControl<UiComboboxValue>(null);
    readonly items = signal([{ value: 'a', label: 'Альфа' }]);
    readonly loadedQuery = signal('');
    /**
     * Accept only rows loaded for the current query.
     */
    readonly canSelect = (value: string, query: string): boolean =>
        query === this.loadedQuery() && this.items().some((item) => item.value === value);
}

describe('Combobox remote option updates', () => {
    afterEach(() => TestBed.resetTestingModule());

    it.each(['click', 'Enter'])('rejects %s on a stale row before rerender', async (method) => {
        const fixture = TestBed.createComponent(RemoteSelectionHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        combobox.openCombobox();
        await fixture.whenStable();
        const input = document.querySelector<HTMLInputElement>('[role="combobox"]');
        const item = document.querySelector<HTMLButtonElement>('[role="option"]');
        if (!input || !item) throw new Error('Expected a native field and a list row.');

        input.value = 'бета';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (method === 'click') {
            item.click();
        } else {
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        }
        await fixture.whenStable();
        expect(host.control.value).toBeNull();
        expect(host.control.pristine).toBe(true);
        expect(combobox.isOpen()).toBe(true);

        host.loadedQuery.set('бета');
        host.items.set([{ value: 'b', label: 'Бета' }]);
        await fixture.whenStable();
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await fixture.whenStable();
        expect(host.control.value).toBe('b');
        expect(host.control.dirty).toBe(true);
        expect(input.value).toBe('Бета');
    });

    it('preserves the selected label across pages and accepts updates', async () => {
        const fixture = TestBed.createComponent(RemoteSelectionHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        combobox.openCombobox();
        await fixture.whenStable();
        const item = document.querySelector<HTMLButtonElement>('[role="option"]');
        const input = document.querySelector<HTMLInputElement>('[role="combobox"]');
        if (!item || !input) throw new Error('Expected a native field and a list row.');

        item.click();
        await fixture.whenStable();
        host.items.set([]);
        await fixture.whenStable();
        expect(input.value).toBe('Альфа');
        host.items.set([{ value: 'a', label: 'Альфа-2' }]);
        await fixture.whenStable();
        expect(input.value).toBe('Альфа-2');
        host.items.set([]);
        await fixture.whenStable();
        expect(input.value).toBe('Альфа-2');
        host.control.reset();
        await fixture.whenStable();
        host.control.setValue('a');
        await fixture.whenStable();
        expect(input.value).toBe('a');
    });

    it('retains only selected labels when choosing across pages', async () => {
        const fixture = TestBed.createComponent(RemoteSelectionHost);
        const host = fixture.componentInstance;
        host.multiple.set(true);
        await fixture.whenStable();
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        combobox.selectValue('a');
        host.items.set([{ value: 'b', label: 'Бета' }]);
        await fixture.whenStable();
        combobox.selectValue('b');
        host.items.set([]);
        await fixture.whenStable();
        expect(combobox.getSelectedLabels()).toEqual(['Альфа', 'Бета']);
        host.control.setValue(['b']);
        await fixture.whenStable();
        host.control.setValue(['b', 'a']);
        await fixture.whenStable();
        expect(combobox.getSelectedLabels()).toEqual(['Бета', 'a']);
    });

    it('releases the previous label on external model changes without a CVA', async () => {
        const fixture = TestBed.createComponent(UiComboboxComponent);
        fixture.componentRef.setInput('multiple', true);
        fixture.componentRef.setInput('value', ['a']);
        fixture.componentRef.setInput('items', [{ value: 'a', label: 'Альфа' }]);
        await fixture.whenStable();
        expect(fixture.componentInstance.getSelectedLabels()).toEqual(['Альфа']);
        fixture.componentRef.setInput('items', []);
        fixture.componentRef.setInput('value', []);
        await fixture.whenStable();
        fixture.componentRef.setInput('value', ['a']);
        await fixture.whenStable();
        expect(fixture.componentInstance.getSelectedLabels()).toEqual(['a']);
    });
});

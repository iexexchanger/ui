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
 * Start with a selected option in a real portal and CVA. Confirming again closes the menu while
 * preserving pristine state and valueChanges.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
    ],
    template: `
        <ui-combobox [formControl]="control" [nullable]="nullable()" [multiple]="multiple()" [items]="items">
            <ui-combobox-input aria-label="Способ связи" />
            <ui-combobox-content>
                <ui-combobox-list>
                    @for (item of items; track item.value) {
                        <ui-combobox-item [value]="item.value" [label]="item.label">{{ item.label }}</ui-combobox-item>
                    }
                </ui-combobox-list>
            </ui-combobox-content>
        </ui-combobox>
    `,
})
class UnchangedComboboxHost {
    readonly control = new FormControl<UiComboboxValue>('email');
    readonly nullable = signal(false);
    readonly multiple = signal(false);
    readonly items = [
        { value: 'email', label: 'Почта' },
        { value: 'telegram', label: 'Telegram' },
    ];
}

describe('Confirming an unchanged Combobox value', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('closes without a CVA change or dirty state when reselecting the current option', async () => {
        const fixture = TestBed.createComponent(UnchangedComboboxHost);
        await fixture.whenStable();
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const values: UiComboboxValue[] = [];
        const subscription = fixture.componentInstance.control.valueChanges.subscribe((value) => values.push(value));
        try {
            combobox.openCombobox();
            await fixture.whenStable();
            const option = document.querySelector<HTMLButtonElement>('ui-combobox-item [role="option"]');
            if (!option) {
                throw new Error('The open Combobox is missing the selected option.');
            }
            option.click();
            await fixture.whenStable();
            expect(combobox.value()).toBe('email');
            expect(combobox.isOpen()).toBe(false);
            expect(values).toEqual([]);
            expect(fixture.componentInstance.control.pristine).toBe(true);
        } finally {
            subscription.unsubscribe();
        }
    });

    it('clears exactly once on reselection in nullable mode', async () => {
        const fixture = TestBed.createComponent(UnchangedComboboxHost);
        fixture.componentInstance.nullable.set(true);
        await fixture.whenStable();
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const values: UiComboboxValue[] = [];
        const subscription = fixture.componentInstance.control.valueChanges.subscribe((value) => values.push(value));
        try {
            combobox.selectValue('email');
            await fixture.whenStable();
            expect(values).toEqual([null]);
            expect(fixture.componentInstance.control.value).toBeNull();
            expect(fixture.componentInstance.control.dirty).toBe(true);
        } finally {
            subscription.unsubscribe();
        }
    });

    it('avoids emitting an equivalent array when clearing an empty multiple selection', async () => {
        const fixture = TestBed.createComponent(UnchangedComboboxHost);
        fixture.componentInstance.multiple.set(true);
        fixture.componentInstance.control.setValue([]);
        await fixture.whenStable();
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const values: UiComboboxValue[] = [];
        const subscription = fixture.componentInstance.control.valueChanges.subscribe((value) => values.push(value));
        try {
            combobox.clearSelection();
            await fixture.whenStable();
            expect(values).toEqual([]);
            expect(fixture.componentInstance.control.pristine).toBe(true);
        } finally {
            subscription.unsubscribe();
        }
    });

    it('passes a new value to the CVA exactly once', async () => {
        const fixture = TestBed.createComponent(UnchangedComboboxHost);
        await fixture.whenStable();
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const values: UiComboboxValue[] = [];
        const subscription = fixture.componentInstance.control.valueChanges.subscribe((value) => values.push(value));
        try {
            combobox.selectValue('telegram');
            await fixture.whenStable();
            expect(values).toEqual(['telegram']);
            expect(fixture.componentInstance.control.value).toBe('telegram');
        } finally {
            subscription.unsubscribe();
        }
    });
});

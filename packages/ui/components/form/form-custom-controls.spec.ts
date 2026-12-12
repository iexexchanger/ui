import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiComboboxComponent, UiComboboxContentComponent, UiComboboxInputComponent,
    UiComboboxItemComponent, UiComboboxListComponent,
} from '@ui/components/combobox';
import { UiFormControlDirective, UiFormFieldComponent, UiFormItemComponent } from '@ui/components/form';
import { UiRatingComponent } from '@ui/components/rating';
import {
    UiSelectComponent, UiSelectContentComponent, UiSelectItemComponent,
    UiSelectTriggerComponent, UiSelectValueComponent,
} from '@ui/components/select';

@Component({
    imports: [ReactiveFormsModule, UiFormFieldComponent, UiFormItemComponent, UiFormControlDirective,
        UiSelectComponent, UiSelectContentComponent, UiSelectItemComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `
        <ui-form-field name="technology" error="Backend error" [errorRevision]="revision()"
            [autoDismissErrorOnInput]="autoDismiss()" (errorDismissed)="dismissed.push($event)">
            <ui-form-item>
                <ui-select uiFormControl [formControl]="control" defaultOpen
                    (valueChangeDetails)="cancel() ? $event.cancel() : null">
                    <ui-select-trigger><ui-select-value /></ui-select-trigger>
                    <ui-select-content>
                        <ui-select-item value="angular">Angular</ui-select-item>
                        <ui-select-item value="vue">Vue</ui-select-item>
                    </ui-select-content>
                </ui-select>
            </ui-form-item>
        </ui-form-field>
    `,
})
class SelectErrorHost {
    readonly control = new FormControl<string | null>('angular');
    readonly revision = signal(0);
    readonly autoDismiss = signal(true);
    readonly cancel = signal(false);
    readonly dismissed: string[] = [];
}

@Component({
    imports: [ReactiveFormsModule, UiFormFieldComponent, UiFormItemComponent, UiFormControlDirective,
        UiComboboxComponent, UiComboboxContentComponent, UiComboboxInputComponent, UiComboboxItemComponent, UiComboboxListComponent],
    template: `
        <ui-form-field name="technology" error="Backend error" [autoDismissErrorOnInput]="autoDismiss()"
            (errorDismissed)="dismissed.push($event)">
            <ui-form-item>
                <ui-combobox uiFormControl [formControl]="control" defaultOpen>
                    <ui-combobox-input aria-label="Технология" />
                    <ui-combobox-content>
                        <ui-combobox-list>
                            <ui-combobox-item value="angular">Angular</ui-combobox-item>
                            <ui-combobox-item value="vue">Vue</ui-combobox-item>
                        </ui-combobox-list>
                    </ui-combobox-content>
                </ui-combobox>
            </ui-form-item>
        </ui-form-field>
    `,
})
class ComboboxErrorHost {
    readonly control = new FormControl<string | null>('angular');
    readonly autoDismiss = signal(true);
    readonly dismissed: string[] = [];
}

@Component({
    imports: [ReactiveFormsModule, UiFormFieldComponent, UiFormItemComponent, UiFormControlDirective, UiRatingComponent],
    template: `
        <ui-form-field name="quality" error="Backend error" [errorRevision]="revision()"
            [autoDismissErrorOnInput]="autoDismiss()" (errorDismissed)="dismissed.push($event)">
            <ui-form-item>
                <ui-rating uiFormControl [formControl]="control" allowClear />
            </ui-form-item>
        </ui-form-field>
    `,
})
class RatingErrorHost {
    readonly control = new FormControl(3);
    readonly revision = signal(0);
    readonly autoDismiss = signal(true);
    readonly dismissed: string[] = [];
}

describe('FormField server errors after user edits to composite controls', () => {
    it('clears the Select error after an accepted selection in a portal', async () => {
        const fixture = TestBed.createComponent(SelectErrorHost);
        await fixture.whenStable();
        const field = fixture.debugElement.query(By.directive(UiFormFieldComponent)).componentInstance as UiFormFieldComponent;
        const option = document.querySelectorAll<HTMLButtonElement>('ui-select-item button')[1]!;
        // The portal sits outside the field host. A native click there does not produce a change
        // event that bubbles through the host.
        expect(fixture.nativeElement.contains(option)).toBe(false);
        option.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('vue');
        expect(field.getErrorOverride()).toBeNull();
        expect(fixture.componentInstance.dismissed).toEqual(['technology']);
    });

    it('keeps the server error on Select cancellation and programmatic CVA writes', async () => {
        const fixture = TestBed.createComponent(SelectErrorHost);
        fixture.componentInstance.cancel.set(true);
        await fixture.whenStable();
        const field = fixture.debugElement.query(By.directive(UiFormFieldComponent)).componentInstance as UiFormFieldComponent;
        document.querySelectorAll<HTMLButtonElement>('ui-select-item button')[1]!.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('angular');
        expect(field.getErrorOverride()).toBe('Backend error');
        fixture.componentInstance.control.setValue('vue');
        await fixture.whenStable();
        expect(field.getErrorOverride()).toBe('Backend error');
        expect(fixture.componentInstance.dismissed).toEqual([]);
    });

    it('clears the Combobox error on selection and preserves it on programmatic writes', async () => {
        const fixture = TestBed.createComponent(ComboboxErrorHost);
        await fixture.whenStable();
        const field = fixture.debugElement.query(By.directive(UiFormFieldComponent)).componentInstance as UiFormFieldComponent;
        fixture.componentInstance.control.setValue(null);
        await fixture.whenStable();
        expect(field.getErrorOverride()).toBe('Backend error');
        const option = document.querySelectorAll<HTMLButtonElement>('ui-combobox-item button')[1]!;
        expect(fixture.nativeElement.contains(option)).toBe(false);
        option.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('vue');
        expect(field.getErrorOverride()).toBeNull();
        expect(fixture.componentInstance.dismissed).toEqual(['technology']);
    });

    it('dismisses the error once for Rating allowClear and regular native change events', async () => {
        const fixture = TestBed.createComponent(RatingErrorHost);
        await fixture.whenStable();
        const field = fixture.debugElement.query(By.directive(UiFormFieldComponent)).componentInstance as UiFormFieldComponent;
        (fixture.nativeElement.querySelector('input[value="3"]') as HTMLInputElement).click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(0);
        expect(field.getErrorOverride()).toBeNull();
        expect(fixture.componentInstance.dismissed).toEqual(['quality']);
        fixture.componentInstance.revision.set(1);
        await fixture.whenStable();
        expect(field.getErrorOverride()).toBe('Backend error');
        (fixture.nativeElement.querySelector('input[value="4"]') as HTMLInputElement).click();
        await fixture.whenStable();
        // Route explicit notifications and native change events through one method to avoid
        // duplicate output.
        expect(fixture.componentInstance.control.value).toBe(4);
        expect(field.getErrorOverride()).toBeNull();
        expect(fixture.componentInstance.dismissed).toEqual(['quality', 'quality']);
    });

    it.each(['Select', 'Combobox', 'Rating'] as const)(
        'preserves the error after a user edit to %s with autoDismissErrorOnInput=false', async (kind) => {
            const fixture = kind === 'Select' ? TestBed.createComponent(SelectErrorHost)
                : kind === 'Combobox' ? TestBed.createComponent(ComboboxErrorHost)
                : TestBed.createComponent(RatingErrorHost);
            fixture.componentInstance.autoDismiss.set(false);
            await fixture.whenStable();
            const field = fixture.debugElement.query(By.directive(UiFormFieldComponent)).componentInstance as UiFormFieldComponent;
            const control = kind === 'Select' ? document.querySelectorAll<HTMLButtonElement>('ui-select-item button')[1]!
                : kind === 'Combobox' ? document.querySelectorAll<HTMLButtonElement>('ui-combobox-item button')[1]!
                : fixture.nativeElement.querySelector('input[value="3"]') as HTMLInputElement;
            control.click();
            await fixture.whenStable();
            expect(field.getErrorOverride()).toBe('Backend error');
            expect(fixture.componentInstance.dismissed).toEqual([]);
        },
    );
});

import {Component, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {FormControl, ReactiveFormsModule, Validators} from '@angular/forms';
import {disabled, form, FormField, required} from '@angular/forms/signals';
import {UiFormControlDirective, UiFormItemComponent, UiFormMessageComponent} from '@ui/components/form';
import {UiTextInputComponent} from '@ui/components/input';

@Component({
    imports: [FormField, UiTextInputComponent, UiFormItemComponent, UiFormControlDirective, UiFormMessageComponent],
    template: `<ui-form-item>
        <ui-text-input uiFormControl [formField]="fields.name" />
        <ui-form-message />
    </ui-form-item>`,
})
class SignalFormHostComponent {
    readonly model = signal({name: ''});
    readonly locked = signal(false);
    readonly fields = form(this.model, (path) => {
        required(path.name);
        disabled(path.name, () => this.locked());
    });
}

@Component({
    imports: [ReactiveFormsModule, UiFormItemComponent, UiFormControlDirective, UiFormMessageComponent],
    template: `<ui-form-item><input uiFormControl [formControl]="control" /><ui-form-message /></ui-form-item>`,
})
class ReactiveFormHostComponent {
    readonly control = new FormControl('', {nonNullable: true, validators: Validators.required});
}

describe('uiFormControl forms integration', () => {
    it('tracks Signal Forms required, touched, value, and disabled states without AbstractControl events', async () => {
        const fixture = TestBed.createComponent(SignalFormHostComponent);
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        expect(input.getAttribute('aria-required')).toBe('true');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        input.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.name().touched()).toBe(true);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.model.set({name: 'Client'});
        await fixture.whenStable();
        expect(input.value).toBe('Client');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        input.value = 'Updated';
        input.dispatchEvent(new Event('input', {bubbles: true}));
        await fixture.whenStable();
        expect(fixture.componentInstance.model().name).toBe('Updated');
        fixture.componentInstance.locked.set(true);
        await fixture.whenStable();
        expect(input.disabled).toBe(true);
    });

    it('continues observing programmatic updates to an AbstractControl', async () => {
        const fixture = TestBed.createComponent(ReactiveFormHostComponent);
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        fixture.componentInstance.control.markAsTouched();
        await fixture.whenStable();
        expect(input.getAttribute('aria-required')).toBe('true');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.control.setValue('Client');
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBeNull();
        fixture.componentInstance.control.disable();
        await fixture.whenStable();
        expect(input.disabled).toBe(true);
    });
});

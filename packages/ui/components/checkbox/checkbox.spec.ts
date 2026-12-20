import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField, disabled, form, required } from '@angular/forms/signals';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiFormControlDirective, UiFormItemComponent } from '@ui/components/form';

/**
 * Exercise a native form, labels, initial selection, and submission. Keep the real wrappers to
 * catch composition errors.
 */
@Component({
    imports: [UiCheckboxComponent],
    template: `
        <form id="native-form" (reset)="onReset($event)">
            <ui-checkbox id="named" name="consent" value="yes" uncheckedValue="no" defaultChecked
                aria-label="Согласие" aria-describedby="hint" />
            <label for="named">Согласие с условиями</label>
            <p id="hint">Описание</p>
            <label id="wrapped"><ui-checkbox id="inside" /> Внутренняя подпись</label>
            <ui-checkbox id="controlled" defaultChecked [checked]="controlled()" />
            <ui-checkbox id="readonly" readonly [checked]="true" />
            <fieldset [disabled]="locked()"><ui-checkbox id="fieldset" name="locked" /></fieldset>
        </form>
        <ui-checkbox id="external" name="external" value="outside" form="native-form" defaultChecked />
    `,
})
class NativeCheckboxHost {
    readonly controlled = signal(false);
    readonly locked = signal(true);
    cancelReset = false;

    /**
     * Cancel reset only when requested. Angular does not interpret a void return as false.
     */
    onReset(event: Event): void {
        if (this.cancelReset) {
            event.preventDefault();
        }
    }
}

/**
 * Detect premature touched state and exercise classic form reset. With updateOn set to blur, writes
 * must wait for actual focus loss.
 */
@Component({
    imports: [UiCheckboxComponent, ReactiveFormsModule, UiFormItemComponent, UiFormControlDirective],
    template: `
        <form [formGroup]="group">
            <ui-form-item><ui-checkbox uiFormControl id="reactive" formControlName="agreed" /></ui-form-item>
            <button type="reset">Сброс</button>
        </form>
    `,
})
class ReactiveCheckboxHost {
    readonly group = new FormGroup({
        agreed: new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue, updateOn: 'blur' }),
    });
}

/**
 * Exercise Angular 22 Signal Forms checked, touch, required, and disabled behavior. Pass error
 * metadata through the typed uiFormControl adapter.
 */
@Component({
    imports: [FormField, UiCheckboxComponent, UiFormItemComponent, UiFormControlDirective],
    template: `<ui-form-item><ui-checkbox uiFormControl [formField]="fields.agreed" /></ui-form-item>`,
})
class SignalCheckboxHost {
    readonly data = signal({ agreed: false });
    readonly locked = signal(false);
    readonly fields = form(this.data, (path) => {
        required(path.agreed);
        disabled(path.agreed, () => this.locked());
    });
}

/**
 * Return the required native element and report its selector if missing so a null dereference
 * cannot obscure the failure.
 */
function element<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const found = root.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
}

describe('Checkbox native behavior and forms', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('forwards id and ARIA attributes to the input and toggles once via an external label', async () => {
        const fixture = TestBed.createComponent(NativeCheckboxHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, '#named');
        expect(root.querySelectorAll('#named')).toHaveLength(1);
        expect(input.tagName).toBe('INPUT');
        expect(input.getAttribute('aria-label')).toBe('Согласие');
        expect(input.getAttribute('aria-describedby')).toBe('hint');
        expect(input.checked).toBe(true);
        element<HTMLLabelElement>(root, 'label[for=named]').click();
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        element<HTMLLabelElement>(root, '#wrapped').click();
        await fixture.whenStable();
        expect(element<HTMLInputElement>(root, '#inside').checked).toBe(true);
    });

    it('respects explicit checked=false over defaultChecked=true', async () => {
        const fixture = TestBed.createComponent(NativeCheckboxHost);
        await fixture.whenStable();
        expect(element<HTMLInputElement>(fixture.nativeElement, '#controlled').checked).toBe(false);
        fixture.componentInstance.controlled.set(true);
        await fixture.whenStable();
        expect(element<HTMLInputElement>(fixture.nativeElement, '#controlled').checked).toBe(true);
    });

    it('submits name/value and uncheckedValue once, including with an external form', async () => {
        const fixture = TestBed.createComponent(NativeCheckboxHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const nativeForm = element<HTMLFormElement>(root, '#native-form');
        expect(new FormData(nativeForm).getAll('consent')).toEqual(['yes']);
        expect(new FormData(nativeForm).get('external')).toBe('outside');
        expect(new FormData(nativeForm).has('locked')).toBe(false);
        element<HTMLInputElement>(root, '#named').click();
        await fixture.whenStable();
        expect(new FormData(nativeForm).getAll('consent')).toEqual(['no']);
    });

    it('restores initial selection on native reset and honors cancellation', async () => {
        const fixture = TestBed.createComponent(NativeCheckboxHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, '#named');
        input.click();
        await fixture.whenStable();
        fixture.componentInstance.cancelReset = true;
        element<HTMLFormElement>(root, 'form').reset();
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        fixture.componentInstance.cancelReset = false;
        element<HTMLFormElement>(root, 'form').reset();
        await fixture.whenStable();
        expect(input.checked).toBe(true);
        expect(input.closest('ui-checkbox')?.getAttribute('data-state')).toBe('checked');
    });

    it('blocks toggling in readonly and disabled fieldsets and allows it after re-enabling', async () => {
        const fixture = TestBed.createComponent(NativeCheckboxHost);
        await fixture.whenStable();
        const readonly = element<HTMLInputElement>(fixture.nativeElement, '#readonly');
        const fieldset = element<HTMLInputElement>(fixture.nativeElement, '#fieldset');
        readonly.click();
        fieldset.click();
        await fixture.whenStable();
        expect(readonly.checked).toBe(true);
        expect(fieldset.checked).toBe(false);
        fixture.componentInstance.locked.set(false);
        await fixture.whenStable();
        fieldset.click();
        await fixture.whenStable();
        expect(fieldset.checked).toBe(true);
    });

    it('turns indeterminate into checked even when initially checked', async () => {
        const fixture = TestBed.createComponent(UiCheckboxComponent);
        fixture.componentRef.setInput('checked', true);
        fixture.componentRef.setInput('indeterminate', true);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        expect(input.getAttribute('aria-checked')).toBe('mixed');
        input.click();
        await fixture.whenStable();
        expect(input.checked).toBe(true);
        expect(input.indeterminate).toBe(false);
        expect(input.getAttribute('aria-checked')).toBe('true');
        expect(fixture.nativeElement.getAttribute('data-state')).toBe('checked');
    });

    it('cancels a toggle before updating the model and restores mixed state in the DOM', async () => {
        const fixture = TestBed.createComponent(UiCheckboxComponent);
        fixture.componentRef.setInput('indeterminate', true);
        await fixture.whenStable();
        const change = vi.fn();
        fixture.componentInstance.registerOnChange(change);
        const subscription = fixture.componentInstance.checkedChangeDetails.subscribe((details) => details.cancel());
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        input.click();
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        expect(input.indeterminate).toBe(true);
        expect(change).not.toHaveBeenCalled();
        expect(fixture.componentInstance.checked()).toBe(false);
        subscription.unsubscribe();
    });

    it('propagates error and disabled states with matching visual cues', async () => {
        const fixture = TestBed.createComponent(UiCheckboxComponent);
        fixture.componentRef.setInput('aria-invalid', 'grammar');
        fixture.componentRef.setInput('disabled', true);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        expect(input.getAttribute('aria-invalid')).toBe('grammar');
        expect(fixture.nativeElement.getAttribute('aria-invalid')).toBe('grammar');
        expect(input.disabled).toBe(true);
        expect(fixture.nativeElement.getAttribute('data-disabled')).toBe('true');
        fixture.componentRef.setInput('disabled', false);
        fixture.componentRef.setInput('aria-invalid', false);
        await fixture.whenStable();
        expect(input.disabled).toBe(false);
        expect(input.getAttribute('aria-invalid')).toBe('false');
    });

    it('keeps the DOM in sync with CVA updateOn blur and form reset', async () => {
        const fixture = TestBed.createComponent(ReactiveCheckboxHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        input.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.group.controls.agreed.value).toBe(false);
        expect(fixture.componentInstance.group.controls.agreed.touched).toBe(false);
        input.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(fixture.componentInstance.group.controls.agreed.value).toBe(true);
        expect(fixture.componentInstance.group.controls.agreed.touched).toBe(true);
        element<HTMLFormElement>(fixture.nativeElement, 'form').reset();
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        expect(fixture.componentInstance.group.controls.agreed.touched).toBe(false);
    });

    it('supports Signal Forms and reports touch only on blur', async () => {
        const fixture = TestBed.createComponent(SignalCheckboxHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        expect(input.required).toBe(true);
        input.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().agreed).toBe(true);
        expect(fixture.componentInstance.fields.agreed().touched()).toBe(false);
        input.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.agreed().touched()).toBe(true);
        fixture.componentInstance.locked.set(true);
        await fixture.whenStable();
        expect(input.disabled).toBe(true);
    });

    it('preserves consumer metadata when attaching and detaching the form adapter', async () => {
        const fixture = TestBed.createComponent(UiCheckboxComponent);
        fixture.componentRef.setInput('id', 'own');
        fixture.componentRef.setInput('aria-describedby', 'hint');
        fixture.componentInstance.setUiFormControlState({ id: 'form-id', labelledBy: null, describedBy: 'hint error', invalid: true, required: true, disabled: true });
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        expect(input.id).toBe('form-id');
        expect(input.getAttribute('aria-describedby')).toBe('hint error');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.setUiFormControlState(null);
        await fixture.whenStable();
        expect(input.id).toBe('own');
        expect(input.getAttribute('aria-describedby')).toBe('hint');
        expect(input.disabled).toBe(false);
    });
});

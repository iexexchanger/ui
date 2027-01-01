import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField, disabled, form, required } from '@angular/forms/signals';
import { UiSwitchComponent } from '@ui/components/switch';
import { observeDomListeners } from '../../../../tools/testing/dom-resources';

/**
 * Check form behavior, labels, readonly state, and form ownership. Switch owners to catch stale
 * native reset handlers.
 */
@Component({
    imports: [UiSwitchComponent],
    template: `
        <form id="switch-form-a" (reset)="onReset($event)"></form>
        <form id="switch-form-b"></form>
        <ui-switch id="switch-external" name="notifications" value="yes" uncheckedValue="no"
            [form]="owner()" [defaultChecked]="initial()" aria-label="Уведомления" aria-describedby="switch-hint" />
        <label for="switch-external">Уведомления</label>
        <p id="switch-hint">Описание настройки</p>
        <label id="switch-wrapped"><ui-switch id="switch-inner" /> Внутренняя подпись</label>
        <ui-switch id="switch-controlled" defaultChecked [checked]="controlled()" />
        <ui-switch id="switch-readonly" readonly defaultChecked />
        <fieldset [disabled]="locked()"><ui-switch id="switch-locked" name="locked" /></fieldset>
    `,
})
class NativeSwitchHost {
    readonly owner = signal('switch-form-a');
    readonly initial = signal(true);
    readonly controlled = signal(false);
    readonly locked = signal(true);
    cancelReset = false;

    /**
     * Cancel reset when requested and preserve checked state after bubbling finishes.
     */
    onReset(event: Event): void {
        if (this.cancelReset) {
            event.preventDefault();
        }
    }
}

/**
 * Exercise both forms adapters with actual components. Use updateOn: 'blur' to catch premature
 * touched notifications on toggle.
 */
@Component({
    imports: [UiSwitchComponent, ReactiveFormsModule, FormField],
    template: `
        <form [formGroup]="group">
            <ui-switch id="switch-cva" formControlName="enabled" />
        </form>
        <ui-switch id="switch-signal" [formField]="fields.enabled" />
    `,
})
class FormsSwitchHost {
    readonly group = new FormGroup({
        enabled: new FormControl(false, {
            nonNullable: true,
            validators: Validators.requiredTrue,
            updateOn: 'blur',
        }),
    });
    readonly data = signal({ enabled: false });
    readonly locked = signal(false);
    readonly fields = form(this.data, (path) => {
        required(path.enabled);
        disabled(path.enabled, () => this.locked());
    });
}

/**
 * Find a required native element or report a clear error. Keep the original Angular template
 * intact.
 */
function element<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const result = root.querySelector<T>(selector);
    if (!result) {
        throw new Error(`No Switch element matches ${selector}.`);
    }
    return result;
}

describe('Switch native behavior, forms, and cleanup', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('forwards the switch role, a unique ID, and ARIA attributes to the native input', async () => {
        const fixture = TestBed.createComponent(NativeSwitchHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, '#switch-external');
        expect(root.querySelectorAll('#switch-external')).toHaveLength(1);
        expect(input.tagName).toBe('INPUT');
        expect(input.getAttribute('role')).toBe('switch');
        expect(input.getAttribute('aria-label')).toBe('Уведомления');
        expect(input.getAttribute('aria-describedby')).toBe('switch-hint');
        expect(input.getAttribute('aria-checked')).toBe('true');
        element<HTMLLabelElement>(root, 'label[for=switch-external]').click();
        element<HTMLLabelElement>(root, '#switch-wrapped').click();
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        expect(element<HTMLInputElement>(root, '#switch-inner').checked).toBe(true);
    });

    it('applies defaultChecked only once and preserves explicit false', async () => {
        const fixture = TestBed.createComponent(NativeSwitchHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(element<HTMLInputElement>(root, '#switch-controlled').checked).toBe(false);
        const input = element<HTMLInputElement>(root, '#switch-external');
        input.click();
        fixture.componentInstance.initial.set(false);
        await fixture.whenStable();
        fixture.componentInstance.initial.set(true);
        await fixture.whenStable();
        expect(input.checked).toBe(false);
    });

    it('submits the checked or unchecked value without duplicates', async () => {
        const fixture = TestBed.createComponent(NativeSwitchHost);
        await fixture.whenStable();
        const form = element<HTMLFormElement>(fixture.nativeElement, '#switch-form-a');
        expect(new FormData(form).getAll('notifications')).toEqual(['yes']);
        element<HTMLInputElement>(fixture.nativeElement, '#switch-external').click();
        await fixture.whenStable();
        expect(new FormData(form).getAll('notifications')).toEqual(['no']);
    });

    it('restores the initial selection on reset and honors cancellation', async () => {
        const fixture = TestBed.createComponent(NativeSwitchHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, '#switch-external');
        const form = element<HTMLFormElement>(fixture.nativeElement, '#switch-form-a');
        input.click();
        await fixture.whenStable();
        fixture.componentInstance.cancelReset = true;
        form.reset();
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        fixture.componentInstance.cancelReset = false;
        form.reset();
        await fixture.whenStable();
        expect(input.checked).toBe(true);
        expect(input.closest('ui-switch')?.hasAttribute('data-checked')).toBe(true);
    });

    it('moves submission and reset handling to the new form owner', async () => {
        const fixture = TestBed.createComponent(NativeSwitchHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, '#switch-external');
        const first = element<HTMLFormElement>(fixture.nativeElement, '#switch-form-a');
        const second = element<HTMLFormElement>(fixture.nativeElement, '#switch-form-b');
        fixture.componentInstance.owner.set('switch-form-b');
        await fixture.whenStable();
        input.click();
        await fixture.whenStable();
        first.reset();
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        expect(new FormData(first).has('notifications')).toBe(false);
        expect(new FormData(second).getAll('notifications')).toEqual(['no']);
        second.reset();
        await fixture.whenStable();
        expect(input.checked).toBe(true);
    });

    it.each(['disabled', 'readonly'] as const)('blocks a late change in state %s', async (state) => {
        const fixture = TestBed.createComponent(UiSwitchComponent);
        fixture.componentRef.setInput(state, true);
        await fixture.whenStable();
        const change = vi.fn();
        fixture.componentInstance.registerOnChange(change);
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        input.checked = true;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        expect(fixture.componentInstance.checked()).toBe(false);
        expect(change).not.toHaveBeenCalled();
    });

    it('respects readonly and native disabled fieldsets', async () => {
        const fixture = TestBed.createComponent(NativeSwitchHost);
        await fixture.whenStable();
        const readonly = element<HTMLInputElement>(fixture.nativeElement, '#switch-readonly');
        const locked = element<HTMLInputElement>(fixture.nativeElement, '#switch-locked');
        readonly.click();
        locked.checked = true;
        locked.dispatchEvent(new Event('change', { bubbles: true }));
        await fixture.whenStable();
        expect(readonly.checked).toBe(true);
        expect(locked.checked).toBe(false);
        fixture.componentInstance.locked.set(false);
        await fixture.whenStable();
        locked.click();
        await fixture.whenStable();
        expect(locked.checked).toBe(true);
    });

    it('cancels toggling without updating the model or calling the form callback', async () => {
        const fixture = TestBed.createComponent(UiSwitchComponent);
        await fixture.whenStable();
        const change = vi.fn();
        fixture.componentInstance.registerOnChange(change);
        const subscription = fixture.componentInstance.checkedChangeDetails.subscribe((details) => details.cancel());
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        input.click();
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        expect(change).not.toHaveBeenCalled();
        expect(fixture.componentInstance.checked()).toBe(false);
        subscription.unsubscribe();
        input.click();
        await fixture.whenStable();
        expect(change).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('validates required with a native browser constraint', async () => {
        const fixture = TestBed.createComponent(UiSwitchComponent);
        fixture.componentRef.setInput('required', true);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        expect(input.validity.valueMissing).toBe(true);
        input.click();
        await fixture.whenStable();
        expect(input.validity.valid).toBe(true);
    });

    it('supports CVA blur, repeated blur after reset, and disabled state', async () => {
        const fixture = TestBed.createComponent(FormsSwitchHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, '#switch-cva');
        const control = fixture.componentInstance.group.controls.enabled;
        input.click();
        await fixture.whenStable();
        expect(control.value).toBe(false);
        expect(control.touched).toBe(false);
        input.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(control.value).toBe(true);
        element<HTMLFormElement>(fixture.nativeElement, 'form').reset();
        await fixture.whenStable();
        expect(input.checked).toBe(false);
        expect(control.touched).toBe(false);
        input.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(control.touched).toBe(true);
        control.disable();
        await fixture.whenStable();
        expect(input.disabled).toBe(true);
    });

    it('supports checked, touched, required, and disabled states in Signal Forms', async () => {
        const fixture = TestBed.createComponent(FormsSwitchHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, '#switch-signal');
        expect(input.required).toBe(true);
        input.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().enabled).toBe(true);
        expect(fixture.componentInstance.fields.enabled().touched()).toBe(false);
        input.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.enabled().touched()).toBe(true);
        fixture.componentInstance.locked.set(true);
        await fixture.whenStable();
        expect(input.disabled).toBe(true);
    });

    it('forwards ARIA and uiFormControl metadata and preserves the public focus method', async () => {
        const fixture = TestBed.createComponent(UiSwitchComponent);
        fixture.componentRef.setInput('id', 'own-switch');
        fixture.componentRef.setInput('aria-label', 'Прежнее имя');
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        expect(input.getAttribute('aria-label')).toBe('Прежнее имя');

        fixture.componentRef.setInput('aria-label', 'Стандартное имя');
        fixture.componentRef.setInput('aria-describedby', 'hint');
        fixture.componentInstance.setUiFormControlState({ id: 'form-switch', labelledBy: null, describedBy: 'hint error', required: true, disabled: true, invalid: true });
        await fixture.whenStable();
        expect(input.id).toBe('form-switch');
        expect(input.getAttribute('aria-label')).toBe('Стандартное имя');
        expect(input.getAttribute('aria-describedby')).toBe('hint error');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.disabled).toBe(true);
        fixture.componentInstance.setUiFormControlState(null);
        fixture.componentRef.setInput('aria-invalid', false);
        await fixture.whenStable();
        expect(input.id).toBe('own-switch');
        expect(input.getAttribute('aria-describedby')).toBe('hint');
        expect(input.getAttribute('aria-invalid')).toBe('false');
        fixture.componentInstance.focus({ preventScroll: true });
        expect(document.activeElement).toBe(input);
    });

    it('removes the reset listener and ignores a pending microtask after teardown', async () => {
        const fixture = TestBed.createComponent(NativeSwitchHost);
        await fixture.whenStable();
        const second = element<HTMLFormElement>(fixture.nativeElement, '#switch-form-b');
        const listeners = observeDomListeners(second, ['reset']);
        try {
            fixture.componentInstance.owner.set('switch-form-b');
            await fixture.whenStable();
            expect(listeners.remaining()).toEqual(['reset:bubble']);
            second.reset();
            fixture.destroy();
            await Promise.resolve();
            expect(listeners.remaining()).toEqual([]);
        } finally {
            listeners.restore();
        }
    });
});

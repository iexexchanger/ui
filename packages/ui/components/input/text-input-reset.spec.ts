import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { UiTextInputComponent } from '@ui/components/input';

/**
 * Reset a native form around a signal-based text control. Exercise event cancellation and disabled
 * fields through the public UI.
 */
@Component({
    imports: [UiTextInputComponent],
    template: `
        <form (reset)="cancelReset() ? $event.preventDefault() : null">
            <ui-text-input name="text" required clearable [(value)]="value"
                [readonly]="readonly()" [disabled]="disabled()" />
        </form>
    `,
})
class NativeTextResetHost {
    readonly value = signal('Начальное значение');
    readonly cancelReset = signal(false);
    readonly readonly = signal(false);
    readonly disabled = signal(false);
}

/**
 * Delegate reset to Angular Signal Forms, which takes precedence over the DOM defaultValue. The
 * browser's native reset runs after the user's reset handler.
 */
@Component({
    imports: [UiTextInputComponent, FormField],
    template: `
        <form (reset)="fields().reset({ text: 'Восстановлено' })">
            <ui-text-input name="text" [formField]="fields.text" clearable />
        </form>
    `,
})
class SignalTextResetHost {
    readonly data = signal({ text: 'Начальное значение' });
    readonly fields = form(this.data);
}

/**
 * Move the existing field between forms without recreating the Angular view. Resetting the current
 * owner should sync the DOM with the standalone signal model.
 */
@Component({
    imports: [UiTextInputComponent],
    template: `
        <form id="text-original-owner"><ui-text-input name="text" [(value)]="value" /></form>
        <form id="text-next-owner"></form>
    `,
})
class TextResetOwnershipHost {
    readonly value = signal('Начальное значение');
}

/**
 * Keep Signal Forms in control when moving a live field to another form. Reset again with an
 * unchanged model value to detect a stale DOM value.
 */
@Component({
    imports: [UiTextInputComponent, FormField],
    template: `
        <form id="signal-text-original-owner"><ui-text-input [formField]="fields.text" /></form>
        <form id="signal-text-next-owner" (reset)="fields().reset({ text: 'Восстановлено' })"></form>
    `,
})
class SignalTextResetOwnershipHost {
    readonly data = signal({ text: 'Начальное значение' });
    readonly fields = form(this.data);
}

/**
 * Find a required element in the test template. Infer the result type from the call site without
 * resorting to any.
 */
function nativeElement<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`No element matches ${selector}.`);
    return element;
}

describe('TextInput native reset synchronization', () => {
    it('resets the model and DOM from the current form after moving the field', async () => {
        const fixture = TestBed.createComponent(TextResetOwnershipHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const wrapper = nativeElement(root, 'ui-text-input');
        const input = nativeElement<HTMLInputElement>(wrapper, 'input');
        const nextOwner = nativeElement<HTMLFormElement>(root, '#text-next-owner');
        input.value = 'Отредактировано';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('Отредактировано');

        nextOwner.appendChild(wrapper);
        expect(input.form).toBe(nextOwner);
        nextOwner.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('');
        expect(input.value).toBe('');
        expect(new FormData(nextOwner).get('text')).toBe('');
    });

    it('preserves the Signal Forms model after moving the field and resetting again', async () => {
        const fixture = TestBed.createComponent(SignalTextResetOwnershipHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const wrapper = nativeElement(root, 'ui-text-input');
        const input = nativeElement<HTMLInputElement>(wrapper, 'input');
        const nextOwner = nativeElement<HTMLFormElement>(root, '#signal-text-next-owner');
        fixture.componentInstance.data.set({ text: 'Отредактировано' });
        await fixture.whenStable();
        nextOwner.appendChild(wrapper);

        nextOwner.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().text).toBe('Восстановлено');
        expect(input.value).toBe('Восстановлено');

        nextOwner.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().text).toBe('Восстановлено');
        expect(input.value).toBe('Восстановлено');
        expect(new FormData(nextOwner).get(input.name)).toBe('Восстановлено');
    });

    it('updates the model, FormData, required state, and clear button after a browser reset', async () => {
        const fixture = TestBed.createComponent(NativeTextResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = nativeElement<HTMLFormElement>(root, 'form');
        const input = nativeElement<HTMLInputElement>(root, 'input');
        expect(root.querySelector('button')).not.toBeNull();
        form.reset();
        await fixture.whenStable();
        expect(input.value).toBe(input.defaultValue);
        expect(fixture.componentInstance.value()).toBe(input.value);
        expect(new FormData(form).get('text')).toBe('');
        expect(input.validity.valueMissing).toBe(true);
        expect(root.querySelector('button')).toBeNull();
    });

    it('waits for the default action even when the browser runs a microtask checkpoint during reset', async () => {
        const fixture = TestBed.createComponent(NativeTextResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = nativeElement<HTMLFormElement>(root, 'form');
        const input = nativeElement<HTMLInputElement>(root, 'input');
        form.dispatchEvent(new Event('reset', { bubbles: true, cancelable: true }));
        // A trusted reset click can trigger a microtask checkpoint before the default action.
        // Reproduce that boundary here. The end-to-end test uses a real click.
        await Promise.resolve();
        input.value = input.defaultValue;
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('');
        expect(root.querySelector('button')).toBeNull();
    });

    it('retains the new Signal Forms value set by the form\'s reset handler', async () => {
        const fixture = TestBed.createComponent(SignalTextResetHost);
        await fixture.whenStable();
        fixture.componentInstance.data.set({ text: 'Отредактировано' });
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = nativeElement<HTMLFormElement>(root, 'form');
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().text).toBe('Восстановлено');
        expect(nativeElement<HTMLInputElement>(root, 'input').value).toBe('Восстановлено');
        // Signal Forms gives the control its own native name.
        const input = nativeElement<HTMLInputElement>(root, 'input');
        expect(input.name).not.toBe('');
        expect(new FormData(form).get(input.name)).toBe('Восстановлено');
    });

    it('honors reset cancellation and resyncs readonly and disabled fields', async () => {
        const fixture = TestBed.createComponent(NativeTextResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = nativeElement<HTMLFormElement>(root, 'form');
        const input = nativeElement<HTMLInputElement>(root, 'input');
        fixture.componentInstance.cancelReset.set(true);
        await fixture.whenStable();
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('Начальное значение');
        expect(input.value).toBe('Начальное значение');
        fixture.componentInstance.cancelReset.set(false);
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        input.defaultValue = 'Нативный default';
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('Нативный default');
        fixture.componentInstance.disabled.set(true);
        fixture.componentInstance.value.set('Другое значение');
        await fixture.whenStable();
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(input.value);
        expect(new FormData(form).has('text')).toBe(false);
    });

    it('removes the form listener and discards pending resets when the field is destroyed', async () => {
        const fixture = TestBed.createComponent(NativeTextResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = nativeElement<HTMLFormElement>(root, 'form');
        const removed = vi.spyOn(form, 'removeEventListener');
        form.reset();
        fixture.destroy();
        await TestBed.inject(ApplicationRef).whenStable();
        expect(removed).toHaveBeenCalledWith('reset', expect.any(Function));
        expect(fixture.componentInstance.value()).toBe('Начальное значение');
    });
});

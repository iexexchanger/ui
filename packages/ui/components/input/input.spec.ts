import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiInputDirective,
    UiInputOverlayLabelDirective,
    UiTextInputComponent,
    inputVariants,
} from '@ui/components/input';
import type { UiInputAriaInvalid } from '@ui/components/input';
import { UiFormControlDirective, UiFormItemComponent } from '@ui/components/form';

/**
 * Exercise native attributes, several ARIA bindings, and Angular Forms with real inputs and the
 * original templates.
 */
@Component({
    imports: [UiInputDirective, ReactiveFormsModule, UiFormControlDirective, UiFormItemComponent],
    template: `
        <label for="native">Имя</label>
        <input uiInput id="native" name="name" autocomplete="given-name" required maxlength="20" [formControl]="control" />
        <input uiInput id="static" aria-invalid="true" />
        <input uiInput id="attribute" [attr.aria-invalid]="attribute()" />
        <input uiInput id="aria" [aria-invalid]="aria()" />
        <input uiInput id="flag" [invalid]="invalid()" />
        <input uiInput id="file" type="file" accept="image/*" multiple />
        <input uiInput id="number" type="number" [formControl]="amount" />
        <ui-form-item><input uiInput uiFormControl [formControl]="control" /></ui-form-item>
    `,
})
class NativeInputTestHost {
    readonly control = new FormControl('Анна', { nonNullable: true });
    readonly amount = new FormControl<number | null>(5);
    readonly attribute = signal<string | null>('true');
    readonly aria = signal<UiInputAriaInvalid | null>('grammar');
    readonly invalid = signal(true);
}

/**
 * Check attribute forwarding to the native field and value clearing. The ID and label must target
 * the focusable input inside the wrapper.
 */
@Component({
    imports: [UiTextInputComponent, UiInputOverlayLabelDirective],
    template: `
        <label for="wrapper">Имя</label>
        <span id="wrapper-description">Описание</span>
        <ui-text-input id="wrapper" name="username" aria-label="Текстовое имя" aria-describedby="wrapper-description"
            autocomplete="username" inputmode="text" required clearable [(value)]="value"
            [readonly]="readonly()" [disabled]="disabled()" (valueChange)="changes = changes + 1" />
        <ui-text-input id="overlay" value="" clearable>
            <label uiInputOverlayLabel for="overlay">Подпись внутри</label>
        </ui-text-input>
    `,
})
class TextInputTestHost {
    readonly value = signal('Анна');
    readonly readonly = signal(false);
    readonly disabled = signal(false);
    changes = 0;
}

/**
 * Find a required native element in a known template. Fail with a clear error if it is missing.
 */
function element<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const found = root.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
}

describe('Input attributes, values, and accessibility', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('preserves native field semantics and constraints', async () => {
        const fixture = TestBed.createComponent(NativeInputTestHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, '#native');
        expect(input.getAttribute('data-slot')).toBe('input');
        expect(input.getAttribute('role')).toBeNull();
        expect(input.required).toBe(true);
        expect(input.maxLength).toBe(20);
        expect(input.autocomplete).toBe('given-name');
        expect(input.name).toBe('name');
        expect(element<HTMLLabelElement>(fixture.nativeElement, 'label').control).toBe(input);
    });

    it('keeps static aria-invalid and updates the invalid flag', async () => {
        const fixture = TestBed.createComponent(NativeInputTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(element(root, '#static').getAttribute('aria-invalid')).toBe('true');
        expect(element(root, '#flag').getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();
        expect(element(root, '#flag').getAttribute('aria-invalid')).toBeNull();
    });

    it('preserves initial and dynamic attr.aria-invalid bindings', async () => {
        const fixture = TestBed.createComponent(NativeInputTestHost);
        await fixture.whenStable();
        const input = element(fixture.nativeElement, '#attribute');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.attribute.set('false');
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('false');
        fixture.componentInstance.attribute.set(null);
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('accepts typed ARIA values including grammar and spelling', async () => {
        const fixture = TestBed.createComponent(NativeInputTestHost);
        await fixture.whenStable();
        const input = element(fixture.nativeElement, '#aria');
        expect(input.getAttribute('aria-invalid')).toBe('grammar');
        fixture.componentInstance.aria.set('spelling');
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('spelling');
        fixture.componentInstance.aria.set(false);
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('false');
    });

    it('syncs user input, programmatic values, disabled state, and form reset', async () => {
        const fixture = TestBed.createComponent(NativeInputTestHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, '#native');
        input.value = 'Ольга';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(fixture.componentInstance.control.value).toBe('Ольга');
        fixture.componentInstance.control.disable();
        expect(input.disabled).toBe(true);
        fixture.componentInstance.control.enable();
        fixture.componentInstance.control.reset();
        expect(input.disabled).toBe(false);
        expect(input.value).toBe('Анна');
    });

    it('preserves Angular\'s number value accessor and the native file input', async () => {
        const fixture = TestBed.createComponent(NativeInputTestHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, '#number');
        input.value = '12.5';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(fixture.componentInstance.amount.value).toBe(12.5);
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(fixture.componentInstance.amount.value).toBeNull();
        const file = element<HTMLInputElement>(fixture.nativeElement, '#file');
        expect(file.type).toBe('file');
        expect(file.multiple).toBe(true);
        expect(file.accept).toBe('image/*');
        expect(file.value).toBe('');
    });

    it('prioritizes custom classes over conflicting base dimensions', () => {
        const classes = inputVariants({ className: 'h-12 px-4 rounded-none' }).split(' ');
        expect(classes).toContain('h-12');
        expect(classes).not.toContain('h-[var(--ui-input-height,2rem)]');
        expect(classes).not.toContain('px-2.5');
        expect(classes).not.toContain('rounded-lg');
    });

    it('links labels and ARIA attributes to the inner input without duplicating IDs', async () => {
        const fixture = TestBed.createComponent(TextInputTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, '#wrapper');
        expect(input.tagName).toBe('INPUT');
        expect(root.querySelectorAll('#wrapper')).toHaveLength(1);
        expect(element<HTMLLabelElement>(root, 'label').control).toBe(input);
        expect(input.getAttribute('aria-label')).toBe('Текстовое имя');
        expect(input.getAttribute('aria-describedby')).toBe('wrapper-description');
        expect(input.getAttribute('aria-required')).toBe('true');
        expect(input.required).toBe(true);
        expect(input.name).toBe('username');
        expect(input.autocomplete).toBe('username');
        expect(input.inputMode).toBe('text');
    });

    it('clears text with one event and restores focus without leaving an extra button', async () => {
        const fixture = TestBed.createComponent(TextInputTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, '#wrapper');
        element(root, 'button').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('');
        expect(fixture.componentInstance.changes).toBe(1);
        expect(input.value).toBe('');
        expect(document.activeElement).toBe(input);
        expect(root.querySelector('button')).toBeNull();
    });

    it('prevents clearing readonly and disabled fields even on a late click', async () => {
        const fixture = TestBed.createComponent(TextInputTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const clear = element(root, 'button');
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        clear.click();
        expect(fixture.componentInstance.value()).toBe('Анна');
        expect(root.querySelector('button')).toBeNull();
        fixture.componentInstance.readonly.set(false);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(element<HTMLInputElement>(root, '#wrapper').disabled).toBe(true);
        expect(root.querySelector('button')).toBeNull();
    });

    it('forwards regular input to the signal model and supports an overlay label', async () => {
        const fixture = TestBed.createComponent(TextInputTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, '#wrapper');
        input.value = 'Новое имя';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(fixture.componentInstance.value()).toBe('Новое имя');
        expect(fixture.componentInstance.changes).toBe(1);
        expect(element<HTMLInputElement>(root, '#overlay').placeholder).toBe(' ');
        expect(element<HTMLLabelElement>(root, 'label[uiInputOverlayLabel]').control?.id).toBe('overlay');
    });

    it('syncs the native field even when the model value matches', async () => {
        const fixture = TestBed.createComponent(UiTextInputComponent);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');

        input.value = 'сырой ввод';
        fixture.componentInstance.setValue('');

        expect(fixture.componentInstance.value()).toBe('');
        expect(input.value).toBe('');

        fixture.componentInstance.setValue('123');

        expect(fixture.componentInstance.value()).toBe('123');
        expect(input.value).toBe('123');
    });

    it('merges bridge descriptions and restores local inputs after disconnection', async () => {
        const fixture = TestBed.createComponent(UiTextInputComponent);
        fixture.componentRef.setInput('aria-describedby', 'custom shared');
        fixture.componentRef.setInput('id', 'own');
        fixture.componentInstance.setUiFormControlState({
            id: 'form-id', describedBy: 'form-description shared', disabled: true, invalid: true, required: true,
        });
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture.nativeElement, 'input');
        expect(input.id).toBe('form-id');
        expect(input.getAttribute('aria-describedby')).toBe('form-description shared custom');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.disabled).toBe(true);
        expect(input.required).toBe(true);
        fixture.componentInstance.setUiFormControlState(null);
        await fixture.whenStable();
        expect(input.id).toBe('own');
        expect(input.getAttribute('aria-describedby')).toBe('custom shared');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(input.disabled).toBe(false);
        expect(input.required).toBe(false);
    });
});

import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { UiFormControlDirective, UiFormItemComponent } from '@ui/components/form';
import { UiTextareaDirective } from '@ui/components/textarea';

/**
 * Check native ARIA attributes independently of the directive's explicit error state. Use native
 * textareas with zoneless updates throughout.
 */
@Component({
    imports: [UiTextareaDirective],
    template: `
        <textarea uiTextarea id="static-true" aria-invalid="true"></textarea>
        <textarea uiTextarea id="static-grammar" aria-invalid="grammar"></textarea>
        <textarea uiTextarea id="static-spelling" aria-invalid="spelling"></textarea>
        <textarea uiTextarea id="attribute" [attr.aria-invalid]="attribute()"></textarea>
        <textarea uiTextarea id="flag" [invalid]="invalid()"></textarea>
        <textarea uiTextarea id="restored" aria-invalid="spelling" [invalid]="invalid()"></textarea>
        <textarea uiTextarea id="restored-attribute" [attr.aria-invalid]="restoredAttribute()" [invalid]="invalid()"></textarea>
    `,
})
class NativeTextareaAriaHost {
    readonly attribute = signal<string | null>('grammar');
    readonly restoredAttribute = signal<string | null>('grammar');
    readonly invalid = signal(true);
}

/**
 * Connect a textarea to the form adapter without an ARIA override. Reveal the error after user
 * interaction and clear it when the value is corrected.
 */
@Component({
    imports: [UiTextareaDirective, ReactiveFormsModule, UiFormControlDirective, UiFormItemComponent],
    template: `
        <ui-form-item>
            <textarea uiTextarea uiFormControl [formControl]="control"></textarea>
        </ui-form-item>
    `,
})
class FormTextareaAriaHost {
    readonly control = new FormControl('', { nonNullable: true, validators: Validators.required });
}

/**
 * Toggle an explicit ARIA override and check that the invalid shorthand takes precedence. Undefined
 * releases directive control, while null explicitly removes the attribute.
 */
@Component({
    imports: [UiTextareaDirective],
    template: `<textarea uiTextarea [aria-invalid]="aria()" [invalid]="invalid()"></textarea>`,
})
class ControlledTextareaAriaHost {
    readonly aria = signal<boolean | 'true' | 'false' | 'grammar' | 'spelling' | null | undefined>('grammar');
    readonly invalid = signal(false);
}

/**
 * Find a required native field in the template.
 *
 * @param root Root of the mounted Angular view.
 * @param selector Selector for the desired field.
 * @returns The matching textarea.
 */
function textarea(root: HTMLElement, selector: string): HTMLTextAreaElement {
    const element = root.querySelector<HTMLTextAreaElement>(selector);
    if (!element) {
        throw new Error(`No field matches ${selector}.`);
    }
    return element;
}

describe('Textarea native ARIA error semantics', () => {
    it('preserves static true, grammar, and spelling values', async () => {
        const fixture = TestBed.createComponent(NativeTextareaAriaHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(textarea(root, '#static-true').getAttribute('aria-invalid')).toBe('true');
        expect(textarea(root, '#static-grammar').getAttribute('aria-invalid')).toBe('grammar');
        expect(textarea(root, '#static-spelling').getAttribute('aria-invalid')).toBe('spelling');
    });

    it('preserves initial and dynamic attr.aria-invalid bindings', async () => {
        const fixture = TestBed.createComponent(NativeTextareaAriaHost);
        await fixture.whenStable();
        const element = textarea(fixture.nativeElement, '#attribute');
        expect(element.getAttribute('aria-invalid')).toBe('grammar');
        fixture.componentInstance.attribute.set('spelling');
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('spelling');
        fixture.componentInstance.attribute.set(null);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBeNull();
    });

    it('sets invalid and restores the original ARIA state when the override ends', async () => {
        const fixture = TestBed.createComponent(NativeTextareaAriaHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(textarea(root, '#flag').getAttribute('aria-invalid')).toBe('true');
        expect(textarea(root, '#restored').getAttribute('aria-invalid')).toBe('true');
        expect(textarea(root, '#restored-attribute').getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();
        expect(textarea(root, '#flag').getAttribute('aria-invalid')).toBeNull();
        expect(textarea(root, '#restored').getAttribute('aria-invalid')).toBe('spelling');
        expect(textarea(root, '#restored-attribute').getAttribute('aria-invalid')).toBe('grammar');
        fixture.componentInstance.restoredAttribute.set('spelling');
        await fixture.whenStable();
        expect(textarea(root, '#restored-attribute').getAttribute('aria-invalid')).toBe('spelling');
        fixture.componentInstance.restoredAttribute.set(null);
        await fixture.whenStable();
        expect(textarea(root, '#restored-attribute').getAttribute('aria-invalid')).toBeNull();
    });

    it.each(['spelling', null])(
        'keeps the current native binding %j after invalid clears',
        async (value) => {
            const fixture = TestBed.createComponent(NativeTextareaAriaHost);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const element = textarea(root, '#restored-attribute');
            expect(element.getAttribute('aria-invalid')).toBe('true');

            fixture.componentInstance.restoredAttribute.set(value);
            await fixture.whenStable();
            expect(element.getAttribute('aria-invalid')).toBe(value);
            fixture.componentInstance.invalid.set(false);
            await fixture.whenStable();
            expect(element.getAttribute('aria-invalid')).toBe(value);
        },
    );

    it('retains the updated native binding when invalid clears on the server', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const fixture = TestBed.createComponent(NativeTextareaAriaHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const element = textarea(root, '#restored-attribute');
        expect(element.getAttribute('aria-invalid')).toBe('true');

        fixture.componentInstance.restoredAttribute.set('spelling');
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('spelling');
        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('spelling');
    });

    it('updates an explicit ARIA value and gives invalid precedence', async () => {
        const fixture = TestBed.createComponent(ControlledTextareaAriaHost);
        await fixture.whenStable();
        const element = textarea(fixture.nativeElement, 'textarea');
        expect(element.getAttribute('aria-invalid')).toBe('grammar');
        fixture.componentInstance.aria.set('spelling');
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('spelling');
        fixture.componentInstance.invalid.set(true);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.aria.set(false);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('false');
        fixture.componentInstance.aria.set(null);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBeNull();
    });

    it('returns control to native bindings when the explicit ARIA override clears', async () => {
        const fixture = TestBed.createComponent(ControlledTextareaAriaHost);
        await fixture.whenStable();
        const element = textarea(fixture.nativeElement, 'textarea');
        fixture.componentInstance.aria.set(undefined);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBeNull();
        element.setAttribute('aria-invalid', 'spelling');
        fixture.componentInstance.invalid.set(true);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('spelling');
    });

    it('keeps the latest true value from the explicit input after invalid clears', async () => {
        const fixture = TestBed.createComponent(ControlledTextareaAriaHost);
        await fixture.whenStable();
        const element = textarea(fixture.nativeElement, 'textarea');
        expect(element.getAttribute('aria-invalid')).toBe('grammar');
        fixture.componentInstance.invalid.set(true);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('true');

        fixture.componentInstance.aria.set('true');
        await fixture.whenStable();
        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('true');
    });

    it('lets uiFormControl manage the native field\'s error state', async () => {
        const fixture = TestBed.createComponent(FormTextareaAriaHost);
        await fixture.whenStable();
        const element = textarea(fixture.nativeElement, 'textarea');
        expect(element.getAttribute('aria-invalid')).toBeNull();
        fixture.componentInstance.control.markAsTouched();
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.control.setValue('Исправленное значение');
        await fixture.whenStable();
        expect(element.getAttribute('aria-invalid')).toBeNull();
    });

    it('preserves static ARIA semantics on the server', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const fixture = TestBed.createComponent(NativeTextareaAriaHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(textarea(root, '#static-true').getAttribute('aria-invalid')).toBe('true');
        expect(textarea(root, '#static-grammar').getAttribute('aria-invalid')).toBe('grammar');
        expect(textarea(root, '#static-spelling').getAttribute('aria-invalid')).toBe('spelling');
        expect(textarea(root, '#flag').getAttribute('aria-invalid')).toBe('true');
    });
});

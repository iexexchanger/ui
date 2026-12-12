import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiPasswordInputComponent } from '@ui/components/password-input';

/**
 * Exercise the field and its actions in a native form through public inputs and DOM events. Keep
 * the original template so the tests catch missing ARIA, button, and value bindings.
 */
@Component({
    imports: [UiPasswordInputComponent],
    template: `
        <form>
            <span id="password-label">Пароль доступа</span>
            <span id="password-help">Сохраните пароль в менеджере.</span>
            <ui-password-input
                id="account-password"
                name="password"
                aria-label="Пароль"
                aria-labelledby="password-label"
                aria-describedby="password-help"
                [(value)]="password"
                [disabled]="disabled()"
                [readonly]="readonly()"
                clearable
                toggleMask
            />
            <button type="submit">Сохранить</button>
        </form>
    `,
})
class PasswordHost {
    readonly password = signal('Пример-123');
    readonly disabled = signal(false);
    readonly readonly = signal(false);
}

@Component({
    imports: [UiPasswordInputComponent, FormField, ReactiveFormsModule],
    template: `
        <ui-password-input [formField]="fields.password" toggleMask />
        <form><ui-password-input [formControl]="control" clearable toggleMask /></form>
        <button type="button">Внешняя цель</button>
    `,
})
class PasswordFormsHost {
    readonly data = signal({ password: 'signal-secret' });
    readonly fields = form(this.data);
    readonly control = new FormControl('reactive-secret', { nonNullable: true, updateOn: 'blur' });
}

/**
 * Move a live control between forms without destroying the Angular view. A native reset in the new
 * form must preserve the CVA model.
 */
@Component({
    imports: [UiPasswordInputComponent, ReactiveFormsModule],
    template: `
        <form id="password-original-owner"><ui-password-input [formControl]="control" /></form>
        <form id="password-next-owner"></form>
    `,
})
class PasswordResetOwnershipHost {
    readonly control = new FormControl('initial-secret', { nonNullable: true });
}

/**
 * Find a required element and type it according to the native tag in the template. Fail on a
 * missing button so a skipped click cannot pass silently.
 */
function requiredElement<T extends HTMLElement>(host: HTMLElement, selector: string): T {
    const element = host.querySelector<T>(selector);
    if (!element) {
        throw new Error(`No password control element matches ${selector}.`);
    }
    return element;
}

describe('Password Input accessibility and action completion', () => {
    it('commits the password only after IME compositionend without duplicating the CVA event', async () => {
        const fixture = TestBed.createComponent(UiPasswordInputComponent);
        fixture.componentRef.setInput('value', 'initial');
        await fixture.whenStable();
        const input = requiredElement<HTMLInputElement>(fixture.nativeElement as HTMLElement, 'input');
        const change = vi.fn();
        fixture.componentInstance.registerOnChange(change);
        input.value = '候';
        input.dispatchEvent(new InputEvent('input', {bubbles: true, isComposing: true}));
        expect(fixture.componentInstance.value()).toBe('initial');
        expect(change).not.toHaveBeenCalled();
        input.value = '候補';
        input.dispatchEvent(new CompositionEvent('compositionend', {bubbles: true, data: '候補'}));
        input.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertFromComposition'}));
        expect(fixture.componentInstance.value()).toBe('候補');
        expect(change).toHaveBeenCalledExactlyOnceWith('候補');
    });
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('reports touched to Signal Forms when focus leaves the entire control, including the visibility toggle', async () => {
        const fixture = TestBed.createComponent(PasswordFormsHost);
        await fixture.whenStable();
        const node = (fixture.nativeElement as HTMLElement).querySelector('ui-password-input')!;
        const input = requiredElement<HTMLInputElement>(node as HTMLElement, 'input');
        const toggle = requiredElement<HTMLButtonElement>(node as HTMLElement, 'button');
        input.focus();
        toggle.focus();
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.password().touched()).toBe(false);
        toggle.blur();
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.password().touched()).toBe(true);
    });

    it('supports Reactive Forms through CVA, commits on blur, and reports touched again after reset', async () => {
        const fixture = TestBed.createComponent(PasswordFormsHost);
        await fixture.whenStable();
        const node = (fixture.nativeElement as HTMLElement).querySelectorAll(
            'ui-password-input',
        )[1] as HTMLElement;
        const input = requiredElement<HTMLInputElement>(node, 'input');
        const control = fixture.componentInstance.control;
        input.focus();
        input.value = 'updated-secret';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(control.value).toBe('reactive-secret');
        input.blur();
        await fixture.whenStable();
        expect(control.value).toBe('updated-secret');
        control.reset('reset-secret');
        await fixture.whenStable();
        expect(input.value).toBe('reset-secret');
        expect(control.untouched).toBe(true);
        input.focus();
        input.blur();
        await fixture.whenStable();
        expect(control.touched).toBe(true);
        control.disable();
        await fixture.whenStable();
        expect(input.disabled).toBe(true);
        expect(requiredElement<HTMLButtonElement>(node, 'button').disabled).toBe(true);
    });

    it('restores the original password to the model and DOM on native reset', async () => {
        const fixture = TestBed.createComponent(PasswordHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const input = requiredElement<HTMLInputElement>(host, 'input');
        input.value = 'Другой пароль';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        requiredElement<HTMLFormElement>(host, 'form').reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.password()).toBe('Пример-123');
        expect(input.value).toBe('Пример-123');
    });

    it('keeps a standalone FormControl and the DOM in sync on native reset without restoring the initial password', async () => {
        const fixture = TestBed.createComponent(PasswordFormsHost);
        await fixture.whenStable();
        fixture.componentInstance.control.setValue('current-secret');
        await fixture.whenStable();
        const formElement = requiredElement<HTMLFormElement>(
            fixture.nativeElement as HTMLElement,
            'form',
        );
        formElement.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('current-secret');
        expect(requiredElement<HTMLInputElement>(formElement, 'input').value).toBe(
            'current-secret',
        );
    });

    it('restores the DOM from the current model after moving a live CVA field to a new form', async () => {
        const fixture = TestBed.createComponent(PasswordResetOwnershipHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const nextOwner = requiredElement<HTMLFormElement>(root, '#password-next-owner');
        const wrapper = requiredElement(root, 'ui-password-input');
        const input = requiredElement<HTMLInputElement>(wrapper, 'input');
        fixture.componentInstance.control.setValue('current-secret');
        await fixture.whenStable();

        nextOwner.appendChild(wrapper);
        expect(input.form).toBe(nextOwner);
        nextOwner.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.control.value).toBe('current-secret');
        expect(input.value).toBe('current-secret');
    });

    it('forwards the name and descriptions to the native field while preserving native submission', async () => {
        const fixture = TestBed.createComponent(PasswordHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const input = requiredElement<HTMLInputElement>(host, 'input');
        const wrapper = requiredElement(host, 'ui-password-input');

        expect(input.getAttribute('aria-label')).toBe('Пароль');
        expect(input.getAttribute('aria-labelledby')).toBe('password-label');
        expect(input.getAttribute('aria-describedby')).toBe('password-help');
        expect(wrapper.hasAttribute('aria-label')).toBe(false);
        expect(wrapper.hasAttribute('aria-labelledby')).toBe(false);
        expect(host.querySelectorAll('#account-password')).toHaveLength(1);
        expect(new FormData(requiredElement<HTMLFormElement>(host, 'form')).get('password')).toBe(
            'Пример-123',
        );
    });

    it('returns focus after keyboard clearing before removing the clear button', async () => {
        const fixture = TestBed.createComponent(PasswordHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const input = requiredElement<HTMLInputElement>(host, 'input');
        const clear = requiredElement<HTMLButtonElement>(
            host,
            'button[aria-label="Очистить пароль"]',
        );
        const focus = vi.spyOn(input, 'focus');
        clear.focus();
        // A native click with detail=0 represents keyboard activation of the button.
        clear.click();
        await fixture.whenStable();

        expect(fixture.componentInstance.password()).toBe('');
        expect(input.value).toBe('');
        expect(host.contains(clear)).toBe(false);
        expect(document.activeElement).toBe(input);
        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    });

    it('toggles visibility while preserving the value, button focus, and accessible state', async () => {
        const fixture = TestBed.createComponent(PasswordHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const toggle = requiredElement<HTMLButtonElement>(
            host,
            'button[aria-label="Показать пароль"]',
        );
        const input = requiredElement<HTMLInputElement>(host, 'input');
        toggle.focus();
        toggle.click();
        await fixture.whenStable();

        expect(input.type).toBe('text');
        expect(toggle.getAttribute('aria-controls')).toBe(input.id);
        expect(toggle.getAttribute('aria-pressed')).toBe('true');
        expect(document.activeElement).toBe(toggle);
        toggle.click();
        await fixture.whenStable();
        expect(input.type).toBe('password');
        expect(toggle.getAttribute('aria-pressed')).toBe('false');
        expect(fixture.componentInstance.password()).toBe('Пример-123');
    });

    it.each(['disabled', 'readonly'] as const)(
        'blocks late input and clearing when %s',
        async (state) => {
            const fixture = TestBed.createComponent(PasswordHost);
            await fixture.whenStable();
            const host = fixture.nativeElement as HTMLElement;
            const input = requiredElement<HTMLInputElement>(host, 'input');
            const clear = requiredElement<HTMLButtonElement>(
                host,
                'button[aria-label="Очистить пароль"]',
            );

            fixture.componentInstance[state].set(true);
            await fixture.whenStable();
            // A retained reference to the old button must still respect the updated state.
            clear.click();
            input.value = 'Позднее событие';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await fixture.whenStable();

            expect(fixture.componentInstance.password()).toBe('Пример-123');
            expect(host.querySelector('button[aria-label="Очистить пароль"]')).toBeNull();
            expect(state === 'disabled' ? input.disabled : input.readOnly).toBe(true);
        },
    );

    it('routes the public focus method to the native field', async () => {
        const fixture = TestBed.createComponent(PasswordHost);
        await fixture.whenStable();
        const component = fixture.debugElement.query(By.directive(UiPasswordInputComponent))
            .componentInstance as UiPasswordInputComponent;
        component.focus({ preventScroll: true });
        expect(document.activeElement?.id).toBe('account-password');
    });
});

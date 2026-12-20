import {Component, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {FormField, form, readonly as formReadonly, required, submit} from '@angular/forms/signals';
import {
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormFieldComponent,
    UiFormItemComponent,
    UiFormLabelDirective,
    UiFormMessageComponent,
} from '@ui/components/form';
import {UiPasswordInputComponent} from '@ui/components/password-input';

/**
 * Check that Signal Forms and the bridge reveal errors at the same time. Required validation
 * remains active even while an untouched field looks neutral.
 */
@Component({
    imports: [FormField, UiFormItemComponent, UiFormControlDirective, UiPasswordInputComponent],
    template: `<ui-form-item><ui-password-input uiFormControl [formField]="fields.password" /></ui-form-item>`,
})
class PasswordValidationHost {
    readonly data = signal({password: ''});
    readonly fields = form(this.data, (path) => required(path.password));
}

/**
 * Render a conditional field inside an independent parent field. Check error isolation, ARIA
 * associations, and Signal Forms state retention.
 */
@Component({
    imports: [FormField, UiFormControlDirective, UiFormDescriptionComponent,
        UiFormFieldComponent, UiFormItemComponent, UiFormLabelDirective,
        UiFormMessageComponent, UiPasswordInputComponent],
    template: `
        <ui-form-field error="Ошибка соседнего поля">
            <ui-form-item>
                <ui-form-field [error]="serverError()">
                    <ui-form-item>
                        <label uiFormLabel>Пароль</label>
                        @if (visible()) {
                            <ui-password-input id="conditional-password" uiFormControl
                                [formField]="fields.password" aria-describedby="external-password-hint" />
                        }
                        <ui-form-description id="password-hint">Подсказка пароля</ui-form-description>
                        <ui-form-message id="password-validation-error" />
                    </ui-form-item>
                </ui-form-field>
            </ui-form-item>
        </ui-form-field>
        <p id="external-password-hint">Внешнее пояснение</p>
    `,
})
class ConditionalPasswordValidationHost {
    readonly data = signal({password: ''});
    readonly visible = signal(true);
    readonly locked = signal(false);
    readonly serverError = signal<string | null>(null);
    readonly fields = form(this.data, (path) => {
        required(path.password, {message: 'Введите пароль'});
        formReadonly(path.password, () => this.locked());
    });
}

describe('Password Input error display through uiFormControl', () => {
    it('keeps a pristine required field neutral and shows its error after interaction', async () => {
        const fixture = TestBed.createComponent(PasswordValidationHost);
        await fixture.whenStable();
        const input = passwordInput(fixture.nativeElement);

        expect(fixture.componentInstance.fields.password().invalid()).toBe(true);
        expect(input.getAttribute('aria-invalid')).toBeNull();

        input.focus();
        input.blur();
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.password().touched()).toBe(true);
        expect(input.getAttribute('aria-invalid')).toBe('true');

        input.value = 'Новый пароль';
        input.dispatchEvent(new Event('input', {bubbles: true}));
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('shows required errors after submission and clears error styling on reset', async () => {
        const fixture = TestBed.createComponent(PasswordValidationHost);
        await fixture.whenStable();
        const input = passwordInput(fixture.nativeElement);

        await submit(fixture.componentInstance.fields, async () => undefined);
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('true');

        fixture.componentInstance.fields().reset({password: ''});
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.password().invalid()).toBe(true);
        expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('preserves explicit errors on standalone fields without a forms adapter', async () => {
        const fixture = TestBed.createComponent(UiPasswordInputComponent);
        fixture.componentRef.setInput('invalid', true);
        await fixture.whenStable();
        const input = passwordInput(fixture.nativeElement);
        expect(input.getAttribute('aria-invalid')).toBe('true');

        fixture.componentRef.setInput('invalid', false);
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('restores standalone invalid, ID, and description inputs when the bridge detaches', async () => {
        const fixture = TestBed.createComponent(UiPasswordInputComponent);
        fixture.componentRef.setInput('id', 'standalone-password');
        fixture.componentRef.setInput('aria-describedby', 'own-password-description');
        fixture.componentRef.setInput('invalid', true);
        await fixture.whenStable();
        const input = passwordInput(fixture.nativeElement);

        fixture.componentInstance.setUiFormControlState({
            id: 'adapted-password', labelledBy: null, describedBy: 'form-password-description',
            invalid: false, required: true, disabled: false,
        });
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(input.id).toBe('standalone-password');
        expect(input.getAttribute('aria-describedby')).toBe('own-password-description form-password-description');

        fixture.componentInstance.setUiFormControlState(null);
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBe('own-password-description');
        expect(input.required).toBe(false);

        fixture.componentRef.setInput('invalid', false);
        fixture.componentInstance.setUiFormControlState({
            id: 'adapted-password', labelledBy: null, describedBy: null,
            invalid: true, required: false, disabled: false,
        });
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.setUiFormControlState(null);
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('isolates the nested field and links the visible server error to the native input', async () => {
        const fixture = TestBed.createComponent(ConditionalPasswordValidationHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const input = passwordInput(host);

        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(input.getAttribute('aria-describedby')).toBe('external-password-hint password-hint');
        const label = host.querySelector<HTMLLabelElement>('label');
        expect(label?.htmlFor).toBe(input.id);

        fixture.componentInstance.serverError.set('Пароль отклонён сервером');
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBe('external-password-hint password-hint password-validation-error');
        expect(host.querySelector('#password-validation-error')?.textContent).toContain('Пароль отклонён сервером');

        fixture.componentInstance.serverError.set(null);
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(input.getAttribute('aria-describedby')).toBe('external-password-hint password-hint');
    });

    it('keeps readonly state, neutral styling, and the correct label after reset and recreation', async () => {
        const fixture = TestBed.createComponent(ConditionalPasswordValidationHost);
        await fixture.whenStable();
        await submit(fixture.componentInstance.fields, async () => undefined);
        await fixture.whenStable();
        expect(passwordInput(fixture.nativeElement).getAttribute('aria-invalid')).toBe('true');

        fixture.componentInstance.locked.set(true);
        fixture.componentInstance.fields().reset({password: 'Сохранённый пароль'});
        fixture.componentInstance.visible.set(false);
        await fixture.whenStable();
        fixture.componentInstance.visible.set(true);
        await fixture.whenStable();
        const input = passwordInput(fixture.nativeElement);
        expect(input.readOnly).toBe(true);
        expect(input.value).toBe('Сохранённый пароль');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        input.value = 'Позднее изменение';
        input.dispatchEvent(new Event('input', {bubbles: true}));
        await fixture.whenStable();
        expect(fixture.componentInstance.data().password).toBe('Сохранённый пароль');
        expect(input.value).toBe('Сохранённый пароль');

        fixture.componentInstance.locked.set(false);
        fixture.componentInstance.fields().reset({password: ''});
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBeNull();
        input.focus();
        input.blur();
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('true');
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelector<HTMLLabelElement>('label')?.htmlFor).toBe(input.id);
    });
});

/**
 * Find the native password field for ARIA checks and user input.
 *
 * @param host Root of the view under test.
 * @returns The composite control's native input.
 */
function passwordInput(host: HTMLElement): HTMLInputElement {
    const input = host.querySelector('input');
    if (!input) {
        throw new Error('Missing native password field.');
    }
    return input;
}

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form, required, submit } from '@angular/forms/signals';
import {
    UiFieldComponent,
    UiFieldContentComponent,
    UiFieldDescriptionComponent,
    UiFieldErrorComponent,
    UiFieldGroupComponent,
    UiFieldLabelDirective,
    UiFieldLegendDirective,
    UiFieldSeparatorComponent,
    UiFieldSetDirective,
    UiFieldTitleComponent,
} from '@ui/components/field';
import type { UiFieldErrorLike } from '@ui/components/field';
import { UiInputDirective } from '@ui/components/input';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiFormControlDirective, UiFormItemComponent } from '@ui/components/form';

/**
 * Exercise empty and dynamic projected content with a fallback list of messages. Update Angular
 * signals without replacing the template.
 */
@Component({
    imports: [UiFieldErrorComponent, UiFieldSeparatorComponent],
    template: `
        <ui-field-error id="field-test-error" [errors]="errors()">@if (custom()) {Собственная ошибка}</ui-field-error>
        <ui-field-separator id="field-test-separator">@if (label()) {Дополнительно}</ui-field-separator>
    `,
})
class ContentFieldHost {
    readonly errors = signal<readonly UiFieldErrorLike[]>([]);
    readonly custom = signal(false);
    readonly label = signal(false);
}

/**
 * Keep native fieldset, legend, and wrapping label semantics. Explicitly link the card's accessible
 * name to FieldTitle.
 */
@Component({
    imports: [
        UiFieldComponent, UiFieldContentComponent, UiFieldDescriptionComponent,
        UiFieldGroupComponent, UiFieldLabelDirective, UiFieldLegendDirective,
        UiFieldSetDirective, UiFieldTitleComponent, UiSwitchComponent,
    ],
    template: `
        <fieldset uiFieldSet [disabled]="locked()">
            <legend uiFieldLegend variant="label">Настройки</legend>
            <ui-field-group>
                <label uiFieldLabel id="field-test-card" for="field-test-switch">
                    <ui-field orientation="horizontal" data-invalid data-disabled="false">
                        <ui-field-content>
                            <ui-field-title id="field-test-title">Уведомления</ui-field-title>
                            <ui-field-description id="field-test-hint">Сообщать об изменениях.</ui-field-description>
                        </ui-field-content>
                        <ui-switch id="field-test-switch" aria-labelledby="field-test-title" aria-describedby="field-test-hint" />
                    </ui-field>
                </label>
            </ui-field-group>
        </fieldset>
    `,
})
class SemanticFieldHost {
    readonly locked = signal(false);
}

/**
 * Check FieldError compatibility with Signal Forms message types. Use actual form submission to
 * exercise touch state, validation, and focus.
 */
@Component({
    imports: [FormField, UiFieldComponent, UiFieldLabelDirective, UiInputDirective, UiFieldErrorComponent, UiFormControlDirective, UiFormItemComponent],
    template: `
        <form novalidate>
            <ui-form-item>
            <ui-field [invalid]="fields.name().invalid() && fields.name().touched()">
                <label uiFieldLabel for="field-signal-name">Имя</label>
                <input uiInput uiFormControl id="field-signal-name" [formField]="fields.name"
                    [describedBy]="fields.name().invalid() && fields.name().touched() ? 'field-signal-error' : null" />
                @if (fields.name().invalid() && fields.name().touched()) {
                    <ui-field-error id="field-signal-error" [errors]="fields.name().errors()" />
                }
            </ui-field>
            </ui-form-item>
        </form>
    `,
})
class SignalFieldHost {
    readonly data = signal({ name: '' });
    readonly fields = form(this.data, (path) => required(path.name, { message: 'Укажите имя.' }));
}

/**
 * Find an expected native element and report missing template markup.
 */
function element<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const result = root.querySelector<T>(selector);
    if (!result) {
        throw new Error(`No Field element matches ${selector}.`);
    }
    return result;
}

describe('Field messages, composition, and Signal Forms', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('removes empty and duplicate errors while preserving message order', async () => {
        const fixture = TestBed.createComponent(ContentFieldHost);
        fixture.componentInstance.errors.set([undefined, null, '', '  ', { message: null }, 'Первая', { message: ' Первая ' }, { message: 'Вторая' }]);
        await fixture.whenStable();
        const error = element<HTMLElement>(fixture.nativeElement, '#field-test-error');
        expect(error.getAttribute('role')).toBe('alert');
        expect(error.hasAttribute('aria-live')).toBe(false);
        expect(Array.from(error.querySelectorAll('li'), (item) => item.textContent?.trim())).toEqual(['Первая', 'Вторая']);
        fixture.componentInstance.errors.set([{ message: 'Единственная' }]);
        await fixture.whenStable();
        expect(error.querySelector('ul')).toBeNull();
        expect(element(error, '[data-slot=field-error-messages]').textContent?.trim()).toBe('Единственная');
    });

    it('keeps dynamic projection independent of the errors array', async () => {
        const fixture = TestBed.createComponent(ContentFieldHost);
        await fixture.whenStable();
        const error = element<HTMLElement>(fixture.nativeElement, '#field-test-error');
        const projected = element<HTMLElement>(error, '[data-slot=field-error-content]');
        expect(projected.matches(':empty')).toBe(true);
        fixture.componentInstance.custom.set(true);
        fixture.componentInstance.errors.set(['Резервная ошибка']);
        await fixture.whenStable();
        expect(projected.textContent).toContain('Собственная ошибка');
        expect(projected.matches(':empty')).toBe(false);
        fixture.componentInstance.custom.set(false);
        await fixture.whenStable();
        expect(projected.matches(':empty')).toBe(true);
        expect(element(error, '[data-slot=field-error-messages]').textContent).toContain('Резервная ошибка');
    });

    it('retains the separator label through repeated show and hide cycles', async () => {
        const fixture = TestBed.createComponent(ContentFieldHost);
        await fixture.whenStable();
        const separator = element<HTMLElement>(fixture.nativeElement, '#field-test-separator');
        const content = element<HTMLElement>(separator, '[data-slot=field-separator-content]');
        expect(separator.querySelectorAll('[role=separator]')).toHaveLength(1);
        for (let index = 0; index < 4; index++) {
            fixture.componentInstance.label.set(true);
            await fixture.whenStable();
            expect(content.textContent).toBe('Дополнительно');
            fixture.componentInstance.label.set(false);
            await fixture.whenStable();
            expect(content.matches(':empty')).toBe(true);
        }
    });

    it('avoids creating DOM observers for errors and separators', async () => {
        const observer = vi.spyOn(window, 'MutationObserver');
        const fixture = TestBed.createComponent(ContentFieldHost);
        await fixture.whenStable();
        fixture.componentInstance.custom.set(true);
        fixture.componentInstance.label.set(true);
        await fixture.whenStable();
        fixture.destroy();
        expect(observer).not.toHaveBeenCalled();
    });

    it('preserves native labels, disabled fieldsets, and standard data attributes', async () => {
        const fixture = TestBed.createComponent(SemanticFieldHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, '#field-test-switch');
        const field = element<HTMLElement>(root, 'ui-field');
        expect(field.getAttribute('data-invalid')).toBe('true');
        expect(field.hasAttribute('data-disabled')).toBe(false);
        expect(field.getAttribute('role')).toBe('group');
        expect(element(root, 'legend').getAttribute('data-variant')).toBe('label');
        expect(input.getAttribute('aria-labelledby')).toBe('field-test-title');
        element<HTMLLabelElement>(root, '#field-test-card').click();
        await fixture.whenStable();
        expect(input.checked).toBe(true);
        fixture.componentInstance.locked.set(true);
        await fixture.whenStable();
        element<HTMLLabelElement>(root, '#field-test-card').click();
        await fixture.whenStable();
        expect(input.matches(':disabled')).toBe(true);
        expect(input.checked).toBe(true);
    });

    it('shows Signal Forms errors after interaction and clears them after correction', async () => {
        const fixture = TestBed.createComponent(SignalFieldHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, 'input');
        expect(root.querySelector('ui-field-error')).toBeNull();
        expect(input.getAttribute('aria-invalid')).toBeNull();
        input.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(element(root, 'ui-field-error').textContent).toContain('Укажите имя.');
        expect(input.getAttribute('aria-describedby')).toBe('field-signal-error');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        input.value = 'Иван';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.data().name).toBe('Иван');
        expect(root.querySelector('ui-field-error')).toBeNull();
        expect(input.hasAttribute('aria-describedby')).toBe(false);
        expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('blocks invalid submission and supports successful submission and reset', async () => {
        const fixture = TestBed.createComponent(SignalFieldHost);
        await fixture.whenStable();
        const action = vi.fn(async (): Promise<void> => {});
        expect(await submit(fixture.componentInstance.fields, {
            action,
            onInvalid: () => fixture.componentInstance.fields.name().focusBoundControl(),
        })).toBe(false);
        await fixture.whenStable();
        expect(action).not.toHaveBeenCalled();
        expect(fixture.componentInstance.fields.name().touched()).toBe(true);
        expect(document.activeElement).toBe(element(fixture.nativeElement, 'input'));
        fixture.componentInstance.data.set({ name: 'Мария' });
        await fixture.whenStable();
        expect(await submit(fixture.componentInstance.fields, action)).toBe(true);
        expect(action).toHaveBeenCalledOnce();
        fixture.componentInstance.fields().reset({ name: '' });
        await fixture.whenStable();
        expect(element<HTMLInputElement>(fixture.nativeElement, 'input').value).toBe('');
        expect(fixture.componentInstance.fields.name().touched()).toBe(false);
        expect((fixture.nativeElement as HTMLElement).querySelector('ui-field-error')).toBeNull();
    });
});

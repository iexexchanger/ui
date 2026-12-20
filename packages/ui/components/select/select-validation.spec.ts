import {Component, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {form, FormField, readonly as formReadonly, required, submit} from '@angular/forms/signals';
import {
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormFieldComponent,
    UiFormItemComponent,
    UiFormLabelDirective,
    UiFormMessageComponent,
} from '@ui/components/form';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';

/**
 * Distinguish raw Signal Forms validation from visible UI errors. A standalone select keeps its
 * explicit invalid state without a forms adapter.
 */
@Component({
    imports: [FormField, UiFormItemComponent, UiFormControlDirective,
        UiSelectComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `
        <ui-form-item>
            <ui-select uiFormControl id="validated-select" [formField]="fields.bank">
                <ui-select-trigger><ui-select-value /></ui-select-trigger>
            </ui-select>
        </ui-form-item>
        <ui-select id="standalone-select" [invalid]="standaloneInvalid()">
            <ui-select-trigger id="standalone-trigger"><ui-select-value /></ui-select-trigger>
        </ui-select>
    `,
})
class SelectValidationHost {
    readonly model = signal({bank: ''});
    readonly standaloneInvalid = signal(true);
    readonly fields = form(this.model, path => required(path.bank));
}

/**
 * Check isolated state in a conditional Select with a CDK list. Recreating the view must leave the
 * original Signal Forms state intact.
 */
@Component({
    imports: [FormField, UiFormControlDirective, UiFormDescriptionComponent,
        UiFormFieldComponent, UiFormItemComponent, UiFormLabelDirective,
        UiFormMessageComponent, UiSelectComponent, UiSelectContentComponent,
        UiSelectItemComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `
        <ui-form-field error="Ошибка соседнего поля">
            <ui-form-item>
                <ui-form-field [error]="serverError()">
                    <ui-form-item>
                        <label uiFormLabel>Банк</label>
                        @if (visible()) {
                            <ui-select uiFormControl id="conditional-select" [formField]="fields.bank"
                                [items]="items">
                                <ui-select-trigger aria-describedby="external-bank-hint"><ui-select-value /></ui-select-trigger>
                                <ui-select-content [alignItemWithTrigger]="false">
                                    <ui-select-item value="7">Первый банк</ui-select-item>
                                    <ui-select-item value="8">Второй банк</ui-select-item>
                                </ui-select-content>
                            </ui-select>
                        }
                        <ui-form-description id="bank-hint">Подсказка банка</ui-form-description>
                        <ui-form-message id="bank-validation-error" />
                    </ui-form-item>
                </ui-form-field>
            </ui-form-item>
        </ui-form-field>
        <p id="external-bank-hint">Внешнее пояснение</p>
    `,
})
class ConditionalSelectValidationHost {
    readonly model = signal({bank: ''});
    readonly visible = signal(true);
    readonly locked = signal(false);
    readonly serverError = signal<string | null>(null);
    readonly items = [{value: '7', label: 'Первый банк'}, {value: '8', label: 'Второй банк'}];
    readonly fields = form(this.model, (path) => {
        required(path.bank, {message: 'Выберите банк'});
        formReadonly(path.bank, () => this.locked());
    });
}

describe('Select validation display', () => {
    it('exposes selection as a readonly combobox with its own field name', async () => {
        const fixture = TestBed.createComponent(ConditionalSelectValidationHost);
        fixture.componentInstance.locked.set(true);
        fixture.componentInstance.model.set({bank: '7'});
        await fixture.whenStable();
        const trigger = selectButton(fixture.nativeElement);

        expect(trigger.getAttribute('role')).toBe('combobox');
        expect(trigger.getAttribute('aria-required')).toBe('true');
        expect(trigger.getAttribute('aria-readonly')).toBe('true');
        expect(trigger.getAttribute('aria-haspopup')).toBe('listbox');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(trigger.textContent).toContain('Первый банк');
        trigger.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowDown', bubbles: true, cancelable: true,
        }));
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(fixture.componentInstance.model().bank).toBe('7');
    });

    it('keeps pristine fields neutral and shows errors after touch while preserving standalone invalid state', async () => {
        const fixture = TestBed.createComponent(SelectValidationHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const select = host.querySelector('ui-form-item ui-select');
        const trigger = host.querySelector<HTMLButtonElement>('#validated-select');
        if (!select || !trigger) throw new Error('Missing Select or its native button.');

        expect(fixture.componentInstance.fields.bank().invalid()).toBe(true);
        expect(select.getAttribute('aria-invalid')).not.toBe('true');
        expect(trigger.getAttribute('aria-invalid')).not.toBe('true');
        expect(host.querySelector('#standalone-trigger')?.getAttribute('aria-invalid')).toBe('true');

        trigger.dispatchEvent(new FocusEvent('focusout', {bubbles: true}));
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.bank().touched()).toBe(true);
        expect(select.getAttribute('aria-invalid')).toBe('true');
        expect(trigger.getAttribute('aria-invalid')).toBe('true');

        fixture.componentInstance.model.set({bank: '7'});
        await fixture.whenStable();
        expect(select.getAttribute('aria-invalid')).not.toBe('true');
        expect(trigger.getAttribute('aria-invalid')).not.toBe('true');
        fixture.destroy();
    });

    it('restores the public invalid state and trigger ID after the bridge detaches', async () => {
        const fixture = TestBed.createComponent(SelectValidationHost);
        await fixture.whenStable();
        const selectNode = fixture.debugElement.queryAll(By.directive(UiSelectComponent))[1];
        if (!selectNode) {
            throw new Error('Missing standalone Select.');
        }
        const select = selectNode.injector.get(UiSelectComponent);
        const trigger = selectButton(selectNode.nativeElement);
        expect(trigger.getAttribute('aria-invalid')).toBe('true');

        select.setUiFormControlState({
            id: 'adapted-select-trigger', labelledBy: null, describedBy: 'adapted-select-hint',
            invalid: false, required: false, disabled: false,
        });
        await fixture.whenStable();
        expect(selectNode.nativeElement.getAttribute('aria-invalid')).toBeNull();
        expect(trigger.getAttribute('aria-invalid')).toBeNull();
        expect(trigger.id).toBe('adapted-select-trigger');
        expect(trigger.getAttribute('aria-describedby')).toBe('adapted-select-hint');

        select.setUiFormControlState(null);
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBe('true');
        expect(trigger.id).toBe('standalone-trigger');
        expect(trigger.getAttribute('aria-describedby')).toBeNull();

        fixture.componentInstance.standaloneInvalid.set(false);
        select.setUiFormControlState({
            id: 'adapted-select-trigger', labelledBy: null, describedBy: null,
            invalid: true, required: false, disabled: false,
        });
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBe('true');
        select.setUiFormControlState(null);
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBeNull();
    });

    it('isolates nested errors and links the message to the native selection button', async () => {
        const fixture = TestBed.createComponent(ConditionalSelectValidationHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const trigger = selectButton(host);

        expect(trigger.getAttribute('aria-invalid')).toBeNull();
        expect(trigger.getAttribute('aria-describedby')).toBe('external-bank-hint bank-hint');
        expect(host.querySelector<HTMLLabelElement>('label')?.htmlFor).toBe(trigger.id);

        fixture.componentInstance.serverError.set('Банк отклонён сервером');
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBe('true');
        expect(trigger.getAttribute('aria-describedby')).toBe('external-bank-hint bank-hint bank-validation-error');
        expect(host.querySelector('#bank-validation-error')?.textContent).toContain('Банк отклонён сервером');

        fixture.componentInstance.serverError.set(null);
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBeNull();
        expect(trigger.getAttribute('aria-describedby')).toBe('external-bank-hint bank-hint');
    });

    it('preserves reset, readonly, and ARIA behavior after recreating the field and reopening the list', async () => {
        const fixture = TestBed.createComponent(ConditionalSelectValidationHost);
        await fixture.whenStable();
        await submit(fixture.componentInstance.fields, async () => undefined);
        await fixture.whenStable();
        expect(selectButton(fixture.nativeElement).getAttribute('aria-invalid')).toBe('true');

        fixture.componentInstance.locked.set(true);
        fixture.componentInstance.fields().reset({bank: '7'});
        fixture.componentInstance.visible.set(false);
        await fixture.whenStable();
        fixture.componentInstance.visible.set(true);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const trigger = selectButton(host);
        const select = fixture.debugElement.query(By.directive(UiSelectComponent)).injector.get(UiSelectComponent);
        expect(trigger.getAttribute('aria-readonly')).toBe('true');
        expect(trigger.textContent).toContain('Первый банк');
        expect(trigger.getAttribute('aria-invalid')).toBeNull();
        trigger.click();
        select.selectValue('8');
        await fixture.whenStable();
        expect(select.isOpen()).toBe(false);
        expect(fixture.componentInstance.model().bank).toBe('7');

        fixture.componentInstance.locked.set(false);
        await fixture.whenStable();
        for (let opening = 0; opening < 2; opening += 1) {
            trigger.click();
            await fixture.whenStable();
            expect(select.isOpen()).toBe(true);
            const list = document.querySelector('[role="listbox"]');
            expect(list?.getAttribute('aria-labelledby')).toBe(trigger.id);
            expect(trigger.getAttribute('aria-invalid')).toBeNull();
            select.closeMenu({focusTrigger: true});
            await fixture.whenStable();
        }

        fixture.componentInstance.fields().reset({bank: ''});
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBeNull();
        trigger.focus();
        trigger.blur();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBe('true');
        expect(host.querySelector<HTMLLabelElement>('label')?.htmlFor).toBe(trigger.id);
    });
});

/**
 * Find the actual Select button to check public behavior.
 *
 * @param host Field or view root.
 * @returns Focusable selection button.
 */
function selectButton(host: HTMLElement): HTMLButtonElement {
    const button = host.querySelector<HTMLButtonElement>('ui-select-trigger button');
    if (!button) {
        throw new Error('Missing selection button in the template.');
    }
    return button;
}

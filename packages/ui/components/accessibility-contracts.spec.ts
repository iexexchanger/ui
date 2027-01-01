import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Overlay } from '@angular/cdk/overlay';
import { UiDialogRef } from '@ui/components/dialog';
import { UiAlertDialogComponent, UiAlertDialogTriggerComponent } from '@ui/components/alert-dialog';
import { UiTooltipComponent, UiTooltipContentComponent, UiTooltipTriggerDirective } from '@ui/components/tooltip';
import { UiSelectComponent, UiSelectTriggerComponent } from '@ui/components/select';
import { UiTabsComponent, UiTabsTriggerComponent, UiTabsListComponent } from '@ui/components/tabs';
import { UiFormItemComponent, UiFormControlDirective, UiFormDescriptionComponent, UiFormLabelDirective } from '@ui/components/form';
import { UiTextInputComponent } from '@ui/components/input';
import { UiSegmentedControlComponent } from '@ui/components/segmented-control';
import { UiComboboxComponent } from '@ui/components/combobox';
import { registerUiLayer, uiLayerOwnsEvent } from '@ui/core/overlay';

/** Return a typed DOM element or fail the test immediately if it is missing. */
function element<T extends HTMLElement>(root: ParentNode, selector: string): T {
    const found = root.querySelector<T>(selector);
    if (!found) throw new Error(`No element matches ${selector}.`);
    return found;
}

@Component({
    imports: [UiTooltipComponent, UiTooltipTriggerDirective, UiTooltipContentComponent],
    template: '<ui-tooltip><button uiTooltipTrigger aria-describedby="existing-help">Действие</button><ui-tooltip-content>Подсказка</ui-tooltip-content></ui-tooltip>',
})
class TooltipHost {}

@Component({
    imports: [UiTabsComponent, UiTabsTriggerComponent, UiTabsListComponent],
    template: '<ui-tabs><ui-tabs-list>@if (showFirst()) { <a uiTabsTrigger value="first">Первая</a> }<a uiTabsTrigger value="second" [disabled]="disableSecond()">Вторая</a><a uiTabsTrigger value="third">Третья</a></ui-tabs-list></ui-tabs>',
})
class TabsHost {
    readonly showFirst = signal(true);
    readonly disableSecond = signal(false);
}

@Component({
    imports: [UiFormItemComponent, UiFormControlDirective, UiFormDescriptionComponent, UiFormLabelDirective, UiTextInputComponent],
    template: '<ui-form-item><label uiFormLabel>Имя</label><ui-text-input uiFormControl [required]="true" /><ui-form-description>Введите имя</ui-form-description></ui-form-item>',
})
class FormHost {}

@Component({
    imports: [UiFormItemComponent, UiFormControlDirective, UiFormLabelDirective, UiSelectComponent, UiSelectTriggerComponent],
    template: '<ui-form-item><label uiFormLabel>Счёт</label><ui-select uiFormControl [required]="true">@if (showTrigger()) { <ui-select-trigger>Выбор</ui-select-trigger> }</ui-select></ui-form-item>',
})
class DeferredSelectHost {
    readonly showTrigger = signal(false);
}

@Component({
    imports: [ReactiveFormsModule, UiFormItemComponent, UiFormControlDirective, UiSelectComponent, UiSelectTriggerComponent],
    template: `
        <ui-form-item>
            <ui-select uiFormControl [formControl]="control()">
                <ui-select-trigger>Счёт</ui-select-trigger>
            </ui-select>
        </ui-form-item>
    `,
})
class ReactiveSelectHost {
    readonly control = signal(new FormControl('', { nonNullable: true, validators: Validators.required }));
}

@Component({
    imports: [ReactiveFormsModule, UiFormItemComponent, UiFormControlDirective, UiSelectComponent, UiSelectTriggerComponent],
    template: `
        <form [formGroup]="form()">
            <ui-form-item>
                <ui-select uiFormControl formControlName="account">
                    <ui-select-trigger>Счёт</ui-select-trigger>
                </ui-select>
            </ui-form-item>
        </form>
    `,
})
class ReplaceableFormHost {
    readonly account = new FormControl('', { nonNullable: true, validators: Validators.required });
    readonly form = signal(new FormGroup({ account: this.account }));
}

@Component({
    imports: [UiTooltipComponent, UiTooltipTriggerDirective, UiTooltipContentComponent],
    template: '<ui-tooltip><button uiTooltipTrigger aria-describedby="existing-help">Нативная кнопка</button><ui-tooltip-content>Описание кнопки</ui-tooltip-content></ui-tooltip>',
})
class NativeTooltipHost {}

@Component({
    imports: [UiAlertDialogComponent, UiAlertDialogTriggerComponent],
    template: `
        <ui-alert-dialog>
            <ui-alert-dialog-trigger>
                @if (showButton()) { <button type="button">Подтвердить</button> }
                @else { Подтвердить }
            </ui-alert-dialog-trigger>
        </ui-alert-dialog>
    `,
})
class AlertTriggerHost {
    readonly showButton = signal(true);
}

describe('Public component accessibility and lifecycle', () => {
    it('assigns required state and form hints to the inner field of a bridged control', async () => {
        const fixture = TestBed.createComponent(FormHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const wrapper = element(root, 'ui-text-input');
        const input = element(root, 'input');

        expect(input.getAttribute('aria-required')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBeTruthy();
        expect(wrapper.hasAttribute('data-required')).toBe(true);
        expect(wrapper.hasAttribute('aria-required')).toBe(false);
        expect(wrapper.hasAttribute('aria-describedby')).toBe(false);
    });

    it('keeps a single AlertDialog button and restores focus to it', async () => {
        const fixture = TestBed.createComponent(AlertTriggerHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = element<HTMLButtonElement>(root, 'button');
        const dialog = fixture.debugElement.query(By.directive(UiAlertDialogComponent)).injector.get(UiAlertDialogComponent);
        expect(root.querySelector('[role="button"]')).toBeNull();
        expect(root.querySelector('span[tabindex]')).toBeNull();
        expect(dialog.getTrigger()).toBe(button);

        button.click();
        await fixture.whenStable();
        expect(dialog.isOpen()).toBe(true);
        dialog.closeDialog();
        dialog.restoreTriggerFocus();
        await fixture.whenStable();
        expect(document.activeElement).toBe(button);

        fixture.componentInstance.showButton.set(false);
        await fixture.whenStable();
        expect(root.querySelector('button')).toBeNull();
        expect(dialog.getTrigger()).toBe(element(root, '[role="button"][tabindex="0"]'));

        fixture.destroy();
        expect(dialog.getTrigger()).toBeNull();
    });

    it('shows errors when the replacement FormGroup is submitted', async () => {
        const fixture = TestBed.createComponent(ReplaceableFormHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const trigger = element<HTMLButtonElement>(root, 'button');

        // The control stays the same so only the new form can trigger this update.
        fixture.componentInstance.form.set(new FormGroup({ account: fixture.componentInstance.account }));
        await fixture.whenStable();
        element<HTMLFormElement>(root, 'form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBe('true');

        element<HTMLFormElement>(root, 'form').dispatchEvent(new Event('reset', { bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBeNull();
    });

    it('updates composite field metadata on Reactive Forms events', async () => {
        const fixture = TestBed.createComponent(ReactiveSelectHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const trigger = element<HTMLButtonElement>(root, 'button');

        fixture.componentInstance.control().markAsTouched();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBe('true');

        fixture.componentInstance.control().setValue('usd');
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBeNull();

        fixture.componentInstance.control().reset();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-invalid')).toBeNull();
    });

    it('unsubscribes when the FormControl changes or the field is destroyed', async () => {
        const original = new FormControl('', { nonNullable: true });
        const originalSubscribe = vi.spyOn(original.events, 'subscribe');
        const replacement = new FormControl('usd', { nonNullable: true });
        const replacementSubscribe = vi.spyOn(replacement.events, 'subscribe');
        const fixture = TestBed.createComponent(ReactiveSelectHost);
        fixture.componentInstance.control.set(original);
        await fixture.whenStable();

        fixture.componentInstance.control.set(replacement);
        await fixture.whenStable();
        expect(originalSubscribe).toHaveBeenCalled();
        for (const result of originalSubscribe.mock.results) {
            expect(result.value).toHaveProperty('closed', true);
        }

        fixture.destroy();
        expect(replacementSubscribe).toHaveBeenCalled();
        for (const result of replacementSubscribe.mock.results) {
            expect(result.value).toHaveProperty('closed', true);
        }
        originalSubscribe.mockRestore();
        replacementSubscribe.mockRestore();
    });

    it('preserves the first close result when the overlay is removed externally', () => {
        const overlay = TestBed.inject(Overlay).create();
        const ref = new UiDialogRef<string>(overlay, 'interrupted-close', undefined, false);
        const requested = vi.fn();
        const closed = vi.fn();
        ref.closeRequested$.subscribe(requested);
        ref.afterClosed().subscribe(closed);

        ref.close('saved');
        ref.close('cancelled');
        overlay.dispose();
        expect(requested).toHaveBeenCalledExactlyOnceWith('saved');
        expect(closed).toHaveBeenCalledExactlyOnceWith('saved');

        const lateSubscriber = vi.fn();
        ref.afterClosed().subscribe(lateSubscriber);
        expect(lateSubscriber).toHaveBeenCalledExactlyOnceWith('saved');
    });

    it('completes Dialog streams even if overlay disposal throws', () => {
        const overlay = TestBed.inject(Overlay).create();
        const ref = new UiDialogRef(overlay, 'failing-cleanup', undefined, false);
        const subscription = ref.afterClosed().subscribe();
        const dispose = vi.spyOn(overlay, 'dispose').mockImplementationOnce(() => {
            throw new Error('Ошибка уничтожения содержимого');
        });

        try {
            expect(() => ref.dispose()).toThrow('Ошибка уничтожения содержимого');
            expect(ref.isClosed()).toBe(true);
            expect(subscription.closed).toBe(true);
        } finally {
            dispose.mockRestore();
            overlay.dispose();
        }
    });
    it('links a conditional Select trigger to its label through the reactive bridge', async () => {
        const fixture = TestBed.createComponent(DeferredSelectHost);
        await fixture.whenStable();
        fixture.componentInstance.showTrigger.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const trigger = element<HTMLButtonElement>(root, 'button');
        expect(element<HTMLLabelElement>(root, 'label').htmlFor).toBe(trigger.id);
        expect(trigger.id).not.toBe('');
        expect(trigger.getAttribute('aria-required')).toBe('true');
    });

    it('preserves the button description when the native Tooltip directive attaches', async () => {
        const fixture = TestBed.createComponent(NativeTooltipHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = element<HTMLButtonElement>(root, 'button');
        button.focus();
        await fixture.whenStable();
        expect(button.getAttribute('aria-describedby')).toContain('existing-help');
        expect(button.getAttribute('aria-describedby')).toBe('existing-help');
        expect(root.querySelectorAll('button')).toHaveLength(1);
    });

    it('attaches a tooltip to an existing button without adding a tab stop', async () => {
        const fixture = TestBed.createComponent(TooltipHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = element<HTMLButtonElement>(root, 'button');
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        button.focus();
        await fixture.whenStable();
        const description = button.getAttribute('aria-describedby');
        expect(description).toContain('existing-help');
        expect(description).toBe('existing-help');
        expect(element(document, '[data-ui-tooltip-overlay]').getAttribute('aria-hidden')).toBe('true');
        expect(root.querySelector('[role="button"]')).toBeNull();
        expect(root.querySelector('span[tabindex]')).toBeNull();
    });

    it('keeps a single tab stop as tabs are removed or disabled', async () => {
        const fixture = TestBed.createComponent(TabsHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelectorAll('[role="tab"][tabindex="0"]')).toHaveLength(1);
        expect(element(root, '[role="tab"][tabindex="0"]').textContent).toContain('Первая');
        fixture.componentInstance.showFirst.set(false);
        fixture.componentInstance.disableSecond.set(true);
        await fixture.whenStable();
        expect(root.querySelectorAll('[role="tab"][tabindex="0"]')).toHaveLength(1);
        expect(element(root, '[role="tab"][tabindex="0"]').textContent).toContain('Третья');
    });

    it('associates the form label and description with the inner input', async () => {
        const fixture = TestBed.createComponent(FormHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, 'input');
        expect(element<HTMLLabelElement>(root, 'label').htmlFor).toBe(input.id);
        expect(input.id).not.toBe('');
        expect(root.querySelector('ui-text-input')?.getAttribute('id')).toBeNull();
        expect(input.getAttribute('aria-required')).toBe('true');
        const describedBy = input.getAttribute('aria-describedby');
        expect(describedBy).toBeTruthy();
        expect(describedBy?.split(' ').some((id) => root.querySelector(`[id="${id}"]`)?.textContent?.includes('Введите имя'))).toBe(true);
    });

    it('skips disabled segments and leaves one tab stop', async () => {
        const fixture = TestBed.createComponent(UiSegmentedControlComponent);
        fixture.componentRef.setInput('options', [{ value: 'a', label: 'А', tooltip: 'Подсказка' }, { value: 'b', label: 'Б', disabled: true }, { value: 'c', label: 'В' }]);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = element<HTMLButtonElement>(root, 'button');
        first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('c');
        expect(root.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
        expect(root.querySelector('button [role="button"]')).toBeNull();
    });

    it('filters N options once per query and keeps disabled options visible', async () => {
        const fixture = TestBed.createComponent(UiComboboxComponent);
        await fixture.whenStable();
        const label = vi.fn(() => 'Вариант');
        for (let index = 0; index < 100; index++) fixture.componentInstance.registerItem({
            id: String(index), element: document.createElement('div'), value: () => String(index), label,
            keywords: () => [], disabled: () => index === 0, getGroupId: () => 'group', scrollIntoView: () => undefined, focus: () => undefined,
        });
        fixture.componentInstance.setSearchValue('Вариант');
        for (let index = 0; index < 100; index++) expect(fixture.componentInstance.isItemVisible(String(index))).toBe(true);
        expect(label).toHaveBeenCalledTimes(100);
        expect(fixture.componentInstance.getVisibleItems()).toHaveLength(100);
        expect(fixture.componentInstance.hasVisibleItemsInGroup('group')).toBe(true);
        expect(label).toHaveBeenCalledTimes(100);
    });

    it.each([
        { focusInside: true, restoreFocus: true },
        { focusInside: true, restoreFocus: false },
        { focusInside: false, restoreFocus: true },
        { focusInside: false, restoreFocus: false },
    ])('closes the dialog on external CDK disposal with focusInside=$focusInside and restoreFocus=$restoreFocus', ({ focusInside, restoreFocus }) => {
        const trigger = document.createElement('button');
        const other = document.createElement('button');
        document.body.append(trigger);
        trigger.focus();
        const overlay = TestBed.inject(Overlay).create();
        const ref = new UiDialogRef(overlay, 'lifecycle-test', undefined, restoreFocus);
        const closed = vi.fn();
        const completion = ref.afterClosed().subscribe(closed);
        // UiDialogRef preserves focus outside the dialog. Only removing focused content resets
        // focus to the body and permits a return to the trigger when restoreFocus is enabled.
        if (focusInside) {
            overlay.overlayElement.append(other);
        } else {
            document.body.append(other);
        }
        other.focus();
        overlay.dispose();
        ref.dispose();
        expect(ref.isClosed()).toBe(true);
        expect(closed).toHaveBeenCalledTimes(1);
        expect(completion.closed).toBe(true);
        completion.unsubscribe();
        let expectedFocus: Element = other;
        if (focusInside) {
            expectedFocus = restoreFocus ? trigger : document.body;
        }
        expect(document.activeElement).toBe(expectedFocus);
        trigger.remove(); other.remove();
    });

    it('restarts capture after all layers close and preserves event ownership', () => {
        const parent = document.createElement('div');
        const child = document.createElement('div');
        const cleanup = registerUiLayer(parent);
        cleanup(); cleanup();
        const releaseParent = registerUiLayer(parent);
        const releaseChild = registerUiLayer(child);
        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
        document.dispatchEvent(event);
        releaseChild();
        expect(uiLayerOwnsEvent(event, parent)).toBe(false);
        expect(uiLayerOwnsEvent(event, child)).toBe(true);
        releaseParent();
    });
});

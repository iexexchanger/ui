import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiSelectComponent, UiSelectTriggerComponent, UiSelectValueComponent } from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';

/**
 * Compare standalone and CVA reset with a required native proxy. Check the same behavior through an
 * external form ID without nesting the control in the form.
 */
@Component({
    imports: [UiSelectComponent, UiSelectTriggerComponent, UiSelectValueComponent, ReactiveFormsModule],
    template: `
        <form id="native-select-reset" (reset)="cancelReset() ? $event.preventDefault() : null">
            <ui-select name="reactive" required [formControl]="control" [items]="items">
                <ui-select-trigger><ui-select-value /></ui-select-trigger>
            </ui-select>
        </form>
        <ui-select name="standalone" required [form]="formId()" defaultValue="a"
            [(value)]="value" [items]="items" [readonly]="readonly()" [disabled]="disabled()">
            <ui-select-trigger><ui-select-value /></ui-select-trigger>
        </ui-select>
        <form id="other-select-reset"></form>
        <form id="group-select-reset" [formGroup]="group">
            <ui-select name="group" required formControlName="choice" defaultValue="a" [items]="items">
                <ui-select-trigger><ui-select-value /></ui-select-trigger>
            </ui-select>
        </form>
    `,
})
class SelectNativeResetHost {
    readonly control = new FormControl<UiSelectValue>('a');
    readonly group = new FormGroup({ choice: new FormControl<UiSelectValue>('b') });
    readonly value = signal<UiSelectValue>('b');
    readonly formId = signal('native-select-reset');
    readonly cancelReset = signal(false);
    readonly readonly = signal(false);
    readonly disabled = signal(false);
    readonly items = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
}

/**
 * Move a standalone Select between native forms. Omit the form ID so the browser assigns a new
 * owner based on its position.
 */
@Component({
    imports: [UiSelectComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `
        <form id="select-original-owner">
            <ui-select name="standalone" defaultValue="a" [(value)]="value" [items]="items" [form]="formId()">
                <ui-select-trigger><ui-select-value /></ui-select-trigger>
            </ui-select>
        </form>
        <form id="select-next-owner"></form>
    `,
})
class SelectNativeOwnershipHost {
    readonly value = signal<UiSelectValue>('a');
    readonly formId = signal<string | null>(null);
    readonly items = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
}

/**
 * Require an actual form so missing markup cannot silently bypass assertions.
 */
function selectForm(root: HTMLElement, selector: string): HTMLFormElement {
    const element = root.querySelector<HTMLFormElement>(selector);
    if (!element) throw new Error(`No form matches ${selector}.`);
    return element;
}


/**
 * Let an explicit Signal Forms reset retain control of the model after the native event. A signal
 * binding may skip the component's writeValue call that CVA would make.
 */
@Component({
    imports: [FormField, UiSelectComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `<form (reset)="fields().reset({ choice: 'b' })">
        <ui-select name="choice" defaultValue="a" [formField]="fields.choice" [items]="items">
            <ui-select-trigger><ui-select-value /></ui-select-trigger>
        </ui-select>
    </form>`,
})
class SignalSelectResetHost {
    readonly data = signal<{ choice: UiSelectValue }>({ choice: 'a' });
    readonly fields = form(this.data);
    readonly items = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
}

describe('Select native reset and CVA ownership', () => {
    it('detaches from the surrounding native form when form is explicitly empty', async () => {
        const fixture = TestBed.createComponent(SelectNativeOwnershipHost);
        fixture.componentInstance.formId.set('');
        await fixture.whenStable();
        fixture.componentInstance.value.set('b');
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const original = selectForm(root, '#select-original-owner');
        const hidden = root.querySelector<HTMLInputElement>('input[type="hidden"]');
        if (!hidden) {
            throw new Error('Missing native Select value.');
        }
        expect(hidden.form).toBeNull();
        expect(new FormData(original).has('standalone')).toBe(false);

        original.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('b');
        expect(hidden.value).toBe('b');
    });

    it('resets standalone selection only on events from the current form after a DOM move', async () => {
        const fixture = TestBed.createComponent(SelectNativeOwnershipHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const original = selectForm(root, '#select-original-owner');
        const next = selectForm(root, '#select-next-owner');
        const select = root.querySelector<HTMLElement>('ui-select');
        if (!select) throw new Error('Missing movable Select.');
        fixture.componentInstance.value.set('b');
        await fixture.whenStable();
        next.appendChild(select);
        expect(select.querySelector<HTMLInputElement>('input[type="hidden"]')?.form).toBe(next);

        original.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
        next.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('a');
        expect(new FormData(next).get('standalone')).toBe('a');
        expect(select.querySelector('ui-select-trigger')?.textContent?.trim()).toBe('A');
        next.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('a');
        expect(new FormData(next).get('standalone')).toBe('a');
    });

    it('preserves a standalone FormControl, resets the model to its default, and syncs validity and FormData', async () => {
        const fixture = TestBed.createComponent(SelectNativeResetHost);
        await fixture.whenStable();
        const form = selectForm(fixture.nativeElement, '#native-select-reset');
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('a');
        expect(fixture.componentInstance.value()).toBe('a');
        expect(new FormData(form).get('reactive')).toBe('a');
        expect(new FormData(form).get('standalone')).toBe('a');
        expect(form.checkValidity()).toBe(true);
        form.reset();
        await fixture.whenStable();
        expect(form.checkValidity()).toBe(true);
    });

    it('respects Angular FormGroup reset and native event cancellation', async () => {
        const fixture = TestBed.createComponent(SelectNativeResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const nativeForm = selectForm(root, '#native-select-reset');
        fixture.componentInstance.cancelReset.set(true);
        await fixture.whenStable();
        nativeForm.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
        expect(nativeForm.checkValidity()).toBe(true);
        const groupForm = selectForm(root, '#group-select-reset');
        groupForm.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.group.controls.choice.value).toBeNull();
        expect(new FormData(groupForm).has('group')).toBe(false);
        expect(groupForm.checkValidity()).toBe(false);
    });

    it('rebinds reset when the external form changes and removes the old registration', async () => {
        const fixture = TestBed.createComponent(SelectNativeResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = selectForm(root, '#native-select-reset');
        const second = selectForm(root, '#other-select-reset');
        const removed = vi.spyOn(first, 'removeEventListener');
        fixture.componentInstance.formId.set('other-select-reset');
        await fixture.whenStable();
        expect(removed).toHaveBeenCalledWith('reset', expect.any(Function));
        first.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
        expect(new FormData(first).has('standalone')).toBe(false);
        second.reset();
        // The empty external form has no Angular event binding. Let its native reset microtask
        // finish before waiting for the render it schedules.
        await Promise.resolve();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('a');
        expect(new FormData(second).get('standalone')).toBe('a');
        expect(second.checkValidity()).toBe(true);
    });

    it('preserves disabled and readonly states on native reset of an external form', async () => {
        const fixture = TestBed.createComponent(SelectNativeResetHost);
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        const form = selectForm(fixture.nativeElement, '#native-select-reset');
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('a');
        expect(form.checkValidity()).toBe(true);
        fixture.componentInstance.disabled.set(true);
        fixture.componentInstance.value.set('b');
        await fixture.whenStable();
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('a');
        expect(new FormData(form).has('standalone')).toBe(false);
    });
    it('waits for late reset cancellation after a browser microtask checkpoint', async () => {
        const fixture = TestBed.createComponent(SelectNativeResetHost);
        await fixture.whenStable();
        const form = selectForm(fixture.nativeElement, '#native-select-reset');
        const event = new Event('reset', { bubbles: true, cancelable: true });
        form.dispatchEvent(event);
        // A trusted browser event may run a checkpoint between the form and ancestor listeners.
        await Promise.resolve();
        event.preventDefault();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
        expect(new FormData(form).get('standalone')).toBe('b');
    });

    it('releases PendingTasks when destroyed immediately after reset', async () => {
        const fixture = TestBed.createComponent(SelectNativeResetHost);
        await fixture.whenStable();
        const application = TestBed.inject(ApplicationRef);
        selectForm(fixture.nativeElement, '#native-select-reset').reset();
        fixture.destroy();
        await application.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
    });

    it('ignores reset from the old owner when the external form changes in the same turn', async () => {
        const fixture = TestBed.createComponent(SelectNativeResetHost);
        await fixture.whenStable();
        selectForm(fixture.nativeElement, '#native-select-reset').reset();
        fixture.componentInstance.formId.set('other-select-reset');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
        const nextForm = selectForm(fixture.nativeElement, '#other-select-reset');
        expect(new FormData(nextForm).get('standalone')).toBe('b');
    });

    it('keeps an explicit Signal Forms reset from being overwritten by standalone defaultValue', async () => {
        const fixture = TestBed.createComponent(SignalSelectResetHost);
        await fixture.whenStable();
        const form = selectForm(fixture.nativeElement, 'form');
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().choice).toBe('b');
        const hidden = form.querySelector<HTMLInputElement>('input[type="hidden"]');
        expect(hidden?.value).toBe('b');
    });

});

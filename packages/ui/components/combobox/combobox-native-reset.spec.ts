import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiComboboxComponent, UiComboboxInputComponent, UiComboboxContentComponent, UiComboboxListComponent, UiComboboxItemComponent } from '@ui/components/combobox';
import type { UiComboboxValue } from '@ui/components/combobox';

/**
 * Test native reset for a standalone model and two CVA owners. Keep real inputs, required proxies,
 * and hidden fields in the same form.
 */
@Component({
    imports: [UiComboboxComponent, UiComboboxInputComponent, ReactiveFormsModule],
    template: `
        <form id="native-combo-reset" (reset)="cancelReset() ? $event.preventDefault() : null">
            @if (show()) {
                <ui-combobox name="reactive" required [formControl]="control" [items]="items" clearable>
                    <ui-combobox-input aria-label="Reactive" />
                </ui-combobox>
                <ui-combobox name="standalone" required [(value)]="value" [items]="items" clearable
                    [readonly]="readonly()" [disabled]="disabled()">
                    <ui-combobox-input aria-label="Standalone" />
                </ui-combobox>
            }
        </form>
        <form id="group-combo-reset" [formGroup]="group">
            <ui-combobox name="group" required formControlName="choice" defaultValue="b" [items]="items">
                <ui-combobox-input aria-label="Group" />
            </ui-combobox>
        </form>
    `,
})
class ComboboxNativeResetHost {
    readonly control = new FormControl<UiComboboxValue>('a');
    readonly group = new FormGroup({ choice: new FormControl<UiComboboxValue>('b') });
    readonly value = signal<UiComboboxValue>('a');
    readonly cancelReset = signal(false);
    readonly readonly = signal(false);
    readonly disabled = signal(false);
    readonly show = signal(true);
    readonly items = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
}

/**
 * Move a live standalone Combobox while retaining its initial selection for native reset. Check the
 * model, visible label, and FormData together.
 */
@Component({
    imports: [UiComboboxComponent, UiComboboxInputComponent],
    template: `
        <form id="combo-original-owner">
            <ui-combobox name="standalone" [(value)]="value" [items]="items">
                <ui-combobox-input aria-label="Переносимый выбор" />
            </ui-combobox>
        </form>
        <form id="combo-next-owner"></form>
    `,
})
class ComboboxNativeOwnershipHost {
    readonly value = signal<UiComboboxValue>('a');
    readonly items = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
}

/**
 * Mount an external CVA input alongside portal search. A native reset must not associate the portal
 * with an unrelated form.
 */
@Component({
    imports: [UiComboboxComponent, UiComboboxInputComponent, UiComboboxContentComponent,
        UiComboboxListComponent, UiComboboxItemComponent, ReactiveFormsModule],
    template: `
        <form>
            <ui-combobox required name="choice" [formControl]="control" [items]="items" defaultOpen>
                <ui-combobox-input aria-label="External" />
                <ui-combobox-content>
                    <ui-combobox-input aria-label="Popup" [showTrigger]="false" />
                    <ui-combobox-list><ui-combobox-item value="a">A</ui-combobox-item></ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        </form>
    `,
})
class ComboboxPortalResetHost {
    readonly control = new FormControl<UiComboboxValue>('a');
    readonly items = [{ value: 'a', label: 'A' }];
}

/**
 * Require a typed DOM element for native form assertions.
 */
function comboElement<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`No element matches ${selector}.`);
    return element;
}


/**
 * An explicit Signal Forms reset must survive deferred native reset processing. The signal adapter
 * binds value directly and need not call CVA writeValue.
 */
@Component({
    imports: [FormField, UiComboboxComponent, UiComboboxInputComponent],
    template: `<form (reset)="fields().reset({ choice: 'b' })">
        <ui-combobox name="choice" [formField]="fields.choice" [items]="items">
            <ui-combobox-input aria-label="Signal reset" />
        </ui-combobox>
    </form>`,
})
class SignalComboboxResetHost {
    readonly data = signal<{ choice: UiComboboxValue }>({ choice: 'a' });
    readonly fields = form(this.data);
    readonly items = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
}

describe('Combobox native reset consistency', () => {
    it('resets the standalone model through its new form after a DOM move', async () => {
        const fixture = TestBed.createComponent(ComboboxNativeOwnershipHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const original = comboElement<HTMLFormElement>(root, '#combo-original-owner');
        const next = comboElement<HTMLFormElement>(root, '#combo-next-owner');
        const combobox = comboElement<HTMLElement>(root, 'ui-combobox');
        fixture.componentInstance.value.set('b');
        await fixture.whenStable();
        next.appendChild(combobox);
        expect(comboElement<HTMLInputElement>(combobox, 'input[type="hidden"]').form).toBe(next);

        original.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
        next.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('a');
        expect(new FormData(next).get('standalone')).toBe('a');
        expect(comboElement<HTMLInputElement>(combobox, 'input[aria-label="Переносимый выбор"]').value).toBe('A');
        next.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('a');
        expect(new FormData(next).get('standalone')).toBe('a');
    });

    it('preserves CVA and initial signal state together with the label, required state, and hidden values', async () => {
        const fixture = TestBed.createComponent(ComboboxNativeResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = comboElement<HTMLFormElement>(root, '#native-combo-reset');
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('a');
        expect(fixture.componentInstance.value()).toBe('a');
        expect(comboElement<HTMLInputElement>(root, '[aria-label="Reactive"]').value).toBe('A');
        expect(comboElement<HTMLInputElement>(root, '[aria-label="Standalone"]').value).toBe('A');
        expect(new FormData(form).get('reactive')).toBe('a');
        expect(new FormData(form).get('standalone')).toBe('a');
        expect(form.checkValidity()).toBe(true);
        expect(form.querySelectorAll('button[aria-label="Очистить выбор"]')).toHaveLength(2);
    });

    it('honors canceled resets and new values after Angular FormGroup reset', async () => {
        const fixture = TestBed.createComponent(ComboboxNativeResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentInstance.value.set('b');
        fixture.componentInstance.cancelReset.set(true);
        await fixture.whenStable();
        comboElement<HTMLFormElement>(root, '#native-combo-reset').reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
        expect(comboElement<HTMLInputElement>(root, '[aria-label="Standalone"]').value).toBe('B');
        const form = comboElement<HTMLFormElement>(root, '#group-combo-reset');
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.group.controls.choice.value).toBeNull();
        expect(comboElement<HTMLInputElement>(root, '[aria-label="Group"]').value).toBe('');
        expect(new FormData(form).has('group')).toBe(false);
        expect(form.checkValidity()).toBe(false);
    });

    it('preserves the external CVA input while portal search is open', async () => {
        const fixture = TestBed.createComponent(ComboboxPortalResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = comboElement<HTMLFormElement>(root, 'form');
        const external = comboElement<HTMLInputElement>(root, '[aria-label="External"]');
        const popup = comboElement<HTMLInputElement>(document.body, '[aria-label="Popup"]');
        expect(external.form).toBe(form);
        expect(popup.form).toBeNull();
        form.reset();
        await fixture.whenStable();
        expect(external.value).toBe('A');
        expect(popup.value).toBe('');
        expect(fixture.componentInstance.control.value).toBe('a');
        expect(new FormData(form).get('choice')).toBe('a');
        expect(form.checkValidity()).toBe(true);
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        expect(combobox.isOpen()).toBe(true);
    });

    it('respects readonly and disabled states and removes the reset listener on destruction', async () => {
        const fixture = TestBed.createComponent(ComboboxNativeResetHost);
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = comboElement<HTMLFormElement>(root, '#native-combo-reset');
        form.reset();
        await fixture.whenStable();
        expect(comboElement<HTMLInputElement>(root, '[aria-label="Standalone"]').value).toBe('A');
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        form.reset();
        await fixture.whenStable();
        expect(new FormData(form).has('standalone')).toBe(false);
        const removed = vi.spyOn(form, 'removeEventListener');
        fixture.componentInstance.show.set(false);
        await fixture.whenStable();
        expect(removed).toHaveBeenCalledWith('reset', expect.any(Function));
        fixture.componentInstance.value.set('b');
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
    });
    it('waits for late reset cancellation across a browser microtask checkpoint', async () => {
        const fixture = TestBed.createComponent(ComboboxNativeResetHost);
        await fixture.whenStable();
        fixture.componentInstance.value.set('b');
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = comboElement<HTMLFormElement>(root, '#native-combo-reset');
        const event = new Event('reset', { bubbles: true, cancelable: true });
        form.dispatchEvent(event);
        // Trusted browser events can reach a microtask checkpoint between form and ancestor
        // listeners.
        await Promise.resolve();
        event.preventDefault();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
        expect(comboElement<HTMLInputElement>(root, '[aria-label="Standalone"]').value).toBe('B');
        expect(new FormData(form).get('standalone')).toBe('b');
    });

    it('releases PendingTasks on destruction immediately after reset', async () => {
        const fixture = TestBed.createComponent(ComboboxNativeResetHost);
        await fixture.whenStable();
        fixture.componentInstance.value.set('b');
        await fixture.whenStable();
        const application = TestBed.inject(ApplicationRef);
        comboElement<HTMLFormElement>(fixture.nativeElement, '#native-combo-reset').reset();
        fixture.destroy();
        await application.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
    });

    it('preserves explicit Signal Forms resets over the initial standalone selection', async () => {
        const fixture = TestBed.createComponent(SignalComboboxResetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = comboElement<HTMLFormElement>(root, 'form');
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().choice).toBe('b');
        expect(comboElement<HTMLInputElement>(root, '[aria-label="Signal reset"]').value).toBe('B');
        expect(form.querySelector<HTMLInputElement>('input[type="hidden"]')?.value).toBe('b');
    });

});

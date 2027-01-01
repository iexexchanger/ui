import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form, required } from '@angular/forms/signals';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import type { UiRadioGroupChangeEvent } from '@ui/components/radio-group';
import { observeDomListeners } from '../../../../tools/testing/dom-resources';

/**
 * Check dynamic items, native forms, and selection cancellation. Preserve item instances across ID
 * and value changes and array reorders.
 */
@Component({
    imports: [UiRadioGroupComponent, UiRadioGroupItemComponent],
    template: `
        <form id="radio-form" (reset)="onReset($event)">
            <fieldset [disabled]="fieldsetDisabled()">
                <ui-radio-group name="plan" [(value)]="selected" [defaultValue]="initial()"
                    [disabled]="disabled()" [readonly]="readonly()" [required]="required()"
                    [attr.dir]="rtl() ? 'rtl' : 'ltr'" aria-label="Тариф"
                    (valueChangeDetails)="onChange($event)">
                    @for (item of options(); track item.key) {
                        <div>
                            <ui-radio-group-item [id]="item.id" [value]="item.value" [disabled]="item.disabled"
                                [aria-label]="item.key" [attr.data-key]="item.key" />
                            <label [for]="item.id">{{ item.key }}</label>
                        </div>
                    }
                </ui-radio-group>
            </fieldset>
        </form>
        <button id="radio-outside">После группы</button>
    `,
})
class RadioHost {
    readonly selected = signal<string | null>(null);
    readonly initial = signal<string | null>('a');
    readonly disabled = signal(false);
    readonly readonly = signal(false);
    readonly fieldsetDisabled = signal(false);
    readonly required = signal(false);
    readonly rtl = signal(false);
    readonly cancel = signal(false);
    readonly cancelReset = signal(false);
    readonly changes: string[] = [];
    readonly options = signal([
        { key: 'A', id: 'radio-a', value: 'a', disabled: false },
        { key: 'B', id: 'radio-b', value: 'b', disabled: false },
        { key: 'C', id: 'radio-c', value: 'c', disabled: false },
    ]);

    /**
     * Record the request before any cancellation to detect duplicate requests.
     */
    onChange(event: UiRadioGroupChangeEvent): void {
        this.changes.push(event.value);
        if (this.cancel()) {
            event.cancel();
        }
    }

    /**
     * Cancel reset explicitly without returning false from an Angular event handler.
     */
    onReset(event: Event): void {
        if (this.cancelReset()) {
            event.preventDefault();
        }
    }
}

/**
 * Distinguish a standalone defaultValue from an explicit controlled null. Use an external form to
 * check reset and submission through the form attribute.
 */
@Component({
    imports: [UiRadioGroupComponent, UiRadioGroupItemComponent],
    template: `
        <form id="external-radio-form"></form>
        <ui-radio-group name="external-plan" form="external-radio-form" [defaultValue]="initial()">
            <ui-radio-group-item value="a" aria-label="Первый" />
            <ui-radio-group-item value="b" aria-label="Второй" />
        </ui-radio-group>
    `,
})
class DefaultRadioHost {
    readonly initial = signal<string | null>('a');
}

/**
 * Exercise CVA and Signal Forms on native radio inputs. Distinct group names prevent the browser
 * from clearing another group's selection. A separate native form can reset its radio inputs
 * without resetting the Signal Forms model.
 */
@Component({
    imports: [ReactiveFormsModule, FormField, UiRadioGroupComponent, UiRadioGroupItemComponent],
    template: `
        <form>
            <ui-radio-group [formControl]="control" name="classic" aria-label="Классическая форма">
                <ui-radio-group-item value="a" aria-label="Классический A" />
                <ui-radio-group-item value="b" aria-label="Классический B" />
            </ui-radio-group>
        </form>
        <form id="signals-form" (reset)="resetSignalForm()">
            <ui-radio-group [formField]="fields.plan" name="signals" aria-label="Сигнальная форма">
                <ui-radio-group-item value="a" aria-label="Сигнальный A" />
                <ui-radio-group-item value="b" aria-label="Сигнальный B" />
            </ui-radio-group>
        </form>
        <button id="after-forms">Завершить</button>
    `,
})
class RadioFormsHost {
    readonly control = new FormControl<string | null>('a', { updateOn: 'blur' });
    readonly data = signal<{ plan: string | null }>({ plan: null });
    readonly fields = form(this.data, (schema) => required(schema.plan));
    readonly resetPlan = signal(false);

    /**
     * Opt into resetting the model with its native form. Angular removes the event
     * binding when the host is destroyed, even if a test ends before the next reset.
     */
    protected resetSignalForm(): void {
        if (this.resetPlan()) {
            this.fields().reset({ plan: 'b' });
        }
    }
}

/**
 * Keep the group's own items separate from those of an independent nested group.
 */
@Component({
    imports: [UiRadioGroupComponent, UiRadioGroupItemComponent],
    template: `
        <ui-radio-group defaultValue="outer" aria-label="Внешняя">
            <ui-radio-group-item value="outer" aria-label="Внешний пункт" />
            <ui-radio-group defaultValue="inner" aria-label="Внутренняя">
                <ui-radio-group-item value="inner" aria-label="Внутренний пункт" />
            </ui-radio-group>
        </ui-radio-group>
    `,
})
class NestedRadioHost {}

/**
 * Find a required native element without letting optional chaining hide missing markup.
 */
function element<T extends HTMLElement>(fixture: ComponentFixture<unknown>, selector: string): T {
    const result = (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
    if (!result) {
        throw new Error(`No Radio Group element matches ${selector}.`);
    }
    return result;
}

/**
 * Return the public group instance for focus and forms adapter checks.
 */
function group(fixture: ComponentFixture<unknown>): UiRadioGroupComponent {
    return fixture.debugElement.query(By.directive(UiRadioGroupComponent)).componentInstance as UiRadioGroupComponent;
}

/**
 * Dispatch a keyboard event. The component handles selection because jsdom lacks native radio
 * navigation with arrow keys.
 */
function press(target: HTMLElement, key: string): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

describe('Radio Group selection, forms, keyboard, and cleanup', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('gives explicit null precedence over defaultValue and accepts an empty string as a value', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        await fixture.whenStable();
        expect(group(fixture).value()).toBeNull();
        fixture.componentInstance.options.update((items) => items.map((item) => ({ ...item, value: item.key === 'A' ? '' : item.value })));
        await fixture.whenStable();
        element<HTMLInputElement>(fixture, '#radio-a').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('');
        fixture.componentInstance.selected.set(null);
        await fixture.whenStable();
        expect(group(fixture).value()).toBeNull();
        expect(element<HTMLInputElement>(fixture, '#radio-a').checked).toBe(false);
    });

    it('applies defaultValue once and restores it on native reset', async () => {
        const fixture = TestBed.createComponent(DefaultRadioHost);
        await fixture.whenStable();
        expect(group(fixture).value()).toBe('a');
        const input = element<HTMLInputElement>(fixture, 'input[value="b"]');
        input.click();
        await fixture.whenStable();
        fixture.componentInstance.initial.set('b');
        await fixture.whenStable();
        const form = element<HTMLFormElement>(fixture, 'form');
        expect(new FormData(form).get('external-plan')).toBe('b');
        form.reset();
        await fixture.whenStable();
        expect(group(fixture).value()).toBe('a');
        expect(new FormData(form).get('external-plan')).toBe('a');
        group(fixture).value.set(null);
        await fixture.whenStable();
        expect(group(fixture).value()).toBeNull();
    });

    it('selects one item through its label and includes one value in FormData', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        await fixture.whenStable();
        element<HTMLLabelElement>(fixture, 'label[for="radio-b"]').click();
        await fixture.whenStable();
        const form = element<HTMLFormElement>(fixture, 'form');
        expect(fixture.componentInstance.selected()).toBe('b');
        expect(new FormData(form).getAll('plan')).toEqual(['b']);
        expect((fixture.nativeElement as HTMLElement).querySelectorAll('#radio-b')).toHaveLength(1);
    });

    it('restores both native checked states when selection is canceled', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        fixture.componentInstance.selected.set('a');
        fixture.componentInstance.cancel.set(true);
        await fixture.whenStable();
        element<HTMLInputElement>(fixture, '#radio-b').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('a');
        expect(element<HTMLInputElement>(fixture, '#radio-a').checked).toBe(true);
        expect(element<HTMLInputElement>(fixture, '#radio-b').checked).toBe(false);
        expect(fixture.componentInstance.changes).toEqual(['b']);
    });

    it('exposes readonly on the radiogroup while preserving valid native radio semantics', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        fixture.componentInstance.selected.set('a');
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        const radioGroup = element<HTMLElement>(fixture, '[role="radiogroup"]');
        const other = element<HTMLInputElement>(fixture, '#radio-b');

        expect(radioGroup.getAttribute('aria-readonly')).toBe('true');
        expect(other.getAttribute('aria-readonly')).toBeNull();
        press(other, 'ArrowRight');
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('a');
        expect(element<HTMLInputElement>(fixture, '#radio-a').checked).toBe(true);
        expect(other.checked).toBe(false);

        // jsdom does not restore the neighboring radio after a canceled native click. Check
        // cancellation here and the state after change below.
        const click = new MouseEvent('click', {bubbles: true, cancelable: true});
        other.dispatchEvent(click);
        await fixture.whenStable();
        expect(click.defaultPrevented).toBe(true);
        expect(fixture.componentInstance.selected()).toBe('a');
    });

    it.each(['disabled', 'readonly', 'fieldsetDisabled'] as const)('blocks native selection when %s', async (state) => {
        const fixture = TestBed.createComponent(RadioHost);
        fixture.componentInstance.selected.set('a');
        fixture.componentInstance[state].set(true);
        await fixture.whenStable();
        const other = element<HTMLInputElement>(fixture, '#radio-b');
        other.click();
        other.checked = true;
        other.dispatchEvent(new Event('change', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('a');
        expect(element<HTMLInputElement>(fixture, '#radio-a').checked).toBe(true);
        expect(other.checked).toBe(false);
    });

    it('uses required in native form validation', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        fixture.componentInstance.required.set(true);
        await fixture.whenStable();
        const form = element<HTMLFormElement>(fixture, 'form');
        expect(form.checkValidity()).toBe(false);
        element<HTMLInputElement>(fixture, '#radio-c').click();
        await fixture.whenStable();
        expect(form.checkValidity()).toBe(true);
    });

    it('skips disabled items, wraps on arrow keys, and supports Home and End', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        fixture.componentInstance.options.update((items) => items.map((item) => ({ ...item, disabled: item.key === 'B' })));
        await fixture.whenStable();
        const first = element<HTMLInputElement>(fixture, '#radio-a');
        first.focus();
        press(first, 'ArrowDown');
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('c');
        expect(document.activeElement?.id).toBe('radio-c');
        press(element(fixture, '#radio-c'), 'ArrowRight');
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('a');
        press(first, 'End');
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('c');
        press(element(fixture, '#radio-c'), 'Home');
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('a');
    });

    it('mirrors horizontal arrow navigation in RTL', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        fixture.componentInstance.rtl.set(true);
        await fixture.whenStable();
        press(element(fixture, '#radio-a'), 'ArrowLeft');
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('b');
        press(element(fixture, '#radio-b'), 'ArrowRight');
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('a');
    });

    it('releases removed items after ID and value changes and follows the new DOM order', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        await fixture.whenStable();
        const removed = element<HTMLInputElement>(fixture, '#radio-a');
        const removedFocus = vi.spyOn(removed, 'focus');
        fixture.componentInstance.options.update((items) => items.map((item) => item.key === 'A'
            ? { ...item, id: 'radio-renamed', value: 'renamed' } : item));
        await fixture.whenStable();
        element<HTMLInputElement>(fixture, '#radio-renamed').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('renamed');
        fixture.componentInstance.options.update((items) => items.filter((item) => item.key !== 'A').reverse());
        await fixture.whenStable();
        group(fixture).focus({ preventScroll: true });
        expect(document.activeElement?.id).toBe('radio-c');
        expect(removedFocus).not.toHaveBeenCalled();
        press(element(fixture, '#radio-c'), 'ArrowDown');
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('b');
    });

    it('retains the model and DOM on canceled reset', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        fixture.componentInstance.cancelReset.set(true);
        await fixture.whenStable();
        element<HTMLInputElement>(fixture, '#radio-b').click();
        await fixture.whenStable();
        element<HTMLFormElement>(fixture, 'form').reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('b');
        expect(element<HTMLInputElement>(fixture, '#radio-b').checked).toBe(true);
    });

    it('updates the CVA when focus leaves the group and resets correctly', async () => {
        const fixture = TestBed.createComponent(RadioFormsHost);
        await fixture.whenStable();
        const first = element<HTMLInputElement>(fixture, 'input[aria-label="Классический A"]');
        const second = element<HTMLInputElement>(fixture, 'input[aria-label="Классический B"]');
        first.focus();
        second.focus();
        second.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('a');
        expect(fixture.componentInstance.control.touched).toBe(false);
        element(fixture, '#after-forms').focus();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('b');
        expect(fixture.componentInstance.control.touched).toBe(true);
        fixture.componentInstance.control.reset();
        await fixture.whenStable();
        expect(first.checked).toBe(false);
        expect(second.checked).toBe(false);
    });

    it('passes the value and required state to Signal Forms and reports touched on focus exit', async () => {
        const fixture = TestBed.createComponent(RadioFormsHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>(fixture, 'input[aria-label="Сигнальный A"]');
        expect(input.required).toBe(true);
        expect(fixture.componentInstance.fields.plan().invalid()).toBe(true);
        input.focus();
        input.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().plan).toBe('a');
        expect(fixture.componentInstance.fields.plan().touched()).toBe(false);
        element(fixture, '#after-forms').focus();
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.plan().touched()).toBe(true);
        expect(fixture.componentInstance.fields.plan().valid()).toBe(true);
    });

    it('restores the final Signal Forms model after native and explicit resets', async () => {
        const fixture = TestBed.createComponent(RadioFormsHost);
        const host = fixture.componentInstance;
        host.data.set({ plan: 'b' });
        await fixture.whenStable();
        const owner = element<HTMLFormElement>(fixture, '#signals-form');
        const first = element<HTMLInputElement>(fixture, 'input[aria-label="Сигнальный A"]');
        expect(new FormData(owner).getAll('signals')).toEqual(['b']);

        first.click();
        await fixture.whenStable();
        expect(host.data().plan).toBe('a');
        owner.reset();
        await fixture.whenStable();
        expect(host.data().plan).toBe('a');
        expect(new FormData(owner).getAll('signals')).toEqual(['a']);

        host.resetPlan.set(true);
        owner.reset();
        await fixture.whenStable();
        expect(host.data().plan).toBe('b');
        expect(new FormData(owner).getAll('signals')).toEqual(['b']);
    });

    it('applies form bridge constraints and descriptions to every item', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        await fixture.whenStable();
        group(fixture).setUiFormControlState({
            id: 'radio-bridge', labelledBy: null, describedBy: 'error hint', invalid: true, required: true, disabled: true,
        });
        await fixture.whenStable();
        for (const input of (fixture.nativeElement as HTMLElement).querySelectorAll('input')) {
            expect(input.disabled).toBe(true);
            expect(input.required).toBe(true);
            expect(input.getAttribute('aria-invalid')).toBe('true');
            expect(input.getAttribute('aria-describedby')).toBe('error hint');
        }
        group(fixture).setUiFormControlState(null);
        await fixture.whenStable();
        expect(element<HTMLInputElement>(fixture, '#radio-a').disabled).toBe(false);
    });

    it('keeps selection and focus targets independent in a nested group', async () => {
        const fixture = TestBed.createComponent(NestedRadioHost);
        await fixture.whenStable();
        const outer = element<HTMLInputElement>(fixture, 'input[value="outer"]');
        const inner = element<HTMLInputElement>(fixture, 'input[value="inner"]');
        expect(outer.name).not.toBe(inner.name);
        expect(outer.checked && inner.checked).toBe(true);
        group(fixture).focus();
        expect(document.activeElement).toBe(outer);
        press(outer, 'ArrowDown');
        await fixture.whenStable();
        expect(document.activeElement).toBe(outer);
        expect(inner.checked).toBe(true);
    });

    it('removes the reset listener and cancels deferred model reset on destroy', async () => {
        const fixture = TestBed.createComponent(RadioHost);
        // The form may be read before render, but its listener attaches afterward.
        await fixture.whenStable();
        const form = element<HTMLFormElement>(fixture, 'form');
        const listeners = observeDomListeners(form, ['reset']);
        try {
            fixture.componentInstance.options.update((items) => items.slice(0, 2));
            await fixture.whenStable();
            element<HTMLInputElement>(fixture, '#radio-b').click();
            await fixture.whenStable();
            form.reset();
            fixture.destroy();
            await Promise.resolve();
            expect(listeners.remaining()).toEqual([]);
            expect(fixture.componentInstance.selected()).toBe('b');
        } finally {
            listeners.restore();
        }
    });
});

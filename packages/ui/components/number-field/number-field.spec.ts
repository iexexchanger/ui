import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FormField, form, max, min, required } from '@angular/forms/signals';
import { afterEach, describe, expect, it } from 'vitest';
import {
    UiNumberFieldComponent,
    UiNumberFieldGroupComponent,
    UiNumberFieldInputDirective,
    UiNumberFieldIncrementDirective,
    UiNumberFieldDecrementDirective,
} from '@ui/components/number-field';

/**
 * Bind a standalone localized model to a native form.
 */
@Component({
    imports: [UiNumberFieldComponent],
    template: `
        <form>
            <label for="quantity">Количество</label>
            <ui-number-field
                id="quantity"
                name="quantity"
                locale="de-DE"
                step="any"
                [(value)]="value"
            />
            <button type="reset">Reset</button>
        </form>
    `,
})
class NumberFieldModelHost {
    readonly value = signal<number | null>(1234.56789);
}

/**
 * Keep the native spinbutton and custom buttons in one composite control with a single CVA model.
 */
@Component({
    imports: [
        UiNumberFieldComponent,
        UiNumberFieldGroupComponent,
        UiNumberFieldInputDirective,
        UiNumberFieldIncrementDirective,
        UiNumberFieldDecrementDirective,
    ],
    template: `
        <ui-number-field [(value)]="value" [min]="0" [max]="1" [step]="0.1" aria-label="Сумма">
            <ui-number-field-group class="max-w-sm">
                <button uiNumberFieldDecrement>−</button>
                <input uiNumberFieldInput />
                <button uiNumberFieldIncrement>+</button>
            </ui-number-field-group>
        </ui-number-field>
        <button id="outside">Outside</button>
    `,
})
class NumberFieldPartsHost {
    readonly value = signal<number | null>(0.2);
}

/**
 * Check classic CVA behavior and built-in validation with the actual ControlValueAccessor.
 */
@Component({
    imports: [UiNumberFieldComponent, ReactiveFormsModule],
    template: `
        <form>
            <ui-number-field
                [formControl]="control"
                name="amount"
                [min]="0"
                [max]="10"
                [step]="0.5"
                locale="en-US"
                aria-label="Amount"
            />
        </form>
    `,
})
class NumberFieldReactiveHost {
    readonly control = new FormControl<number | null>(2);
}

/**
 * Signal Forms passes optional min, max, and name metadata automatically and uses CVA validators.
 */
@Component({
    imports: [UiNumberFieldComponent, FormField],
    template: `
        <form>
            <ui-number-field
                [formField]="fields.amount"
                locale="en-US"
                step="any"
                aria-label="Amount"
            />
        </form>
    `,
})
class NumberFieldSignalHost {
    readonly data = signal<{ amount: number | null }>({ amount: 2 });
    readonly fields = form(this.data, (path) => {
        required(path.amount);
        min(path.amount, 0);
        max(path.amount, 10);
    });
}

/**
 * Template-driven forms use the same native serialization without assigning a second input name.
 */
@Component({
    imports: [UiNumberFieldComponent, FormsModule],
    template: `
        <form>
            <ui-number-field name="quantity" [(ngModel)]="value" step="any" aria-label="Quantity" />
        </form>
    `,
})
class NumberFieldNgModelHost {
    value: number | null = 5;
}

/**
 * Preserve the native first-legend exception and external form ownership for composite fields.
 */
@Component({
    imports: [UiNumberFieldComponent],
    template: `
        <form id="number-owner-a"></form>
        <form id="number-owner-b"></form>
        <fieldset [disabled]="blocked()">
            <legend>
                Легенда
                <ui-number-field
                    data-testid="legend-number"
                    name="legend"
                    [form]="owner()"
                    [(value)]="legend"
                    step="any"
                    aria-label="Legend"
                />
            </legend>
            <ui-number-field
                data-testid="body-number"
                name="body"
                [form]="owner()"
                [(value)]="body"
                step="any"
                aria-label="Body"
            />
        </fieldset>
    `,
})
class NumberFieldOwnerHost {
    readonly blocked = signal(false);
    readonly owner = signal('number-owner-a');
    readonly legend = signal<number | null>(1);
    readonly body = signal<number | null>(2);
}

/**
 * Let consumers cancel button actions with preventDefault before event dispatch finishes.
 */
@Component({
    imports: [
        UiNumberFieldComponent,
        UiNumberFieldGroupComponent,
        UiNumberFieldInputDirective,
        UiNumberFieldIncrementDirective,
    ],
    template: `
        <ui-number-field [(value)]="value" aria-label="Amount">
            <ui-number-field-group>
                <input uiNumberFieldInput />
                <button uiNumberFieldIncrement (click)="$event.preventDefault()">+</button>
            </ui-number-field-group>
        </ui-number-field>
    `,
})
class NumberFieldCancelHost {
    readonly value = signal<number | null>(2);
}

/**
 * Unit formatting can use different plural forms or omit the numeral entirely.
 */
@Component({
    imports: [UiNumberFieldComponent],
    template: `
        <form>
            <ui-number-field
                name="count"
                [locale]="locale()"
                [value]="value()"
                [formatOptions]="unit"
                aria-label="Distance"
            />
        </form>
    `,
})
class NumberFieldUnitHost {
    readonly locale = signal('ru-RU');
    readonly value = signal<number | null>(5);
    readonly unit = { style: 'unit', unit: 'meter', unitDisplay: 'long' } as const;
}

/**
 * Isolate projected inputs in nested roots so the outer field keeps its editor.
 */
@Component({
    imports: [UiNumberFieldComponent, UiNumberFieldGroupComponent, UiNumberFieldInputDirective],
    template: `
        <ui-number-field [value]="1" aria-label="Outer">
            <ui-number-field [value]="2" aria-label="Inner">
                <ui-number-field-group><input uiNumberFieldInput /></ui-number-field-group>
            </ui-number-field>
        </ui-number-field>
    `,
})
class NumberFieldNestedHost {}

/**
 * Find the focusable spinbutton and fail the test if it is missing.
 */
function inputOf(element: HTMLElement): HTMLInputElement {
    const input = element.querySelector<HTMLInputElement>('input[role="spinbutton"]');
    if (!input) throw new Error('NumberField spinbutton missing');
    return input;
}

/**
 * Write the draft to the native field and dispatch an input event.
 */
function enter(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
}

/**
 * First run these checks against a compilable shell with empty handlers. This makes the initial
 * failure reflect missing behavior rather than a missing API or dependency.
 */
describe('NumberField', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('renders one field and preserves the caret while editing a localized draft', async () => {
        const fixture = TestBed.createComponent(NumberFieldModelHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const input = inputOf(host);
        expect(input.value).toBe('1.234,568');
        input.focus();
        await fixture.whenStable();
        expect(input.value).toBe('1234,56789');
        enter(input, '12,50');
        input.setSelectionRange(2, 2);
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(12.5);
        expect(input.value).toBe('12,50');
        expect(input.selectionStart).toBe(2);
        const formElement = host.querySelector('form');
        if (!formElement) throw new Error('Form missing');
        expect(new FormData(formElement).getAll('quantity')).toEqual(['12.5']);
    });

    it('keeps invalid drafts visible, marks the field invalid, and excludes stale numbers from submission', async () => {
        const fixture = TestBed.createComponent(NumberFieldModelHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const input = inputOf(host);
        enter(input, '-');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(1234.56789);
        expect(input.value).toBe('-');
        expect(input.validity.customError).toBe(true);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        const formElement = host.querySelector('form');
        if (!formElement) throw new Error('Form missing');
        expect(new FormData(formElement).get('quantity')).toBe('');
    });

    it('renders a single spinbutton and keeps focus stable while stepping in decimal increments', async () => {
        const fixture = TestBed.createComponent(NumberFieldPartsHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelectorAll('input[role="spinbutton"]')).toHaveLength(1);
        expect(
            host.querySelector('[data-slot="input-group"]')?.classList.contains('max-w-sm'),
        ).toBe(true);
        const input = inputOf(host);
        input.focus();
        input.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(0.3);
        const increment = host.querySelector<HTMLButtonElement>('[uiNumberFieldIncrement]');
        if (!increment) throw new Error('Increment missing');
        increment.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(0.4);
        expect(document.activeElement).toBe(input);
        fixture.componentInstance.value.set(1);
        await fixture.whenStable();
        expect(increment.disabled).toBe(true);
    });

    /**
     * Before blur, the numeric model may be out of range. Allow stepping only toward valid values.
     */
    it('skips the button that would step farther outside the range', async () => {
        const fixture = TestBed.createComponent(NumberFieldPartsHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const increment = host.querySelector<HTMLButtonElement>('[uiNumberFieldIncrement]');
        const decrement = host.querySelector<HTMLButtonElement>('[uiNumberFieldDecrement]');
        if (!increment || !decrement) throw new Error('Missing step buttons.');

        fixture.componentInstance.value.set(-1);
        await fixture.whenStable();
        expect(decrement.disabled).toBe(true);
        expect(increment.disabled).toBe(false);

        fixture.componentInstance.value.set(2);
        await fixture.whenStable();
        expect(increment.disabled).toBe(true);
        expect(decrement.disabled).toBe(false);
    });

    /**
     * A deferred step must leave focus in another field if the user has already moved away from the
     * activated button.
     */
    it('preserves external focus when a deferred step reaches a boundary', async () => {
        const fixture = TestBed.createComponent(NumberFieldPartsHost);
        fixture.componentInstance.value.set(0.9);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const increment = host.querySelector<HTMLButtonElement>('[uiNumberFieldIncrement]');
        const outside = host.querySelector<HTMLButtonElement>('#outside');
        if (!increment || !outside) throw new Error('Missing navigation buttons.');

        increment.focus();
        increment.click();
        outside.focus();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe(1);
        expect(increment.disabled).toBe(true);
        expect(document.activeElement).toBe(outside);
    });

    it('updates Reactive Forms and reports input, step, and range errors', async () => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        enter(input, '2.5');
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(2.5);
        expect(fixture.componentInstance.control.valid).toBe(true);
        enter(input, '2.7');
        await fixture.whenStable();
        expect(fixture.componentInstance.control.hasError('step')).toBe(true);
        enter(input, 'bad');
        await fixture.whenStable();
        expect(fixture.componentInstance.control.hasError('number')).toBe(true);
    });

    it('updates the Signal Forms value, name, and optional constraints and exposes parser errors', async () => {
        const fixture = TestBed.createComponent(NumberFieldSignalHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const input = inputOf(host);
        expect(input.getAttribute('aria-valuemin')).toBe('0');
        expect(input.getAttribute('aria-valuemax')).toBe('10');
        enter(input, '4.5');
        await fixture.whenStable();
        expect(fixture.componentInstance.data().amount).toBe(4.5);
        const formElement = host.querySelector('form');
        if (!formElement) throw new Error('Form missing');
        expect(Array.from(new FormData(formElement).entries())).toEqual([
            [fixture.componentInstance.fields.amount().name(), '4.5'],
        ]);
        enter(input, 'bad');
        await fixture.whenStable();
        expect(fixture.componentInstance.fields.amount().invalid()).toBe(true);
    });

    it('updates ngModel with a numeric value', async () => {
        const fixture = TestBed.createComponent(NumberFieldNgModelHost);
        await fixture.whenStable();
        enter(inputOf(fixture.nativeElement), '6.25');
        await fixture.whenStable();
        expect(fixture.componentInstance.value).toBe(6.25);
    });
    it('preserves readonly formatting and completes a trailing decimal on blur', async () => {
        const fixture = TestBed.createComponent(UiNumberFieldComponent);
        fixture.componentRef.setInput('value', 1234.5);
        fixture.componentRef.setInput('locale', 'en-US');
        fixture.componentRef.setInput('formatOptions', { style: 'currency', currency: 'USD' });
        fixture.componentRef.setInput('step', 'any');
        fixture.componentRef.setInput('readonly', true);
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        input.focus();
        await fixture.whenStable();
        expect(input.value).toBe('$1,234.50');
        fixture.componentRef.setInput('readonly', false);
        await fixture.whenStable();
        enter(input, '12.');
        input.blur();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(12);
        expect(input.value).toBe('$12.00');
        expect(input.validity.valid).toBe(true);
    });

    it('keeps the exact editable value when the form writes to a focused field', async () => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        input.focus();
        fixture.componentInstance.control.setValue(1.23456789);
        await fixture.whenStable();
        expect(input.value).toBe('1.23456789');
    });

    it('honors a canceled native reset and restores the initial standalone value at full precision while focused', async () => {
        const fixture = TestBed.createComponent(NumberFieldModelHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const input = inputOf(host);
        const formElement = host.querySelector('form');
        if (!formElement) throw new Error('Form missing');
        input.focus();
        enter(input, '12,5');
        await fixture.whenStable();
        /**
         * Cancel only the first reset and run cleanup even if an assertion fails.
         */
        const preventReset = (event: Event): void => event.preventDefault();
        formElement.addEventListener('reset', preventReset, { once: true });
        try {
            formElement.reset();
            await fixture.whenStable();
            expect(fixture.componentInstance.value()).toBe(12.5);
            expect(input.value).toBe('12,5');
        } finally {
            formElement.removeEventListener('reset', preventReset);
        }
        formElement.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(1234.56789);
        expect(input.value).toBe('1234,56789');
    });

    it('resets the CVA to Angular\'s value and clears an invalid draft', async () => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        enter(input, 'bad');
        await fixture.whenStable();
        fixture.componentInstance.control.reset(4);
        await fixture.whenStable();
        expect(input.value).toBe('4');
        expect(input.validity.valid).toBe(true);
        expect(fixture.componentInstance.control.valid).toBe(true);
        fixture.componentInstance.control.setValue(Infinity);
        await fixture.whenStable();
        expect(input.value).toBe('');
        expect(fixture.componentInstance.control.hasError('number')).toBe(true);
    });

    it('tracks external form ownership and ignores reset when the owner changes in the same turn', async () => {
        const fixture = TestBed.createComponent(NumberFieldOwnerHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const body = host.querySelector<HTMLElement>('[data-testid="body-number"]');
        const oldForm = host.querySelector<HTMLFormElement>('#number-owner-a');
        const newForm = host.querySelector<HTMLFormElement>('#number-owner-b');
        if (!body || !oldForm || !newForm) throw new Error('Form owner fixture missing');
        const input = inputOf(body);
        enter(input, '7.5');
        await fixture.whenStable();
        expect(new FormData(oldForm).get('body')).toBe('7.5');
        oldForm.reset();
        fixture.componentInstance.owner.set('number-owner-b');
        await fixture.whenStable();
        expect(fixture.componentInstance.body()).toBe(7.5);
        expect(new FormData(oldForm).get('body')).toBe(null);
        expect(new FormData(newForm).get('body')).toBe('7.5');
        newForm.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.body()).toBe(2);
    });

    it('respects disabled fieldsets immediately and preserves the first legend exception', async () => {
        const fixture = TestBed.createComponent(NumberFieldOwnerHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const legend = host.querySelector<HTMLElement>('[data-testid="legend-number"]');
        const body = host.querySelector<HTMLElement>('[data-testid="body-number"]');
        const formElement = host.querySelector<HTMLFormElement>('#number-owner-a');
        const fieldset = host.querySelector('fieldset');
        if (!legend || !body || !formElement || !fieldset)
            throw new Error('Fieldset fixture missing');
        fieldset.disabled = true;
        enter(inputOf(body), '8');
        enter(inputOf(legend), '3');
        await fixture.whenStable();
        expect(fixture.componentInstance.body()).toBe(2);
        expect(fixture.componentInstance.legend()).toBe(3);
        expect(new FormData(formElement).has('body')).toBe(false);
        expect(new FormData(formElement).get('legend')).toBe('3');
        fieldset.disabled = false;
        await fixture.whenStable();
        enter(inputOf(body), '8');
        await fixture.whenStable();
        expect(fixture.componentInstance.body()).toBe(8);
        expect(inputOf(body).disabled).toBe(false);
    });

    it('keeps IME drafts uncommitted until compositionend', async () => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
        enter(input, '3.5');
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(2);
        expect(input.value).toBe('3.5');
        input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '3.5' }));
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(3.5);
    });

    /**
     * Keyboard selection must not insert a range boundary or send an unintended edit to Reactive
     * Forms.
     */
    it.each(['Home', 'End'])('preserves text selection on Shift+%s', async (key) => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        input.focus();
        await fixture.whenStable();
        const selection = new KeyboardEvent('keydown', {
            key,
            shiftKey: true,
            bubbles: true,
            cancelable: true,
        });
        input.dispatchEvent(selection);
        await fixture.whenStable();
        expect(selection.defaultPrevented).toBe(false);
        expect(fixture.componentInstance.control.pristine).toBe(true);
        expect(input.value).toBe('2');
    });

    /**
     * While the draft is out of range, stepping in a disabled direction by button or arrow key must
     * not reverse the operation.
     */
    it.each([
        { text: '12', key: 'ArrowUp', action: 'increment' },
        { text: '-2', key: 'PageDown', action: 'decrement' },
    ])('keeps $key and the button consistent for $text before blur', async ({ text, key, action }) => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const input = inputOf(host);
        input.focus();
        await fixture.whenStable();
        enter(input, text);
        await fixture.whenStable();
        const button = host.querySelector<HTMLButtonElement>(
            `[data-slot="number-field-${action}"]`,
        );
        expect(button?.disabled).toBe(true);
        input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        await fixture.whenStable();
        expect(input.value).toBe(text);
        expect(fixture.componentInstance.control.value).toBe(Number(text));
        expect(fixture.componentInstance.control.invalid).toBe(true);
    });

    /**
     * When pasted text ends in a comma, step from the same number Enter would commit. The previous
     * model value is no longer visible.
     */
    it('increments a pasted number with a trailing comma from its displayed value', async () => {
        const fixture = TestBed.createComponent(NumberFieldModelHost);
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        input.focus();
        await fixture.whenStable();
        enter(input, '12,');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(1234.56789);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        await fixture.whenStable();
        expect(input.value).toBe('13');
        expect(fixture.componentInstance.value()).toBe(13);
        expect(input.validity.valid).toBe(true);
    });

    /**
     * Buttons and keyboard navigation must produce valid steps even when the maximum falls between
     * fractional increments.
     */
    it.each(['PageUp', 'End'])('chooses the last valid step on %s', async (key) => {
        const fixture = TestBed.createComponent(UiNumberFieldComponent);
        fixture.componentRef.setInput('locale', 'en-US');
        fixture.componentRef.setInput('min', -0.15);
        fixture.componentRef.setInput('step', 0.2);
        fixture.componentRef.setInput('max', 0.6);
        fixture.componentRef.setInput('value', 0.05);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const input = inputOf(host);
        input.focus();
        await fixture.whenStable();
        input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        await fixture.whenStable();
        expect(input.value).toBe('0.45');
        expect(input.validity.valid).toBe(true);
        expect(input.getAttribute('aria-valuemax')).toBe('0.6');
        const plus = host.querySelector<HTMLButtonElement>('[data-slot="number-field-increment"]');
        expect(plus?.disabled).toBe(true);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        await fixture.whenStable();
        expect(input.value).toBe('0.25');
    });

    it('clamps only on commit and preserves native shortcut and IME behavior', async () => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        input.focus();
        enter(input, '20');
        await fixture.whenStable();
        expect(fixture.componentInstance.control.hasError('max')).toBe(true);
        input.blur();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(10);
        expect(fixture.componentInstance.control.valid).toBe(true);
        const system = new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
        });
        input.dispatchEvent(system);
        await fixture.whenStable();
        expect(system.defaultPrevented).toBe(false);
        expect(fixture.componentInstance.control.value).toBe(10);
        input.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(0);
        input.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(5);
    });

    it('skips a canceled step action in a composite control', async () => {
        const fixture = TestBed.createComponent(NumberFieldCancelHost);
        await fixture.whenStable();
        const button = fixture.nativeElement.querySelector('button');
        if (!(button instanceof HTMLButtonElement)) throw new Error('Step button missing');
        button.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(2);
    });

    it('cancels a pending button action when the owner writes a newer form value', async () => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        const button = fixture.nativeElement.querySelector('[data-slot="number-field-increment"]');
        if (!(button instanceof HTMLButtonElement)) throw new Error('Increment missing');
        button.click();
        fixture.componentInstance.control.reset(4);
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(4);
        expect(inputOf(fixture.nativeElement).value).toBe('4');
    });

    it('preserves a fractional offset when step=any disables step alignment', async () => {
        const fixture = TestBed.createComponent(UiNumberFieldComponent);
        fixture.componentRef.setInput('value', 0.2);
        fixture.componentRef.setInput('step', 'any');
        await fixture.whenStable();
        inputOf(fixture.nativeElement).dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(1.2);
    });

    it('advances two steps for two accepted button clicks', async () => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        const button = fixture.nativeElement.querySelector('[data-slot="number-field-increment"]');
        if (!(button instanceof HTMLButtonElement)) throw new Error('Increment missing');
        button.click();
        button.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(3);
    });

    it('validates and serializes the canonical model without reparsing the formatted unit text', async () => {
        const fixture = TestBed.createComponent(NumberFieldUnitHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const input = inputOf(host);
        const formElement = host.querySelector('form');
        if (!formElement) throw new Error('Form missing');
        expect(input.value).toBe('5 метров');
        expect(input.validity.valid).toBe(true);
        expect(new FormData(formElement).get('count')).toBe('5');
        fixture.componentInstance.locale.set('ar-EG');
        fixture.componentInstance.value.set(1);
        await fixture.whenStable();
        expect(input.value).toBe(
            new Intl.NumberFormat('ar-EG', fixture.componentInstance.unit).format(1),
        );
        expect(input.validity.valid).toBe(true);
        expect(new FormData(formElement).get('count')).toBe('1');
        input.focus();
        await fixture.whenStable();
        expect(input.value).toBe('١');
    });

    it('keeps display rounding out of the committed value on Enter followed by blur', async () => {
        const fixture = TestBed.createComponent(NumberFieldModelHost);
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        input.focus();
        await fixture.whenStable();
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await fixture.whenStable();
        input.blur();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(1234.56789);
    });

    it('corrects an invalid external CVA value when the user accepts an empty draft', async () => {
        const fixture = TestBed.createComponent(NumberFieldReactiveHost);
        await fixture.whenStable();
        fixture.componentInstance.control.setValue(Infinity);
        await fixture.whenStable();
        expect(fixture.componentInstance.control.hasError('number')).toBe(true);
        enter(inputOf(fixture.nativeElement), '');
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(null);
        expect(fixture.componentInstance.control.valid).toBe(true);
    });

    it('isolates nested projected editors from the outer default renderer', async () => {
        const fixture = TestBed.createComponent(NumberFieldNestedHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelectorAll('input[role="spinbutton"]')).toHaveLength(2);
        expect(host.querySelector<HTMLInputElement>('input[aria-label="Outer"]')?.value).toBe('1');
        expect(host.querySelector<HTMLInputElement>('input[aria-label="Inner"]')?.value).toBe('2');
    });
    it('waits for native focus before switching formats and preserving selection', async () => {
        const fixture = TestBed.createComponent(UiNumberFieldComponent);
        fixture.componentRef.setInput('value', 0.125);
        fixture.componentRef.setInput('formatOptions', {
            style: 'percent',
            maximumFractionDigits: 2,
        });
        fixture.componentRef.setInput('step', 'any');
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        let valueAtFocus: string | undefined;
        /**
         * Capture the value during native focus dispatch before Angular renders again.
         */
        const observeFocus = (): void => {
            valueAtFocus = input.value;
        };
        input.addEventListener('focus', observeFocus);
        try {
            input.focus();
            input.select();
            await fixture.whenStable();
            expect(valueAtFocus).toBe('12.5%');
            expect(input.value).toBe('12.5');
            input.setRangeText('25', input.selectionStart ?? 0, input.selectionEnd ?? 0, 'end');
            input.dispatchEvent(
                new InputEvent('input', { bubbles: true, inputType: 'insertText' }),
            );
            await fixture.whenStable();
            expect(fixture.componentInstance.value()).toBe(0.25);
            expect(input.value).toBe('25');
        } finally {
            input.removeEventListener('focus', observeFocus);
        }
    });
    it('preserves a native select-all operation initiated before focus', async () => {
        const fixture = TestBed.createComponent(UiNumberFieldComponent);
        fixture.componentRef.setInput('value', 0.125);
        fixture.componentRef.setInput('formatOptions', {
            style: 'percent',
            maximumFractionDigits: 2,
        });
        fixture.componentRef.setInput('step', 'any');
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        input.select();
        input.focus();
        await fixture.whenStable();
        input.setRangeText('25', input.selectionStart ?? 0, input.selectionEnd ?? 0, 'end');
        input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(0.25);
        expect(input.value).toBe('25');
    });
    it('keeps a pending focus conversion from overwriting immediate user input', async () => {
        const fixture = TestBed.createComponent(UiNumberFieldComponent);
        fixture.componentRef.setInput('value', 0.125);
        fixture.componentRef.setInput('formatOptions', {
            style: 'percent',
            maximumFractionDigits: 2,
        });
        fixture.componentRef.setInput('step', 'any');
        await fixture.whenStable();
        const input = inputOf(fixture.nativeElement);
        input.focus();
        enter(input, '25');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(0.25);
        expect(input.value).toBe('25');
    });
});

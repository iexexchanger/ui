import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { provideUiFormEditors } from '@ui/integrations/form-editors';
import { provideUiSelectEditor } from '@ui/integrations/form-editors/select';
import {
    UiAmountFieldComponent,
    UiDecimalFieldComponent,
    parseUiDecimal,
} from '@ui/components/decimal-field';
import {
    UiFormControlDirective,
    UiFormFieldComponent,
    UiFormItemComponent,
    UiFormLabelDirective,
} from '@ui/components/form';

/**
 * Checks that Decimal Field preserves the same native names across standalone and Angular forms.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        ReactiveFormsModule,
        FormField,
        UiAmountFieldComponent,
        UiDecimalFieldComponent,
        UiFormControlDirective,
        UiFormItemComponent,
        UiFormLabelDirective,
    ],
    template: `
        <form>
            <ui-amount-field
                label="Mass"
                unitLabel="Unit"
                unitName="unit"
                [(unit)]="unit"
                [units]="['mg', 'kg']"
            >
                <ui-decimal-field
                    name="mass"
                    aria-label="Quantity"
                    [(value)]="mass"
                    required
                    [readonly]="locked()"
                />
                Unit changes do not convert the quantity.
            </ui-amount-field>
            <ui-form-item>
                <label uiFormLabel>Average</label>
                <ui-decimal-field
                    uiFormControl
                    [formControl]="control"
                    name="avg"
                    [scale]="2"
                    rounding="half-even"
                    (valueChange)="writes.set(writes() + 1)"
                />
            </ui-form-item>
            <ui-decimal-field [formField]="fields.ratio" aria-label="Ratio" />
        </form>
    `,
})
class DecimalHost {
    readonly mass = signal('2');
    readonly unit = signal('kg');
    readonly locked = signal(false);
    readonly control = new FormControl('1.2', { nonNullable: true });
    readonly writes = signal(0);
    readonly data = signal({ ratio: '0.01' });
    readonly fields = form(this.data);
}

/**
 * Sends one committed browser edit to the native text field.
 */
function edit(field: HTMLInputElement, value: string): void {
    field.value = value;
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

describe('Exact decimals', () => {
    it('uses the scoped select editor and submits only available units once', async () => {
        TestBed.configureTestingModule({ providers: [provideUiSelectEditor()] });
        const fixture = TestBed.createComponent(DecimalHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = root.querySelector('form');
        if (!form) throw new Error('Expected a native form.');
        const selector = form.querySelector('button[role=combobox]');
        expect(selector?.getAttribute('aria-label')).toBe('Unit');
        expect(form.querySelector('select')).toBeNull();
        expect(new FormData(form).getAll('unit')).toEqual(['kg']);

        fixture.componentInstance.unit.set('oz');
        await fixture.whenStable();
        expect(new FormData(form).has('unit')).toBe(false);
        expect(form.checkValidity()).toBe(false);
        form.reset();
        await fixture.whenStable();
        expect(selector?.textContent?.trim()).toBe('kg');
        expect(new FormData(form).getAll('unit')).toEqual(['kg']);
        expect(form.checkValidity()).toBe(true);
    });

    it('reverts to native units when the local form disables Select', async () => {
        TestBed.configureTestingModule({ providers: [provideUiSelectEditor()] });
        TestBed.overrideComponent(DecimalHost, {
            add: { providers: [provideUiFormEditors({ select: false })] },
        });
        const fixture = TestBed.createComponent(DecimalHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('ui-select')).toBeNull();
        expect(root.querySelector('select')?.value).toBe('kg');
    });

    it('keeps a disabled unit out of FormData and restores the current choice on enable', async () => {
        TestBed.configureTestingModule({ providers: [provideUiFormEditors()] });
        const fixture = TestBed.createComponent(UiAmountFieldComponent);
        const root: HTMLElement = fixture.nativeElement;
        const form = document.createElement('form');
        root.before(form);
        form.append(root);
        fixture.componentRef.setInput('label', 'Quantity');
        fixture.componentRef.setInput('unitLabel', 'Unit');
        fixture.componentRef.setInput('unitName', 'unit');
        fixture.componentRef.setInput('units', ['mg', 'kg']);
        fixture.componentRef.setInput('unit', 'mg');
        fixture.componentRef.setInput('disabled', true);
        await fixture.whenStable();
        const trigger = root.querySelector<HTMLButtonElement>('button[role=combobox]');
        expect(trigger?.disabled).toBe(true);
        expect(new FormData(form).has('unit')).toBe(false);
        fixture.componentRef.setInput('unit', 'kg');
        fixture.componentRef.setInput('disabled', false);
        await fixture.whenStable();
        expect(trigger?.disabled).toBe(false);
        expect(trigger?.textContent?.trim()).toBe('kg');
        expect(new FormData(form).getAll('unit')).toEqual(['kg']);
    });

    it('rounds exact ties, checks carry overflow and never normalizes a partial number to zero', () => {
        expect(parseUiDecimal('000.123456789012345678')).toEqual({
            kind: 'valid',
            value: '0.123456789012345678',
        });
        expect(parseUiDecimal('000.')).toEqual({ kind: 'incomplete' });
        expect(parseUiDecimal('-0.005', { scale: 2, rounding: 'half-even' })).toEqual({
            kind: 'valid',
            value: '0.00',
        });
        expect(parseUiDecimal('-0.005', { scale: 2, rounding: 'half-up' })).toEqual({
            kind: 'valid',
            value: '-0.01',
        });
        expect(parseUiDecimal('999.95', { precision: 4, scale: 1, rounding: 'half-up' })).toEqual({
            kind: 'precision',
        });
        expect(parseUiDecimal('3.9', { scale: 0, rounding: 'truncate' })).toEqual({
            kind: 'valid',
            value: '3',
        });
        expect(parseUiDecimal('3.9', { scale: 0 })).toEqual({ kind: 'scale' });
        expect(parseUiDecimal('0.000000000000000002', { maximum: '0.000000000000000001' })).toEqual(
            { kind: 'maximum' },
        );
        expect(parseUiDecimal('-12.01', { minimum: '-12' })).toEqual({ kind: 'minimum' });
        expect(parseUiDecimal('1', { precision: 1, scale: 2 })).toEqual({ kind: 'configuration' });
    });

    it('retains incomplete edits across unit selection and omits invalid drafts from FormData', async () => {
        const fixture = TestBed.createComponent(DecimalHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = root.querySelector('form');
        const input = root.querySelector<HTMLInputElement>('input[type=text]');
        const unit = root.querySelector('select');
        if (!form || !input || !unit) throw new Error('Missing amount controls');
        edit(input, '0001.');
        input.dispatchEvent(new FocusEvent('blur'));
        unit.value = 'mg';
        unit.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(unit.value).toBe('mg');
        expect(input.value).toBe('0001.');
        expect(input.checkValidity()).toBe(false);
        expect(new FormData(form).has('mass')).toBe(false);
        edit(input, '0001.123456789012345678');
        await fixture.whenStable();
        expect(input.value).toBe('0001.123456789012345678');
        expect(new FormData(form).get('mass')).toBe('1.123456789012345678');
        input.dispatchEvent(new FocusEvent('blur'));
        fixture.componentInstance.locked.set(true);
        await fixture.whenStable();
        expect(input.value).toBe('0001.123456789012345678');
        expect(new FormData(form).get('mass')).toBe('1.123456789012345678');
        expect(input.readOnly).toBe(true);
        form.reset();
        await fixture.whenStable();
        expect(input.value).toBe('2');
        expect(unit.value).toBe('kg');
        expect(fixture.componentInstance.unit()).toBe('kg');
    });

    it('bridges CVA and Signal Forms without reflecting programmatic writes as user changes', async () => {
        const fixture = TestBed.createComponent(DecimalHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const [, field, ratio] = root.querySelectorAll<HTMLInputElement>('input[type=text]');
        const host = fixture.componentInstance;
        const changes: string[] = [];
        const subscription = host.control.valueChanges.subscribe((text) => changes.push(text));
        host.control.setValue('3.');
        await fixture.whenStable();
        expect(host.control.invalid).toBe(true);
        expect(changes).toEqual(['3.']);
        subscription.unsubscribe();
        host.control.setValue('3.745');
        await fixture.whenStable();
        expect(host.writes()).toBe(0);
        expect(field.value).toBe('3.745');
        expect(root.querySelector('label')?.htmlFor).toBe(field.id);
        field.dispatchEvent(new FocusEvent('blur'));
        edit(ratio, '000.123456789012345678');
        ratio.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(host.control.value).toBe('3.74');
        expect(host.control.touched).toBe(true);
        expect(host.data().ratio).toBe('0.123456789012345678');
        expect(host.fields.ratio().touched()).toBe(true);
        host.control.disable();
        await fixture.whenStable();
        expect(field.disabled).toBe(true);
    });
});

/**
 * The form commits only on blur. During editing the native validity and the committed control
 * may intentionally disagree, even after a dynamic constraint changes.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiDecimalFieldComponent, ReactiveFormsModule],
    template: `
        <ui-decimal-field [formControl]="control" [maximum]="maximum()" aria-label="Cost" />
    `,
})
class DeferredDecimalHost {
    readonly maximum = signal('9');
    readonly control = new FormControl('2', { nonNullable: true, updateOn: 'blur' });
}

it('validates committed values while preserving a rejected draft until blur', async () => {
    const fixture = TestBed.createComponent(DeferredDecimalHost);
    await fixture.whenStable();
    const host = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    const field = root.querySelector('input');
    if (!field) throw new Error('Missing decimal editor.');
    edit(field, '5.');
    host.maximum.set('4');
    await fixture.whenStable();
    expect(host.control.value).toBe('2');
    expect(field.checkValidity()).toBe(false);
    expect(host.control.valid).toBe(true);
    field.dispatchEvent(new FocusEvent('blur'));
    await fixture.whenStable();
    expect(host.control.errors?.['decimalReason']).toBe('incomplete');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    host.control.reset('3.');
    await fixture.whenStable();
    expect(host.control.untouched).toBe(true);
    expect(field.value).toBe('3.');
    expect(field.getAttribute('aria-invalid')).toBeNull();
});

it('preserves the final Signal Forms model when a native reset follows an external change', async () => {
    const fixture = TestBed.createComponent(DecimalHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const host = fixture.componentInstance;
    const ratio = root.querySelector<HTMLInputElement>('input[aria-label="Ratio"]');
    if (!ratio?.form) throw new Error('Missing ratio field.');
    host.data.set({ ratio: '7.5' });
    await fixture.whenStable();
    ratio.form.reset();
    await fixture.whenStable();
    expect(host.data().ratio).toBe('7.5');
    expect(ratio.value).toBe('7.5');
});

it('keeps an unavailable unit out of FormData until the host chooses a replacement', async () => {
    const fixture = TestBed.createComponent(DecimalHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const select = root.querySelector('select');
    if (!select?.form) throw new Error('Missing unit control.');
    fixture.componentInstance.unit.set('oz');
    await fixture.whenStable();
    expect(select.selectedIndex).toBe(-1);
    expect(new FormData(select.form).has('unit')).toBe(false);
    fixture.componentInstance.unit.set('mg');
    await fixture.whenStable();
    expect(new FormData(select.form).get('unit')).toBe('mg');
});

it('clears touched presentation on reactive reset without treating a regular write as reset', async () => {
    const fixture = TestBed.createComponent(DeferredDecimalHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const field = root.querySelector('input');
    if (!field) throw new Error('Missing decimal editor.');
    const control = fixture.componentInstance.control;
    field.dispatchEvent(new FocusEvent('blur'));
    control.setValue('4.');
    await fixture.whenStable();
    expect(field.getAttribute('aria-invalid')).toBe('true');
    control.reset('4.');
    await fixture.whenStable();
    expect(field.getAttribute('aria-invalid')).toBeNull();
});

it('retains an external decimal write that arrives during composition', async () => {
    const fixture = TestBed.createComponent(DecimalHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const field = root.querySelector('input');
    if (!field) throw new Error('Missing decimal editor.');
    field.dispatchEvent(new CompositionEvent('compositionstart'));
    fixture.componentInstance.mass.set('9.5');
    await fixture.whenStable();
    field.value = '888';
    field.dispatchEvent(new CompositionEvent('compositionend', { data: '888' }));
    await fixture.whenStable();
    expect(fixture.componentInstance.mass()).toBe('9.5');
    expect(field.value).toBe('9.5');
});

it('validates the current text as soon as a reactive control becomes enabled', async () => {
    const fixture = TestBed.createComponent(DeferredDecimalHost);
    await fixture.whenStable();
    const control = fixture.componentInstance.control;
    control.disable();
    control.setValue('5.');
    await fixture.whenStable();
    control.enable();
    await fixture.whenStable();
    expect(control.errors?.['decimalReason']).toBe('incomplete');
});

it('marks the initial unit in serialized markup even when it is the second option', async () => {
    const fixture = TestBed.createComponent(DecimalHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const selected = root.querySelector('option[selected]');
    expect(selected?.getAttribute('value')).toBe('kg');
});

/**
 * The field wrapper owns error presentation while the decimal control owns native validity.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        UiFormFieldComponent,
        UiFormControlDirective,
        UiFormItemComponent,
        UiDecimalFieldComponent,
        ReactiveFormsModule,
    ],
    template: `
        <ui-form-field validationTiming="submit" [submitted]="sent()">
            <ui-form-item>
                <ui-decimal-field uiFormControl [formControl]="control" aria-label="Cost" />
            </ui-form-item>
        </ui-form-field>
    `,
})
class TimedDecimalHost {
    readonly sent = signal(false);
    readonly control = new FormControl('2', { nonNullable: true });
}

it('defers decimal ARIA errors until the configured submission boundary', async () => {
    const fixture = TestBed.createComponent(TimedDecimalHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const field = root.querySelector('input');
    if (!field) throw new Error('Missing decimal editor.');
    edit(field, '1.');
    field.dispatchEvent(new FocusEvent('blur'));
    await fixture.whenStable();
    expect(field.checkValidity()).toBe(false);
    expect(field.getAttribute('aria-invalid')).toBeNull();
    fixture.componentInstance.sent.set(true);
    await fixture.whenStable();
    expect(field.getAttribute('aria-invalid')).toBe('true');
});

/**
 * An item without an Angular control still needs the standalone decimal validation policy.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiFormControlDirective, UiFormItemComponent, UiDecimalFieldComponent],
    template: `
        <ui-form-item><ui-decimal-field uiFormControl aria-label="Length" /></ui-form-item>
    `,
})
class NativeDecimalItemHost {}

it('shows native decimal errors after blur when the item has no forms validator', async () => {
    const fixture = TestBed.createComponent(NativeDecimalItemHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const field = root.querySelector('input');
    if (!field) throw new Error('Missing decimal editor.');
    edit(field, '2.');
    field.dispatchEvent(new FocusEvent('blur'));
    await fixture.whenStable();
    expect(field.getAttribute('aria-invalid')).toBe('true');
});

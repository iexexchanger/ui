import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiInputDirective,
    UiInputMaskDirective,
    UI_INPUT_MASKS,
    applyUiMask,
} from '@ui/components/input';

/**
 * The visible formatted input has no submission name. The hidden input supplies the raw value.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiInputMaskDirective, UiInputDirective],
    template: `
        <form>
            <input uiInput [uiInputMask]="phone" [(rawValue)]="raw" aria-label="Phone" />
            <input type="hidden" name="phone" [value]="raw()" />
        </form>
    `,
})
class MaskHost {
    readonly phone = UI_INPUT_MASKS.phone;
    readonly raw = signal('123');
}

it('supports identifiers, postal codes and partially completed groups', () => {
    expect(applyUiMask('AB-1234-0XYZ', UI_INPUT_MASKS.identifier).raw).toBe('AB12340XYZ');
    expect(applyUiMask('H3Y1K3', UI_INPUT_MASKS.postal).display).toBe('H3Y 1K3');
    expect(applyUiMask('123', UI_INPUT_MASKS.phone).display).toBe('(123');
});

it('preserves the raw value, caret and undo history across paste, separators and composition', async () => {
    const fixture = TestBed.createComponent(MaskHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const field = host.querySelector('input');
    if (!field || !field.form) throw new Error('Missing phone field');
    field.focus();
    field.setSelectionRange(4, 4);
    field.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertFromPaste' }));
    field.value = '(123) 456-7890';
    field.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste' }));
    await fixture.whenStable();
    expect(field.value).toBe('(123) 456-7890');
    expect(new FormData(field.form).get('phone')).toBe('1234567890');
    field.setSelectionRange(6, 6);
    field.dispatchEvent(new InputEvent('beforeinput', { inputType: 'deleteContentBackward' }));
    field.setRangeText('', 5, 6, 'end');
    field.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentBackward' }));
    await fixture.whenStable();
    expect(fixture.componentInstance.raw()).toBe('124567890');
    expect(field.selectionStart).toBe(3);
    field.dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, key: 'z' }));
    await fixture.whenStable();
    expect(field.selectionStart).toBe(6);
    expect(fixture.componentInstance.raw()).toBe('1234567890');
    field.dispatchEvent(new CompositionEvent('compositionstart'));
    field.value = '1234';
    field.dispatchEvent(new InputEvent('input', { isComposing: true }));
    await fixture.whenStable();
    expect(field.value).toBe('1234');
    expect(fixture.componentInstance.raw()).toBe('1234567890');
    field.dispatchEvent(new CompositionEvent('compositionend'));
    await fixture.whenStable();
    expect(fixture.componentInstance.raw()).toBe('1234');
    expect(field.value).toBe('(123) 4');
    field.form.reset();
    await fixture.whenStable();
    expect(fixture.componentInstance.raw()).toBe('123');
});

it('leaves an interrupted composition behind when the owner resets or replaces the draft', async () => {
    const fixture = TestBed.createComponent(MaskHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const field = host.querySelector('input');
    if (!field) throw new Error('Missing phone field.');
    field.dispatchEvent(new CompositionEvent('compositionstart'));
    field.value = '9876';
    fixture.componentInstance.raw.set('4321');
    await fixture.whenStable();
    field.dispatchEvent(new CompositionEvent('compositionend', { data: '6' }));
    await fixture.whenStable();
    expect(fixture.componentInstance.raw()).toBe('4321');
    expect(field.value).toBe('(432) 1');
});

it('exposes the initial masked display to server markup separately from the live value', async () => {
    const fixture = TestBed.createComponent(MaskHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const field = host.querySelector('input');
    if (!field) throw new Error('Missing phone input.');
    expect(field.getAttribute('value')).toBe('(123');
    fixture.componentInstance.raw.set('345');
    await fixture.whenStable();
    expect(field.value).toBe('(345');
    expect(field.defaultValue).toBe('(123');
});

/**
 * Angular supplies the initial raw value through the accessor before browser effects can run.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiInputMaskDirective, ReactiveFormsModule],
    template: `
        <input uiInputMask="##-##" [formControl]="code" aria-label="Code" />
    `,
})
class MaskFormHost {
    readonly code = new FormControl('1234', { nonNullable: true });
}

it('renders the initial reactive value and respects a later form reset', async () => {
    const fixture = TestBed.createComponent(MaskFormHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const field = host.querySelector('input');
    if (!field) throw new Error('Missing code input.');
    expect(field.getAttribute('value')).toBe('12-34');
    expect(fixture.componentInstance.code.pristine).toBe(true);
    field.value = '12-89';
    field.dispatchEvent(new InputEvent('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.code.value).toBe('1289');
    fixture.componentInstance.code.reset();
    await fixture.whenStable();
    expect(field.value).toBe('12-34');
});

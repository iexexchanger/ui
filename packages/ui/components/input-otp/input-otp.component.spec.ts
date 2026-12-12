import { TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form, pattern } from '@angular/forms/signals';

import {
    UI_INPUT_OTP_CONTEXT,
    UiInputOtpComponent,
    UiInputOtpSlotComponent,
} from '@ui/components/input-otp';
import type { UiInputOtpContext } from '@ui/components/input-otp';

@Component({
    imports: [UiInputOtpComponent, ReactiveFormsModule],
    template: `
        <ui-input-otp [formControl]="control" />
    `,
})
class ReactiveOtpHost {
    readonly control = new FormControl('123456', { nonNullable: true, updateOn: 'blur' });
}

@Component({
    imports: [UiInputOtpComponent, FormField],
    template: `
        <ui-input-otp [formField]="fields.otp" />
    `,
})
class SignalOtpHost {
    readonly data = signal({ otp: 'ABC123' });
    readonly fields = form(this.data, (path) => pattern(path.otp, /^[A-Z0-9]{6}$/));
}

@Component({
    imports: [UiInputOtpComponent, ReactiveFormsModule],
    template: `
        <form><ui-input-otp name="nativeOtp" [(value)]="value" /></form>
        <form><ui-input-otp [formControl]="control" /></form>
    `,
})
class NativeOtpHost {
    readonly value = signal('123456');
    readonly control = new FormControl('654321', { nonNullable: true });
}

afterEach(() => TestBed.resetTestingModule());

describe('UiInputOtpComponent', () => {
    it('keeps Unicode characters intact in slots, selection, and deletion with a custom pattern', async () => {
        const fixture = TestBed.createComponent(UiInputOtpComponent);
        fixture.componentRef.setInput('maxLength', 3);
        fixture.componentRef.setInput('pattern', null);
        fixture.componentRef.setInput('value', '😀A🤖');
        const completed = vi.fn();
        const completionSubscription = fixture.componentInstance.completed.subscribe(completed);
        try {
            await fixture.whenStable();
            const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
            expect(fixture.componentInstance.getCharAt(0)).toBe('😀');
            expect(fixture.componentInstance.getCharAt(2)).toBe('🤖');
            expect(completed).toHaveBeenCalledWith('😀A🤖');
            fixture.componentInstance.focusSlot(2);
            expect([input.selectionStart, input.selectionEnd]).toEqual([3, 5]);
            input.dispatchEvent(new KeyboardEvent('keydown', {key: '🦊', bubbles: true, cancelable: true}));
            expect(input.value).toBe('😀A🦊');
            expect(input.selectionStart).toBe(5);
            input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Backspace', bubbles: true, cancelable: true}));
            expect(input.value).toBe('😀A');
            fixture.componentInstance.focusSlot(0);
            input.setSelectionRange(0, 0);
            input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Delete', bubbles: true, cancelable: true}));
            expect(input.value).toBe('A');
        } finally {
            completionSubscription.unsubscribe();
        }
    });
    it('respects Shift selection, canceled paste, and legacy IME key codes', async () => {
        const fixture = TestBed.createComponent(UiInputOtpComponent);
        fixture.componentRef.setInput('value', '123456');
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        input.focus();
        input.setSelectionRange(2, 2);
        const shifted = new KeyboardEvent('keydown', {key: 'ArrowRight', shiftKey: true, bubbles: true, cancelable: true});
        input.dispatchEvent(shifted);
        expect(shifted.defaultPrevented).toBe(false);
        const ime = new KeyboardEvent('keydown', {key: '9', keyCode: 229, bubbles: true, cancelable: true});
        input.dispatchEvent(ime);
        expect(ime.defaultPrevented).toBe(false);
        const paste = new Event('paste', {bubbles: true, cancelable: true});
        Object.defineProperty(paste, 'clipboardData', {value: {getData: () => '99'}});
        paste.preventDefault();
        input.dispatchEvent(paste);
        expect(fixture.componentInstance.value()).toBe('123456');
    });
    it('syncs the model and DOM on native reset while preserving standalone FormControl ownership', async () => {
        const fixture = TestBed.createComponent(NativeOtpHost);
        await fixture.whenStable();
        const forms = Array.from(
            fixture.nativeElement.querySelectorAll('form'),
        ) as HTMLFormElement[];
        const input = forms[0]!.querySelector('input')!;
        input.value = '987654';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(new FormData(forms[0]!).get('nativeOtp')).toBe('987654');
        forms.forEach((formElement) => formElement.reset());
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('123456');
        expect(input.value).toBe('123456');
        expect(new FormData(forms[0]!).get('nativeOtp')).toBe('123456');
        expect(fixture.componentInstance.control.value).toBe('654321');
        expect(forms[1]!.querySelector('input')?.value).toBe('654321');
    });
    it('keeps the accessible native value in sync with the external model and actual slot selection', async () => {
        const fixture = TestBed.createComponent(UiInputOtpComponent);
        fixture.componentRef.setInput('value', '123456');
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        expect(input.value).toBe('123456');
        fixture.componentInstance.focusSlot(2);
        expect(input.selectionStart).toBe(2);
        expect(input.selectionEnd).toBe(3);
        input.dispatchEvent(
            new KeyboardEvent('keydown', { key: '9', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(input.value).toBe('129456');
        expect(fixture.componentInstance.value()).toBe('129456');
        expect(input.selectionStart).toBe(3);
    });

    it('replaces the entire value on autofill and allows clearing all characters on mobile', async () => {
        const fixture = TestBed.createComponent(UiInputOtpComponent);
        fixture.componentRef.setInput('value', '123');
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        const change = vi.fn();
        fixture.componentInstance.registerOnChange(change);
        input.value = '654321';
        input.setSelectionRange(6, 6);
        input.dispatchEvent(
            new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('654321');
        expect(input.value).toBe('654321');
        expect(change).toHaveBeenLastCalledWith('654321');
        input.value = '';
        input.dispatchEvent(
            new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('');
        expect(change).toHaveBeenLastCalledWith('');
    });

    it('replaces the selected range while preserving the remaining text during sequential input', async () => {
        const fixture = TestBed.createComponent(UiInputOtpComponent);
        fixture.componentRef.setInput('value', '123456');
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        input.focus();
        input.setSelectionRange(2, 4);
        for (const key of '98') {
            input.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
            );
        }
        await fixture.whenStable();
        expect(input.value).toBe('129856');
        expect(input.selectionStart).toBe(4);
        expect(input.selectionEnd).toBe(4);
        // A full OTP with no selection rejects extra characters and preserves the suffix.
        input.dispatchEvent(
            new KeyboardEvent('keydown', { key: '7', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(input.value).toBe('129856');
    });

    it('uses the native selection for paste and Delete and leaves Ctrl+A and IME to the browser', async () => {
        const fixture = TestBed.createComponent(UiInputOtpComponent);
        fixture.componentRef.setInput('value', '123456');
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        input.focus();
        input.setSelectionRange(0, 6);
        const paste = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(paste, 'clipboardData', { value: { getData: () => '98 76' } });
        input.dispatchEvent(paste);
        await fixture.whenStable();
        expect(input.value).toBe('9876');
        expect(fixture.componentInstance.value()).toBe('9876');
        input.setSelectionRange(1, 3);
        input.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(input.value).toBe('96');
        const selectAll = new KeyboardEvent('keydown', {
            key: 'a',
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
        });
        input.dispatchEvent(selectAll);
        expect(selectAll.defaultPrevented).toBe(false);
        const ime = new KeyboardEvent('keydown', {
            key: '9',
            isComposing: true,
            bubbles: true,
            cancelable: true,
        });
        input.dispatchEvent(ime);
        expect(ime.defaultPrevented).toBe(false);
        expect(fixture.componentInstance.value()).toBe('96');
    });

    it('commits subsequent CVA edits on blur and on return after reset with updateOn blur', async () => {
        const fixture = TestBed.createComponent(ReactiveOtpHost);
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        for (const code of ['654321', '987654']) {
            const previous = fixture.componentInstance.control.value;
            input.focus();
            input.value = code;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await fixture.whenStable();
            expect(fixture.componentInstance.control.value).toBe(previous);
            input.blur();
            await fixture.whenStable();
            expect(fixture.componentInstance.control.value).toBe(code);
        }
        fixture.componentInstance.control.reset('');
        await fixture.whenStable();
        expect(input.value).toBe('');
        expect(fixture.componentInstance.control.untouched).toBe(true);
        input.focus();
        input.blur();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.touched).toBe(true);
    });

    it('uses a Signal Forms pattern array to validate the full code and reports touched state', async () => {
        const fixture = TestBed.createComponent(SignalOtpHost);
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        expect(input.value).toBe('ABC123');
        expect(fixture.componentInstance.fields.otp().valid()).toBe(true);
        input.focus();
        input.value = 'AB';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.blur();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().otp).toBe('AB');
        expect(fixture.componentInstance.fields.otp().invalid()).toBe(true);
        expect(fixture.componentInstance.fields.otp().touched()).toBe(true);
    });
    it('uses one native tab stop and focuses it from the clickable area', async () => {
        const fixture = TestBed.createComponent(UiInputOtpComponent);
        await fixture.whenStable();

        const container = fixture.nativeElement.querySelector('[role="group"]') as HTMLElement;
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

        // Keep only the native input in the tab order. The visual container accepts pointer clicks
        // without creating another keyboard focus stop.
        expect(container.hasAttribute('tabindex')).toBe(false);
        expect(input.tabIndex).toBe(0);
        expect(container.classList.contains('cursor-text')).toBe(true);

        container.click();
        await fixture.whenStable();

        expect(document.activeElement).toBe(input);
    });

    it('uses a text cursor on every slot and forwards its index to the root input', async () => {
        const focusSlot = vi.fn();
        const context: UiInputOtpContext = {
            getValue: () => '',
            getMaxLength: () => 6,
            getCharAt: () => '',
            isSlotActive: (index) => index === 2,
            isSlotFilled: () => false,
            hasFakeCaret: (index) => index === 2,
            focusSlot,
            isDisabled: () => false,
            isInvalid: () => false,
        };

        TestBed.configureTestingModule({
            providers: [{ provide: UI_INPUT_OTP_CONTEXT, useValue: context }],
        });

        const fixture = TestBed.createComponent(UiInputOtpSlotComponent);
        fixture.componentRef.setInput('index', 2);
        await fixture.whenStable();
        const slot: HTMLElement = fixture.nativeElement;

        expect(slot.classList.contains('cursor-text')).toBe(true);
        expect(slot.classList.contains('ring-1')).toBe(true);
        expect(slot.classList.contains('shadow-xs')).toBe(false);

        slot.click();
        expect(focusSlot).toHaveBeenCalledOnce();
        expect(focusSlot).toHaveBeenCalledWith(2);
    });

    it('shows a disabled cursor and leaves focus unchanged when the input is disabled', async () => {
        const fixture = TestBed.createComponent(UiInputOtpComponent);
        fixture.componentRef.setInput('disabled', true);
        await fixture.whenStable();

        const container = fixture.nativeElement.querySelector('[role="group"]') as HTMLElement;
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

        expect(input.disabled).toBe(true);
        expect(container.classList.contains('cursor-not-allowed')).toBe(true);

        container.click();
        await fixture.whenStable();

        expect(document.activeElement).not.toBe(input);
    });
});

/**
 * Allow density changes without recreating the native field or losing its value.
 */
it('updates OTP size without changing the selected code', async () => {
    const fixture = TestBed.createComponent(UiInputOtpComponent);
    const host: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('value', '123');
    await fixture.whenStable();
    expect(host.getAttribute('data-size')).toBe('md');
    const field = host.querySelector('input');
    for (const size of ['sm', 'lg']) {
        fixture.componentRef.setInput('size', size);
        await fixture.whenStable();
        expect(host.getAttribute('data-size')).toBe(size);
        expect(host.querySelector('input')).toBe(field);
        expect(field?.value).toBe('123');
    }
});

import { Component, signal } from '@angular/core';
import type { InputSignalWithTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormField, applyWhen, form, maxLength } from '@angular/forms/signals';
import { expectTypeOf } from 'vitest';
import { UiInputOtpComponent } from '@ui/components/input-otp';

/**
 * Use the minimal supported Signal Forms setup under strict AOT. Angular passes undefined when the
 * maxLength rule is missing, even though the default length is six.
 */
@Component({
    imports: [FormField, UiInputOtpComponent],
    template: `
        <ui-input-otp [formField]="fields.otp" />
    `,
})
class SignalOtpContractHost {
    readonly data = signal({ otp: '123456' });
    readonly fields = form(this.data);
}

/**
 * Change the rule dynamically to switch metadata from a number back to undefined. Removing the
 * limit should restore default capacity without clearing the input.
 */
@Component({
    imports: [FormField, UiInputOtpComponent],
    template: `
        <ui-input-otp [formField]="fields.otp" />
    `,
})
class DynamicSignalOtpHost {
    readonly data = signal({ otp: '12' });
    readonly limited = signal(true);
    readonly fields = form(this.data, (path) => {
        applyWhen(
            path.otp,
            () => this.limited(),
            (limited) => maxLength(limited, 4),
        );
    });
}

describe('Input OTP typed Signal Forms API', () => {
    it('accepts optional maxLength metadata while keeping the public input numeric when read', () => {
        expectTypeOf<UiInputOtpComponent['maxLength']>().toExtend<
            InputSignalWithTransform<number, number | undefined>
        >();
    });

    it('keeps six slots and the native value when the form has no maxLength rule', async () => {
        const fixture = TestBed.createComponent(SignalOtpContractHost);
        await fixture.whenStable();
        const component: UiInputOtpComponent = fixture.debugElement.query(
            By.directive(UiInputOtpComponent),
        ).componentInstance;
        const input: HTMLInputElement | null = fixture.nativeElement.querySelector('input');
        expect(component.getMaxLength()).toBe(6);
        expect(component.maxLength()).toBe(6);
        expect(input?.value).toBe('123456');
        expect(fixture.componentInstance.data().otp).toBe('123456');
    });

    it('restores the default length after removing optional maxLength metadata', async () => {
        const fixture = TestBed.createComponent(DynamicSignalOtpHost);
        await fixture.whenStable();
        const component: UiInputOtpComponent = fixture.debugElement.query(
            By.directive(UiInputOtpComponent),
        ).componentInstance;
        expect(component.getMaxLength()).toBe(4);
        fixture.componentInstance.limited.set(false);
        await fixture.whenStable();
        expect(component.maxLength()).toBe(6);
        const input: HTMLInputElement | null = fixture.nativeElement.querySelector('input');
        if (!input) throw new Error('Missing native OTP field.');
        input.value = '123456';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.data().otp).toBe('123456');
    });
});

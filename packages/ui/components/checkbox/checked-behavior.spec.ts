import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiSwitchComponent } from '@ui/components/switch';

/**
 * Both fields use real CVAs. The form supplies the initial value even with defaultChecked=true.
 * Duplicate change events must neither dirty the form nor disrupt updateOn blur.
 */
@Component({
    imports: [ReactiveFormsModule, UiSwitchComponent, UiCheckboxComponent],
    template: `
        <form>
            <ui-checkbox defaultChecked [formControl]="checkbox" />
            <ui-switch defaultChecked [formControl]="toggle" />
        </form>
    `,
})
class CheckedControlHost {
    readonly checkbox = new FormControl(false, { nonNullable: true, updateOn: 'blur' });
    readonly toggle = new FormControl(false, { nonNullable: true, updateOn: 'blur' });
}

describe('Boolean field integration with forms', () => {
    it('retains the first pending CVA value until blur when the second toggle is canceled', async () => {
        const fixture = TestBed.createComponent(CheckedControlHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const checkbox = fixture.debugElement.query(By.directive(UiCheckboxComponent)).injector.get(UiCheckboxComponent);
        const toggle = fixture.debugElement.query(By.directive(UiSwitchComponent)).injector.get(UiSwitchComponent);

        for (const [tag, component, control] of [
            ['ui-checkbox', checkbox, fixture.componentInstance.checkbox],
            ['ui-switch', toggle, fixture.componentInstance.toggle],
        ] as const) {
            const input = root.querySelector<HTMLInputElement>(tag + ' input[type=checkbox]');
            if (!input) throw new Error('Missing native field for ' + tag);
            input.click();
            await fixture.whenStable();
            const cancel = component.checkedChangeDetails.subscribe((event) => event.cancel());
            input.click();
            await fixture.whenStable();
            expect(input.checked).toBe(true);
            expect(control.value).toBe(false);
            expect(control.pristine).toBe(true);
            input.dispatchEvent(new FocusEvent('blur'));
            await fixture.whenStable();
            expect(control.value).toBe(true);
            expect(control.touched).toBe(true);
            cancel.unsubscribe();
        }
    });

    it('sets native defaultChecked from the initial CVA value despite defaultChecked=true', async () => {
        const fixture = TestBed.createComponent(CheckedControlHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const fields = root.querySelectorAll<HTMLInputElement>('input[type=checkbox]');
        expect(Array.from(fields, (field) => field.defaultChecked)).toEqual([false, false]);
    });

    it.each([
        ['ui-checkbox', 'checkbox'],
        ['ui-switch', 'toggle'],
    ] as const)('ignores duplicate change events without a toggle in %s', async (selector, key) => {
        const fixture = TestBed.createComponent(CheckedControlHost);
        await fixture.whenStable();
        const control = fixture.componentInstance[key];
        const root: HTMLElement = fixture.nativeElement;
        const field = root.querySelector<HTMLInputElement>(selector + ' input[type=checkbox]');
        if (!field) {
            throw new Error('No native field matches ' + selector);
        }
        expect(field.checked).toBe(false);
        field.dispatchEvent(new Event('change', { bubbles: true }));
        field.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(control.pristine).toBe(true);
        expect(control.touched).toBe(true);
        field.click();
        await fixture.whenStable();
        expect(field.checked).toBe(true);
        expect(control.value).toBe(false);
        field.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(control.value).toBe(true);
        expect(control.dirty).toBe(true);
    });
});

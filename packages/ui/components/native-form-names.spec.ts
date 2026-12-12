import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, disabled, form } from '@angular/forms/signals';

import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiPasswordInputComponent } from '@ui/components/password-input';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import { UiSwitchComponent } from '@ui/components/switch';

/**
 * Submit composite controls with names owned by Signal Forms. Omit names from the template because
 * Angular forbids combining name with formField in AOT builds.
 */
@Component({
    imports: [FormField, UiPasswordInputComponent, UiCheckboxComponent, UiSwitchComponent,
        UiRadioGroupComponent, UiRadioGroupItemComponent],
    template: `
        <form>
            <ui-password-input [formField]="fields.password" />
            <ui-checkbox [formField]="fields.agreed" uncheckedValue="no" />
            <ui-switch [formField]="fields.enabled" uncheckedValue="off" />
            <ui-radio-group [formField]="fields.plan">
                <ui-radio-group-item value="basic" />
                <ui-radio-group-item value="premium" />
            </ui-radio-group>
        </form>
    `,
})
class SignalNativeNamesHost {
    readonly locked = signal(false);
    readonly data = signal({ password: 'secret', agreed: true, enabled: true, plan: 'premium' });
    readonly fields = form(this.data, (path) => {
        disabled(path.password, () => this.locked());
        disabled(path.agreed, () => this.locked());
        disabled(path.enabled, () => this.locked());
        disabled(path.plan, () => this.locked());
    });
}

/**
 * Control native names outside the forms adapter, including explicitly empty names. Use one input
 * change to rerender all four controls.
 */
@Component({
    imports: [UiPasswordInputComponent, UiCheckboxComponent, UiSwitchComponent,
        UiRadioGroupComponent, UiRadioGroupItemComponent],
    template: `
        <form>
            <ui-password-input [name]="name()" value="secret" />
            <ui-checkbox [name]="name()" [checked]="true" />
            <ui-switch [name]="name()" [checked]="true" />
            <ui-radio-group [name]="name()" value="premium">
                <ui-radio-group-item value="basic" />
                <ui-radio-group-item value="premium" />
            </ui-radio-group>
        </form>
    `,
})
class ExplicitNativeNamesHost {
    readonly name = signal('explicit');
}

/**
 * Find the native test form for FormData checks. Missing markup should fail the test rather than
 * appear as an empty submission.
 *
 * @param root Root element of the Angular fixture.
 * @returns The native form and its nested controls.
 */
function nativeForm(root: HTMLElement): HTMLFormElement {
    const result = root.querySelector('form');
    if (!result) {
        throw new Error('Missing native form for the field name check.');
    }
    return result;
}

describe('Composite control names in native submissions', () => {
    it('submits every control under its Signal Forms name', async () => {
        const fixture = TestBed.createComponent(SignalNativeNamesHost);
        await fixture.whenStable();
        const fields = fixture.componentInstance.fields;
        const data = new FormData(nativeForm(fixture.nativeElement));

        expect(data.get(fields.password().name())).toBe('secret');
        expect(data.get(fields.agreed().name())).toBe('on');
        expect(data.get(fields.enabled().name())).toBe('on');
        expect(data.get(fields.plan().name())).toBe('premium');
        expect([...data.keys()]).toHaveLength(4);
    });

    it('keeps the hidden unchecked value\'s name and excludes disabled fields', async () => {
        const fixture = TestBed.createComponent(SignalNativeNamesHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        host.data.set({ password: 'updated', agreed: false, enabled: false, plan: 'basic' });
        await fixture.whenStable();
        const formElement = nativeForm(fixture.nativeElement);
        const data = new FormData(formElement);

        expect(data.get(host.fields.password().name())).toBe('updated');
        expect(data.getAll(host.fields.agreed().name())).toEqual(['no']);
        expect(data.getAll(host.fields.enabled().name())).toEqual(['off']);
        expect(data.get(host.fields.plan().name())).toBe('basic');

        host.locked.set(true);
        await fixture.whenStable();
        expect([...new FormData(formElement)]).toEqual([]);
    });

    it('respects explicit name changes and clearing on standalone fields', async () => {
        const fixture = TestBed.createComponent(ExplicitNativeNamesHost);
        await fixture.whenStable();
        const formElement = nativeForm(fixture.nativeElement);
        expect(new FormData(formElement).getAll('explicit')).toEqual(['secret', 'on', 'on', 'premium']);

        fixture.componentInstance.name.set('changed');
        await fixture.whenStable();
        expect(new FormData(formElement).getAll('changed')).toEqual(['secret', 'on', 'on', 'premium']);
        expect(new FormData(formElement).has('explicit')).toBe(false);

        fixture.componentInstance.name.set('');
        await fixture.whenStable();
        const data = new FormData(formElement);
        expect(data.has('changed')).toBe(false);
        // Radio Group maintains a separate native group without a public name.
        expect([...data.values()]).toEqual(['premium']);
    });
});

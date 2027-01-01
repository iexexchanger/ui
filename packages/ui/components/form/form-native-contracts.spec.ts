import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import {
    UiAdaptiveFormComponent,
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormFieldComponent,
    UiFormItemComponent,
    UiFormLabelDirective,
    UiFormMessageComponent,
} from '@ui/components/form';
import { UiPasswordInputComponent } from '@ui/components/password-input';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import { UiSwitchComponent } from '@ui/components/switch';

/**
 * Exercise native constraints without Angular Forms. The same bindings should still disable fields
 * and validate the form after applying uiFormControl.
 */
@Component({
    imports: [UiFormItemComponent, UiFormControlDirective],
    template: `
        <form>
            <ui-form-item>
                <input uiFormControl name="input" [disabled]="locked()" [required]="mandatory()" />
            </ui-form-item>
            <ui-form-item>
                <textarea
                    uiFormControl
                    name="textarea"
                    [disabled]="locked()"
                    [required]="mandatory()"
                ></textarea>
            </ui-form-item>
            <ui-form-item>
                <select uiFormControl name="select" [disabled]="locked()" [required]="mandatory()">
                    <option value="">Выберите</option>
                </select>
            </ui-form-item>
            <ui-form-item>
                <button uiFormControl type="button" [disabled]="locked()">Действие</button>
            </ui-form-item>
        </form>
        <ui-form-item>
            <input id="static-constraints" uiFormControl disabled required />
        </ui-form-item>
    `,
})
class NativeConstraintsHost {
    readonly locked = signal(true);
    readonly mandatory = signal(true);
}

/**
 * Local metadata overrides must respect CVA and native fieldset state.
 */
@Component({
    imports: [ReactiveFormsModule, UiFormItemComponent, UiFormControlDirective],
    template: `
        <form>
            <ui-form-item>
                <input uiFormControl name="reactive" [formControl]="control" />
            </ui-form-item>
            <fieldset disabled>
                <ui-form-item>
                    <input uiFormControl name="fieldset" [disabled]="false" />
                </ui-form-item>
            </fieldset>
        </form>
    `,
})
class NativeReactiveConstraintsHost {
    readonly control = new FormControl({ value: 'saved', disabled: true }, { nonNullable: true });
}

/**
 * Dismiss external errors only after a cancelable control accepts a change. Native events must
 * still reach consumer handlers.
 */
@Component({
    imports: [
        UiFormFieldComponent,
        UiCheckboxComponent,
        UiSwitchComponent,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
    ],
    template: `
        <ui-form-field
            name="choice"
            error="Backend error"
            [errorRevision]="revision()"
            [autoDismissErrorOnInput]="autoDismiss()"
            (errorDismissed)="dismissed.push($event)"
            (input)="nativeInputs.push($event)"
            (change)="nativeChanges.push($event)"
        >
            @switch (kind()) {
                @case ('checkbox') {
                    <ui-checkbox
                        [(checked)]="checked"
                        (checkedChangeDetails)="cancel() ? $event.cancel() : null"
                    />
                }
                @case ('switch') {
                    <ui-switch
                        [(checked)]="checked"
                        (checkedChangeDetails)="cancel() ? $event.cancel() : null"
                    />
                }
                @case ('radio') {
                    <ui-radio-group
                        [(value)]="selected"
                        (valueChangeDetails)="cancel() ? $event.cancel() : null"
                    >
                        <ui-radio-group-item value="a" aria-label="Первый" />
                        <ui-radio-group-item value="b" aria-label="Второй" />
                    </ui-radio-group>
                }
                @case ('native') {
                    <input />
                }
            }
            <output>{{ checked() }}:{{ selected() }}</output>
        </ui-form-field>
    `,
})
class CancelableFieldHost {
    readonly kind = signal<'checkbox' | 'switch' | 'radio' | 'native'>('checkbox');
    readonly cancel = signal(true);
    readonly autoDismiss = signal(true);
    readonly checked = signal(false);
    readonly selected = signal<string | null>('a');
    readonly revision = signal(0);
    readonly dismissed: string[] = [];
    readonly nativeInputs: Event[] = [];
    readonly nativeChanges: Event[] = [];
}

/**
 * Link a same-name group to a dynamic or conditional form label. Preserve its additional explicit
 * ARIA name when the label disappears.
 */
@Component({
    imports: [
        UiFormItemComponent,
        UiFormLabelDirective,
        UiFormControlDirective,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
    ],
    template: `
        <span id="external-label">Дополнительное имя</span>
        <ui-form-item>
            @if (showLabel()) {
                <label uiFormLabel [id]="labelId()">Тариф</label>
            }
            <ui-radio-group
                uiFormControl
                id="plan-group"
                aria-labelledby="external-label"
                defaultValue="a"
            >
                <ui-radio-group-item value="a" aria-label="Первый тариф" />
            </ui-radio-group>
        </ui-form-item>
        <ui-form-item>
            <label uiFormLabel>Имя</label>
            <input uiFormControl />
        </ui-form-item>
    `,
})
class GroupLabelHost {
    readonly labelId = signal<string | null>(null);
    readonly showLabel = signal(true);
}

/**
 * Add the password's own hint to the form description and visible error.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        UiPasswordInputComponent,
        UiFormItemComponent,
        UiFormControlDirective,
        UiFormDescriptionComponent,
        UiFormMessageComponent,
    ],
    template: `
        <ui-form-item>
            <ui-password-input
                uiFormControl
                [formControl]="control"
                [aria-describedby]="ownDescription()"
            />
            <ui-form-description id="password-form-help">Подсказка формы</ui-form-description>
            <ui-form-message id="password-form-error" />
        </ui-form-item>
        <span id="password-own-help">Собственная подсказка</span>
    `,
})
class PasswordDescriptionHost {
    readonly control = new FormControl('', { nonNullable: true, validators: Validators.required });
    readonly ownDescription = signal<string | null>('password-own-help password-form-help');
}

/**
 * Find a required node in the rendered template and report missing markup.
 *
 * @param fixture Angular host fixture.
 * @param selector Selector for the native node.
 * @returns The matching element of the expected type.
 */
function nativeElement<T extends HTMLElement>(
    fixture: ComponentFixture<unknown>,
    selector: string,
): T {
    const element = (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
    if (!element) {
        throw new Error(`No form fixture element matches ${selector}.`);
    }
    return element;
}

/**
 * Access the current server error's accessible text through the adapter's public export.
 *
 * @param fixture Host with one ui-form-field.
 * @returns The field adapter instance.
 */
function fieldAdapter(fixture: ComponentFixture<CancelableFieldHost>): UiFormFieldComponent {
    const field: unknown = fixture.debugElement.children[0]?.componentInstance;
    if (!(field instanceof UiFormFieldComponent)) {
        throw new Error('Missing cancelable field adapter.');
    }
    return field;
}

describe('Form native constraints and accepted changes', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('preserves disabled and required on inputs, textareas, and selects, plus disabled on buttons', async () => {
        const fixture = TestBed.createComponent(NativeConstraintsHost);
        await fixture.whenStable();
        const form = nativeElement<HTMLFormElement>(fixture, 'form');
        const controls = form.querySelectorAll<
            HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement
        >('[uiFormControl]');
        expect([...controls].every((control) => control.disabled)).toBe(true);
        expect([...new FormData(form)]).toEqual([]);

        fixture.componentInstance.locked.set(false);
        await fixture.whenStable();
        expect([...controls].every((control) => !control.disabled)).toBe(true);
        expect(nativeElement<HTMLInputElement>(fixture, 'form input').required).toBe(true);
        expect(nativeElement<HTMLTextAreaElement>(fixture, 'textarea').required).toBe(true);
        expect(nativeElement<HTMLSelectElement>(fixture, 'select').required).toBe(true);
        expect(form.checkValidity()).toBe(false);

        fixture.componentInstance.mandatory.set(false);
        await fixture.whenStable();
        expect(form.checkValidity()).toBe(true);
        expect(
            nativeElement<HTMLInputElement>(fixture, 'form input').hasAttribute('aria-required'),
        ).toBe(false);
    });

    it('accepts static boolean attributes and retains CVA and fieldset disabled states', async () => {
        const staticFixture = TestBed.createComponent(NativeConstraintsHost);
        await staticFixture.whenStable();
        const staticInput = nativeElement<HTMLInputElement>(staticFixture, '#static-constraints');
        expect(staticInput.disabled && staticInput.required).toBe(true);
        expect(staticInput.getAttribute('aria-required')).toBe('true');
        expect(staticInput.getAttribute('data-disabled')).toBe('true');
        staticFixture.destroy();

        const fixture = TestBed.createComponent(NativeReactiveConstraintsHost);
        await fixture.whenStable();
        expect(nativeElement<HTMLInputElement>(fixture, '[name="reactive"]').disabled).toBe(true);
        expect(
            nativeElement<HTMLInputElement>(fixture, '[name="fieldset"]').matches(':disabled'),
        ).toBe(true);
        fixture.componentInstance.control.enable();
        await fixture.whenStable();
        expect(nativeElement<HTMLInputElement>(fixture, '[name="reactive"]').disabled).toBe(false);
        expect([...new FormData(nativeElement<HTMLFormElement>(fixture, 'form'))]).toEqual([
            ['reactive', 'saved'],
        ]);
    });

    it.each(['checkbox', 'switch', 'radio'] as const)(
        '%s preserves the server error on cancellation and dismisses it after an accepted change',
        async (kind) => {
            const fixture = TestBed.createComponent(CancelableFieldHost);
            fixture.componentInstance.kind.set(kind);
            await fixture.whenStable();
            const input = nativeElement<HTMLInputElement>(
                fixture,
                kind === 'radio' ? 'input[value="b"]' : 'input',
            );
            input.click();
            await fixture.whenStable();
            expect(fixture.componentInstance.checked()).toBe(false);
            expect(fixture.componentInstance.selected()).toBe('a');
            expect(fieldAdapter(fixture).getErrorOverride()).toBe('Backend error');
            expect(fixture.componentInstance.dismissed).toEqual([]);
            expect(fixture.componentInstance.nativeInputs).toHaveLength(1);
            expect(fixture.componentInstance.nativeChanges).toHaveLength(1);

            fixture.componentInstance.cancel.set(false);
            await fixture.whenStable();
            input.click();
            await fixture.whenStable();
            expect(fieldAdapter(fixture).getErrorOverride()).toBeNull();
            expect(fixture.componentInstance.dismissed).toEqual(['choice']);

            fixture.componentInstance.revision.set(1);
            fixture.componentInstance.checked.set(false);
            fixture.componentInstance.selected.set('a');
            await fixture.whenStable();
            expect(fieldAdapter(fixture).getErrorOverride()).toBe('Backend error');
            fixture.componentInstance.autoDismiss.set(false);
            await fixture.whenStable();
            input.click();
            await fixture.whenStable();
            expect(fieldAdapter(fixture).getErrorOverride()).toBe('Backend error');
        },
    );

    it('still dismisses errors automatically on regular native input', async () => {
        const fixture = TestBed.createComponent(CancelableFieldHost);
        fixture.componentInstance.kind.set('native');
        await fixture.whenStable();
        const input = nativeElement<HTMLInputElement>(fixture, 'input');
        input.value = 'corrected';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(fieldAdapter(fixture).getErrorOverride()).toBeNull();
        expect(fixture.componentInstance.dismissed).toEqual(['choice']);
        expect(fixture.componentInstance.nativeInputs).toHaveLength(1);
    });

    it('preserves the group ID and combines the group\'s ARIA name with the dynamic form label', async () => {
        const fixture = TestBed.createComponent(GroupLabelHost);
        await fixture.whenStable();
        const label = nativeElement<HTMLLabelElement>(fixture, 'label');
        const group = nativeElement<HTMLElement>(fixture, 'ui-radio-group');
        const generatedLabelId = label.id;
        expect(generatedLabelId).not.toBe('');
        expect(group.id).toBe('plan-group');
        expect(label.htmlFor).toBe(group.id);
        expect(group.getAttribute('aria-labelledby')?.split(' ')).toEqual([
            'external-label',
            generatedLabelId,
        ]);
        expect((fixture.nativeElement as HTMLElement).querySelectorAll('#plan-group')).toHaveLength(
            1,
        );

        fixture.componentInstance.labelId.set('updated-plan-label');
        await fixture.whenStable();
        expect(label.id).toBe('updated-plan-label');
        expect(group.getAttribute('aria-labelledby')).toBe('external-label updated-plan-label');
        fixture.componentInstance.showLabel.set(false);
        await fixture.whenStable();
        expect(group.getAttribute('aria-labelledby')).toBe('external-label');

        const nativeLabel = nativeElement<HTMLLabelElement>(fixture, 'label');
        const input = nativeElement<HTMLInputElement>(fixture, 'ui-form-item > input');
        expect(nativeLabel.htmlFor).toBe(input.id);
        expect(nativeLabel.control).toBe(input);
    });

    it('combines password descriptions with the form description and current error without duplicates', async () => {
        const fixture = TestBed.createComponent(PasswordDescriptionHost);
        fixture.componentInstance.control.markAsTouched();
        await fixture.whenStable();
        const input = nativeElement<HTMLInputElement>(fixture, 'input');
        expect(input.getAttribute('aria-describedby')?.split(' ')).toEqual([
            'password-own-help',
            'password-form-help',
            'password-form-error',
        ]);
        fixture.componentInstance.ownDescription.set(null);
        fixture.componentInstance.control.setValue('correct-secret');
        await fixture.whenStable();
        expect(input.getAttribute('aria-describedby')).toBe('password-form-help');
    });
});

/**
 * Use a real form and plain inputs so the native validity state drives progress.
 * A translated label can change direction independently of the page.
 */
@Component({
    imports: [UiAdaptiveFormComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form uiAdaptiveForm [remainingLabel]="label()">
            <input name="city" required value="Oslo" />
            <input name="street" required />
        </form>
    `,
})
class TranslatedProgressHost {
    readonly label = signal('الحقول المطلوب إدخالها');
}

/**
 * Protect the numeric run from a preceding right-to-left label. The English default
 * should still yield the same plain text as before.
 */
it('isolates the fraction after a right-to-left label and updates it on edits', async () => {
    const fixture = TestBed.createComponent(TranslatedProgressHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const output = root.querySelector('output');
    expect(output?.textContent).toBe('الحقول المطلوب إدخالها \u20661 / 2\u2069');
    const street = root.querySelector<HTMLInputElement>('[name=street]');
    if (!street) throw new Error('The street field is missing.');
    street.value = 'Elm';
    street.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(output?.textContent).toBe('الحقول المطلوب إدخالها \u20660 / 2\u2069');
    fixture.componentInstance.label.set('Required fields left');
    await fixture.whenStable();
    expect(output?.textContent).toBe('Required fields left 0 / 2');
});

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiFormComponent,
    UiFormErrorSummaryComponent,
    UiFormErrors,
    UiFormControlComponent,
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormFieldComponent,
    UiFormItemComponent,
    UiFormLabelDirective,
    UiFormMessageComponent,
} from '@ui/components/form';
import { UiButtonComponent } from '@ui/components/button';
import { UI_INPUT_MASKS, UiInputMaskDirective, UiInputDirective } from '@ui/components/input';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Demonstrates a static bridge and a local submission with a summary that reveals its target
 * inside closed details. Only the masked control's raw characters are validated.
 */
@Component({
    selector: 'iex-form-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiFormComponent,
        UiFormErrorSummaryComponent,
        UiButtonComponent,
        UiInputMaskDirective,
        UiFormFieldComponent,
        UiFormItemComponent,
        UiFormLabelDirective,
        UiFormControlComponent,
        UiInputDirective,
        UiFormControlDirective,
        UiFormDescriptionComponent,
        UiFormMessageComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Form"
            description="Show a support email field with help text and a validation error supplied by the form."
            packageName="@ui/components/form"
        >
            <ui-form [submitted]="true">
                <ui-form-field
                    name="support_email"
                    [invalid]="true"
                    [required]="true"
                    error="Email domain is not allowed."
                >
                    <ui-form-item>
                        <label uiFormLabel for="support-email">Support email</label>
                        <ui-form-control>
                            <input
                                id="support-email"
                                uiInput
                                uiFormControl
                                value="operator@example.local"
                            />
                        </ui-form-control>
                        <ui-form-description>Visible in public support pages.</ui-form-description>
                        <ui-form-message />
                    </ui-form-item>
                </ui-form-field>
            </ui-form>
            <form class="mt-6 grid min-w-0 gap-3 text-sm" (submit)="submit($event)">
                <ui-form-error-summary
                    heading="Check your entry"
                    [submitted]="errors.submitted()"
                    [issues]="errors.issues()"
                />
                <details open>
                    <summary class="mb-2">Delivery address</summary>
                    <ui-form-field
                        name="postal"
                        [error]="errors.error('postal')"
                        [errorRevision]="errors.revision()"
                    >
                        <ui-form-item>
                            <label uiFormLabel for="demo-postal">Canadian postal code</label>
                            <input
                                uiInput
                                uiFormControl
                                id="demo-postal"
                                [uiInputMask]="mask"
                                [rawValue]="postal()"
                                (rawValueChange)="edit($event)"
                                placeholder="A1A 1A1"
                            />
                            <input type="hidden" name="postal" [value]="postal()" />
                            <ui-form-message />
                        </ui-form-item>
                    </ui-form-field>
                </details>
                <button uiButton type="submit">Check format</button>
                @if (accepted()) {
                    <p role="status">Submitted code: {{ postal() }}</p>
                }
            </form>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormDetailedExamplesComponent {
    protected readonly postal = signal('');
    protected readonly accepted = signal(false);
    protected readonly mask = UI_INPUT_MASKS.postal;
    protected readonly errors = new UiFormErrors([
        { path: 'postal', label: 'Postal code', id: 'demo-postal' },
    ]);

    /**
     * Invalidate any pending response before saving the edited characters.
     */
    protected edit(value: string): void {
        this.errors.edit('postal');
        this.postal.set(value);
        this.accepted.set(false);
    }

    /**
     * Simulates a response locally. A production caller captures the revision before its request.
     */
    protected submit(event: Event): void {
        event.preventDefault();
        const revision = this.errors.begin();
        this.accepted.set(this.postal().length === 6);
        if (!this.accepted()) {
            this.errors.accept(revision, [{ path: 'postal', message: 'Use all six characters.' }]);
        }
    }
}

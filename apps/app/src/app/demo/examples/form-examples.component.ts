import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiFormComponent,
    UiFormControlComponent,
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormFieldComponent,
    UiFormItemComponent,
    UiFormLabelDirective,
    UiFormMessageComponent,
} from '@ui/components/form';
import { UiInputDirective } from '@ui/components/input';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Form examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-form-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiFormComponent,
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
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormDetailedExamplesComponent {}

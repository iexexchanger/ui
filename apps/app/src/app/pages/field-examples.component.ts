import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField, email, form, minLength, required, submit } from '@angular/forms/signals';

import { UiButtonComponent } from '@ui/components/button';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import {
    UiFieldComponent,
    UiFieldContentComponent,
    UiFieldDescriptionComponent,
    UiFieldErrorComponent,
    UiFieldGroupComponent,
    UiFieldLabelDirective,
    UiFieldLegendDirective,
    UiFieldSeparatorComponent,
    UiFieldSetDirective,
    UiFieldTitleComponent,
} from '@ui/components/field';
import { UiInputDirective } from '@ui/components/input';
import { UiFormControlDirective, UiFormItemComponent } from '@ui/components/form';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiTextareaDirective } from '@ui/components/textarea';

/**
 * Typed model for the local Signal Forms example. Boolean settings retain their native type.
 */
interface ProfileData {
    name: string;
    email: string;
    consent: boolean;
    news: boolean;
}

/**
 * Shows how to compose Field and connect it to Angular forms.
 *
 * Values and validation results stay on the page. Fields expose errors through explicit ARIA
 * relationships after interaction or a submit attempt.
 */
@Component({
    selector: 'iex-field-examples',
    imports: [
        ReactiveFormsModule,
        FormField,
        UiButtonComponent,
        UiCheckboxComponent,
        UiFieldComponent,
        UiFieldContentComponent,
        UiFieldDescriptionComponent,
        UiFieldErrorComponent,
        UiFieldGroupComponent,
        UiFieldLabelDirective,
        UiFieldLegendDirective,
        UiFieldSeparatorComponent,
        UiFieldSetDirective,
        UiFieldTitleComponent,
        UiInputDirective,
        UiFormControlDirective,
        UiFormItemComponent,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiSwitchComponent,
        UiTextareaDirective,
    ],
    template: `
        <div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section class="space-y-4" data-example="field-signal-form">
                    <h3 class="text-sm font-medium">Signal Forms: profile</h3>
                    <form novalidate (submit)="saveProfile($event)">
                        <fieldset uiFieldSet>
                            <legend uiFieldLegend>Profile</legend>
                            <ui-field-description>
                                Contact details for notifications and documents.
                            </ui-field-description>
                            <ui-field-group>
                                <ui-form-item>
                                    <ui-field [invalid]="nameError()">
                                        <label uiFieldLabel for="field-profile-name">Name</label>
                                        <input
                                            uiInput
                                            uiFormControl
                                            id="field-profile-name"
                                            [formField]="profile.name"
                                            autocomplete="name"
                                            [describedBy]="
                                                nameError()
                                                    ? 'field-name-hint field-name-error'
                                                    : 'field-name-hint'
                                            "
                                        />
                                        <ui-field-description id="field-name-hint">
                                            At least three characters.
                                        </ui-field-description>
                                        @if (nameError()) {
                                            <ui-field-error
                                                id="field-name-error"
                                                [errors]="profile.name().errors()"
                                            />
                                        }
                                    </ui-field>
                                </ui-form-item>
                                <ui-form-item>
                                    <ui-field [invalid]="emailError()">
                                        <label uiFieldLabel for="field-profile-email">Email</label>
                                        <input
                                            uiInput
                                            uiFormControl
                                            id="field-profile-email"
                                            type="email"
                                            [formField]="profile.email"
                                            autocomplete="email"
                                            [describedBy]="
                                                emailError() ? 'field-email-error' : null
                                            "
                                        />
                                        @if (emailError()) {
                                            <ui-field-error
                                                id="field-email-error"
                                                [errors]="profile.email().errors()"
                                            />
                                        }
                                    </ui-field>
                                </ui-form-item>
                                <ui-form-item>
                                    <ui-field orientation="horizontal" [invalid]="consentError()">
                                        <ui-checkbox
                                            uiFormControl
                                            id="field-profile-consent"
                                            [formField]="profile.consent"
                                            [describedBy]="
                                                consentError() ? 'field-consent-error' : null
                                            "
                                        />
                                        <ui-field-content>
                                            <label uiFieldLabel for="field-profile-consent">
                                                I accept the terms
                                            </label>
                                            @if (consentError()) {
                                                <ui-field-error
                                                    id="field-consent-error"
                                                    [errors]="profile.consent().errors()"
                                                />
                                            }
                                        </ui-field-content>
                                    </ui-field>
                                </ui-form-item>
                                <ui-field orientation="horizontal" class="pe-3">
                                    <label uiFieldLabel for="field-profile-news">
                                        Receive newsletters
                                    </label>
                                    <ui-switch id="field-profile-news" [formField]="profile.news" />
                                </ui-field>
                                <ui-field orientation="horizontal" class="flex-wrap">
                                    <button
                                        uiButton
                                        type="submit"
                                        [disabled]="profile().submitting()"
                                    >
                                        Save profile
                                    </button>
                                    <button uiButton variant="outline" (click)="resetProfile()">
                                        Reset profile
                                    </button>
                                </ui-field>
                            </ui-field-group>
                        </fieldset>
                    </form>
                </section>

                <section class="space-y-4" data-example="field-inputs">
                    <h3 class="text-sm font-medium">Input and Textarea</h3>
                    <ui-field-group>
                        <ui-field>
                            <label uiFieldLabel for="field-username">Username</label>
                            <input
                                uiInput
                                id="field-username"
                                value="iex-user"
                                aria-describedby="field-username-hint"
                            />
                            <ui-field-description id="field-username-hint">
                                A unique username for your account.
                            </ui-field-description>
                        </ui-field>
                        <ui-field>
                            <label uiFieldLabel for="field-password">Password</label>
                            <ui-field-description id="field-password-hint">
                                Use at least eight characters.
                            </ui-field-description>
                            <input
                                uiInput
                                id="field-password"
                                type="password"
                                autocomplete="new-password"
                                aria-describedby="field-password-hint"
                            />
                        </ui-field>
                        <ui-field>
                            <label uiFieldLabel for="field-feedback">Feedback</label>
                            <textarea
                                uiTextarea
                                id="field-feedback"
                                rows="3"
                                aria-describedby="field-feedback-hint"
                            ></textarea>
                            <ui-field-description id="field-feedback-hint">
                                Tell us what we can improve.
                            </ui-field-description>
                        </ui-field>
                    </ui-field-group>
                </section>

                <section class="space-y-4" data-example="field-select-range">
                    <h3 class="text-sm font-medium">Select and range</h3>
                    <ui-field-group>
                        <ui-field>
                            <label uiFieldLabel for="field-department">Department</label>
                            <ui-select defaultValue="support">
                                <ui-select-trigger
                                    id="field-department"
                                    aria-describedby="field-department-hint"
                                >
                                    <ui-select-value placeholder="Choose a department" />
                                </ui-select-trigger>
                                <ui-select-content>
                                    <ui-select-item value="support">Support</ui-select-item>
                                    <ui-select-item value="development">Development</ui-select-item>
                                    <ui-select-item value="finance">Finance</ui-select-item>
                                </ui-select-content>
                            </ui-select>
                            <ui-field-description id="field-department-hint">
                                Your primary workspace.
                            </ui-field-description>
                        </ui-field>
                        <ui-field>
                            <ui-field-title id="field-budget-title">Budget</ui-field-title>
                            <ui-field-description id="field-budget-hint">
                                Choose a value from 0 to 100.
                            </ui-field-description>
                            <input
                                #budgetInput
                                type="range"
                                min="0"
                                max="100"
                                [value]="budget()"
                                (input)="updateBudget(budgetInput)"
                                aria-labelledby="field-budget-title"
                                aria-describedby="field-budget-hint"
                                class="w-full accent-primary pointer-coarse:min-h-11"
                            />
                            <output class="text-sm tabular-nums">{{ budget() }}</output>
                        </ui-field>
                    </ui-field-group>
                </section>

                <section class="space-y-4" data-example="field-fieldset">
                    <fieldset uiFieldSet>
                        <legend uiFieldLegend>Delivery address</legend>
                        <ui-field-description>
                            Enter the address for your order.
                        </ui-field-description>
                        <ui-field-group>
                            <ui-field>
                                <label uiFieldLabel for="field-street">Street and building</label>
                                <input uiInput id="field-street" autocomplete="street-address" />
                            </ui-field>
                            <div class="grid min-w-0 gap-4 sm:grid-cols-2">
                                <ui-field>
                                    <label uiFieldLabel for="field-city">City</label>
                                    <input uiInput id="field-city" autocomplete="address-level2" />
                                </ui-field>
                                <ui-field>
                                    <label uiFieldLabel for="field-postal">Postal code</label>
                                    <input uiInput id="field-postal" autocomplete="postal-code" />
                                </ui-field>
                            </div>
                        </ui-field-group>
                    </fieldset>
                </section>

                <section class="space-y-4" data-example="field-choice-cards">
                    <fieldset uiFieldSet>
                        <legend id="field-plan-title" uiFieldLegend>Payment method</legend>
                        <ui-field-description id="field-plan-hint">
                            Choose your preferred billing cycle.
                        </ui-field-description>
                        <ui-radio-group
                            defaultValue="monthly"
                            aria-labelledby="field-plan-title"
                            aria-describedby="field-plan-hint"
                        >
                            @for (plan of plans; track plan.value) {
                                <label
                                    uiFieldLabel
                                    [for]="'field-plan-' + plan.value"
                                    class="cursor-pointer"
                                >
                                    <ui-field orientation="horizontal">
                                        <ui-field-content>
                                            <ui-field-title [id]="'field-plan-title-' + plan.value">
                                                {{ plan.title }}
                                            </ui-field-title>
                                            <ui-field-description
                                                [id]="'field-plan-description-' + plan.value"
                                            >
                                                {{ plan.description }}
                                            </ui-field-description>
                                        </ui-field-content>
                                        <ui-radio-group-item
                                            [id]="'field-plan-' + plan.value"
                                            [value]="plan.value"
                                            [aria-labelledby]="'field-plan-title-' + plan.value"
                                            [aria-describedby]="
                                                'field-plan-description-' + plan.value
                                            "
                                        />
                                    </ui-field>
                                </label>
                            }
                        </ui-radio-group>
                    </fieldset>
                </section>

                <section class="space-y-4" data-example="field-group-separator">
                    <h3 class="text-sm font-medium">Groups and separators</h3>
                    <ui-field-group>
                        <fieldset uiFieldSet>
                            <legend uiFieldLegend variant="label">Replies</legend>
                            <ui-field-description>
                                Notify me when the result is ready.
                            </ui-field-description>
                            <ui-field orientation="horizontal">
                                <ui-checkbox id="field-response-push" defaultChecked />
                                <label uiFieldLabel for="field-response-push">
                                    Push notifications
                                </label>
                            </ui-field>
                        </fieldset>
                        <ui-field-separator />
                        <fieldset uiFieldSet>
                            <legend uiFieldLegend variant="label">Tasks</legend>
                            <ui-field-description>
                                Choose how you want to receive updates.
                            </ui-field-description>
                            <ui-field orientation="horizontal">
                                <ui-checkbox id="field-task-email" />
                                <label uiFieldLabel for="field-task-email">
                                    Email notifications
                                </label>
                            </ui-field>
                        </fieldset>
                        <ui-field-separator>
                            @if (separatorLabel()) {
                                Additional options
                            }
                        </ui-field-separator>
                        <button
                            uiButton
                            variant="outline"
                            (click)="separatorLabel.set(!separatorLabel())"
                        >
                            Separator label
                        </button>
                    </ui-field-group>
                </section>

                <section class="space-y-4 md:col-span-2" data-example="field-responsive">
                    <h3 class="text-sm font-medium">Responsive layout</h3>
                    <div class="max-w-3xl rounded-lg border p-4">
                        <ui-field-group>
                            <ui-field orientation="responsive">
                                <ui-field-content>
                                    <label uiFieldLabel for="field-responsive-name">
                                        Full name
                                    </label>
                                    <ui-field-description id="field-responsive-hint">
                                        The label moves above the input in a narrow container.
                                    </ui-field-description>
                                </ui-field-content>
                                <input
                                    uiInput
                                    id="field-responsive-name"
                                    value="Ivan Petrov"
                                    aria-describedby="field-responsive-hint"
                                    class="@md/field-group:max-w-xs"
                                />
                            </ui-field>
                        </ui-field-group>
                    </div>
                </section>

                <section class="space-y-4" data-example="field-errors">
                    <h3 class="text-sm font-medium">Errors and FormControl</h3>
                    <ui-field [invalid]="amount.invalid && amount.touched">
                        <label uiFieldLabel for="field-amount">Amount</label>
                        <input
                            uiInput
                            id="field-amount"
                            type="number"
                            [formControl]="amount"
                            [invalid]="amount.invalid && amount.touched"
                            [attr.aria-describedby]="
                                amount.invalid && amount.touched ? 'field-amount-error' : null
                            "
                        />
                        @if (amount.invalid && amount.touched) {
                            <ui-field-error id="field-amount-error">
                                The amount must be at least 10.
                            </ui-field-error>
                        }
                    </ui-field>
                    <button uiButton variant="outline" (click)="amount.markAsTouched()">
                        Validate amount
                    </button>
                    <ui-field data-invalid>
                        <ui-field-title>Message list</ui-field-title>
                        <ui-field-error [errors]="sampleErrors" />
                    </ui-field>
                    <ui-field-error [errors]="['Fallback message']">
                        @if (customError()) {
                            Custom error message
                        }
                    </ui-field-error>
                    <button uiButton variant="outline" (click)="customError.set(!customError())">
                        Edit message
                    </button>
                </section>

                <section class="space-y-4" dir="rtl" data-example="field-rtl">
                    <fieldset uiFieldSet>
                        <legend uiFieldLegend>الملف الشخصي</legend>
                        <ui-field-description>معلومات الاتصال الخاصة بك.</ui-field-description>
                        <ui-field-group>
                            <ui-field>
                                <label uiFieldLabel for="field-rtl-name">الاسم الكامل</label>
                                <input
                                    uiInput
                                    id="field-rtl-name"
                                    aria-describedby="field-rtl-hint"
                                />
                                <ui-field-description id="field-rtl-hint">
                                    أدخل الاسم كما يظهر في مستنداتك.
                                </ui-field-description>
                            </ui-field>
                            <ui-field orientation="horizontal">
                                <label uiFieldLabel for="field-rtl-switch">تفعيل الإشعارات</label>
                                <ui-switch id="field-rtl-switch" defaultChecked />
                            </ui-field>
                        </ui-field-group>
                    </fieldset>
                </section>
            </div>
            <div class="mt-8 flex flex-wrap items-center gap-3">
                <button
                    uiButton
                    variant="outline"
                    [attr.aria-pressed]="dark()"
                    (click)="dark.set(!dark())"
                >
                    Dark Field theme
                </button>
                <p class="min-w-0 text-sm text-muted-foreground" role="status">{{ status() }}</p>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldExamplesComponent {
    protected readonly dark = signal(false);
    protected readonly budget = signal(50);
    protected readonly separatorLabel = signal(true);
    protected readonly customError = signal(true);
    protected readonly status = signal('Changes are saved only within this demo.');
    protected readonly amount = new FormControl(0, {
        nonNullable: true,
        validators: [Validators.required, Validators.min(10)],
    });
    protected readonly model = signal<ProfileData>({
        name: '',
        email: '',
        consent: false,
        news: true,
    });
    protected readonly profile = form(this.model, (path) => {
        required(path.name, { message: 'Enter your name.' });
        minLength(path.name, 3, { message: 'Your name must contain at least three characters.' });
        required(path.email, { message: 'Enter your email.' });
        email(path.email, { message: 'Enter a valid email address.' });
        required(path.consent, { message: 'Confirm that you accept the terms.' });
    });

    /**
     * Shows errors only for touched fields. Submitting marks all fields as touched before
     * validating the form.
     */
    protected readonly nameError = computed(
        () => this.profile.name().invalid() && this.profile.name().touched(),
    );
    protected readonly emailError = computed(
        () => this.profile.email().invalid() && this.profile.email().touched(),
    );
    protected readonly consentError = computed(
        () => this.profile.consent().invalid() && this.profile.consent().touched(),
    );
    protected readonly sampleErrors = [
        { message: 'Check the details you entered.' },
        { message: 'Check the details you entered.' },
        { message: 'Check the highlighted fields.' },
        undefined,
    ] as const;
    protected readonly plans = [
        { value: 'monthly', title: 'Monthly', description: 'Pay for each month of use.' },
        {
            value: 'yearly',
            title: 'Yearly',
            description: 'One annual payment at a discounted rate.',
        },
    ] as const;

    /**
     * Uses the Signal Forms submission flow to validate and focus errors. Only a valid model
     * triggers the local action.
     */
    protected async saveProfile(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        await submit(this.profile, {
            action: async () => {
                this.status.set(
                    `Profile for ${this.model().name} validated. Email: ${this.model().email}.`,
                );
            },
            onInvalid: () => this.focusFirstInvalidField(),
        });
    }

    /**
     * Focuses the first invalid field in profile order. The registered Signal Forms control
     * works for both native inputs and composite Checkbox controls without an ID lookup.
     */
    private focusFirstInvalidField(): void {
        const fields = [this.profile.name, this.profile.email, this.profile.consent];
        const firstInvalid = fields.find((field) => field().invalid() && !field().disabled());
        firstInvalid?.().focusBoundControl();
    }

    /**
     * Resets the model and form metadata in one call. Checkbox and Switch receive their initial
     * values through formField.
     */
    protected resetProfile(): void {
        this.profile().reset({ name: '', email: '', consent: false, news: true });
        this.status.set('Profile reset.');
    }

    /**
     * Reads a typed native range input directly and keeps invalid numbers out of the demo
     * model.
     */
    protected updateBudget(input: HTMLInputElement): void {
        if (Number.isFinite(input.valueAsNumber)) {
            this.budget.set(input.valueAsNumber);
        }
    }
}

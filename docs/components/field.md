# Field

Connect a control to its label, help text, and validation message.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add field` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add field` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add field` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add field` | `bun install` |

Import from `@ui/components/field`.

## Anatomy

- `ui-field` → [`UiFieldComponent`](../../packages/ui/components/field/field.component.ts)
- `ui-field-content` → [`UiFieldContentComponent`](../../packages/ui/components/field/field-content.component.ts)
- `ui-field-group` → [`UiFieldGroupComponent`](../../packages/ui/components/field/field-group.component.ts)
- `fieldset[uiFieldSet]` → [`UiFieldSetDirective`](../../packages/ui/components/field/field-set.directive.ts)
- `legend[uiFieldLegend]` → [`UiFieldLegendDirective`](../../packages/ui/components/field/field-legend.directive.ts)
- `label[uiFieldLabel]` → [`UiFieldLabelDirective`](../../packages/ui/components/field/field-label.directive.ts)
- `ui-field-title` → [`UiFieldTitleComponent`](../../packages/ui/components/field/field-title.component.ts)
- `ui-field-description` → [`UiFieldDescriptionComponent`](../../packages/ui/components/field/field-description.component.ts)
- `ui-field-separator` → [`UiFieldSeparatorComponent`](../../packages/ui/components/field/field-separator.component.ts)
- `ui-field-error` → [`UiFieldErrorComponent`](../../packages/ui/components/field/field-error.component.ts)

## API

### UiFieldComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| orientation | input | import("@angular/core").InputSignal&lt;UiFieldOrientation&gt; | Selects vertical, horizontal, or responsive layout. The 28 rem breakpoint uses FieldGroup width independently of the browser viewport. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Styles an invalid group. Also set `aria-invalid` on the control so assistive technology announces the error on focus. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Styles unavailable labels. Disable actual controls through the form or a native fieldset. |
| data-invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Accepts Field's `data-invalid` convention. A bare attribute means true and `"false"` means false. |
| data-disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Accepts `data-disabled` as a styling flag without changing the nested control's availability. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes that override the default layout. |

### UiFieldContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional content classes that override the default column styling. |

### UiFieldGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Overrides group spacing, width, and other layout properties. |

### UiFieldSetDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional fieldset classes that preserve native attributes. |

### UiFieldLegendDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiFieldLegendVariant&gt; | Changes the title size while retaining the native legend. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for the group title. |

### UiFieldLabelDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional label classes override the defaults. Set the nested Field's padding to adjust card content spacing. |

### UiFieldTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional title classes that override the defaults. |

### UiFieldDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional description styles, including custom spacing. |

### UiFieldSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for positioning the separator inside FieldGroup. |

### UiFieldErrorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| errors | input | import("@angular/core").InputSignal&lt;readonly UiFieldErrorLike[] \| null&gt; | Accepts strings and objects with a `message` property, including Signal Forms errors. Skips blanks and duplicates. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional message container styles. Empty containers remain hidden and add no spacing. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/field-examples.component.ts) for imports, state, and event handlers.

```html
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
                                    [describedBy]="emailError() ? 'field-email-error' : null"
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
                                    [describedBy]="consentError() ? 'field-consent-error' : null"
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
                            <label uiFieldLabel for="field-profile-news">Receive newsletters</label>
                            <ui-switch id="field-profile-news" [formField]="profile.news" />
                        </ui-field>
                        <ui-field orientation="horizontal" class="flex-wrap">
                            <button uiButton type="submit" [disabled]="profile().submitting()">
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
                <ui-field-description>Enter the address for your order.</ui-field-description>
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
                                    [aria-describedby]="'field-plan-description-' + plan.value"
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
                    <ui-field-description>Notify me when the result is ready.</ui-field-description>
                    <ui-field orientation="horizontal">
                        <ui-checkbox id="field-response-push" defaultChecked />
                        <label uiFieldLabel for="field-response-push">Push notifications</label>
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
                        <label uiFieldLabel for="field-task-email">Email notifications</label>
                    </ui-field>
                </fieldset>
                <ui-field-separator>
                    @if (separatorLabel()) {
                        Additional options
                    }
                </ui-field-separator>
                <button uiButton variant="outline" (click)="separatorLabel.set(!separatorLabel())">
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
                            <label uiFieldLabel for="field-responsive-name">Full name</label>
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
                        <input uiInput id="field-rtl-name" aria-describedby="field-rtl-hint" />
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
        <button uiButton variant="outline" [attr.aria-pressed]="dark()" (click)="dark.set(!dark())">
            Dark Field theme
        </button>
        <p class="min-w-0 text-sm text-muted-foreground" role="status">{{ status() }}</p>
    </div>
</div>
```

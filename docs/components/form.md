# Form

Group related fields and show validation feedback.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add form` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add form` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add form` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add form` | `bun install` |

Import from `@ui/components/form`.

## Anatomy

- `ui-form-field` → [`UiFormFieldComponent`](../../packages/ui/components/form/form-field.component.ts)
- `ui-form` → [`UiFormComponent`](../../packages/ui/components/form/form.component.ts)
- `[uiFormControl]` → [`UiFormControlDirective`](../../packages/ui/components/form/form-control.directive.ts)
- `ui-form-item` → [`UiFormItemComponent`](../../packages/ui/components/form/form-item.component.ts)
- `label[uiFormLabel]` → [`UiFormLabelDirective`](../../packages/ui/components/form/form-label.directive.ts)
- `ui-form-control` → [`UiFormControlComponent`](../../packages/ui/components/form/form-control.component.ts)
- `ui-form-description` → [`UiFormDescriptionComponent`](../../packages/ui/components/form/form-description.component.ts)
- `ui-form-message` → [`UiFormMessageComponent`](../../packages/ui/components/form/form-message.component.ts)
- `ui-form-error-summary` → [`UiFormErrorSummaryComponent`](../../packages/ui/components/form/form-error-summary.component.ts)
- `fieldset[uiConditionalSection]` → [`UiConditionalSectionDirective`](../../packages/ui/components/form/conditional-section.directive.ts)
- `ng-template[uiRepeatRow]` → [`UiRepeatRowDirective`](../../packages/ui/components/form/form-repeat.component.ts)
- `ui-form-repeat` → [`UiFormRepeatComponent`](../../packages/ui/components/form/form-repeat.component.ts)
- `ui-form-step` → [`UiFormStepComponent`](../../packages/ui/components/form/adaptive-form.component.ts)
- `form[uiAdaptiveForm]` → [`UiAdaptiveFormComponent`](../../packages/ui/components/form/adaptive-form.component.ts)

## API

### UiFormFieldComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| name | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Field name. |
| invalid | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | Explicit invalid state override. |
| required | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | Explicit required state override. |
| disabled | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | Explicit disabled state override. |
| touched | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | Explicit override for touched state. |
| dirty | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | Explicit override for user edits. |
| pending | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | Explicit override for pending validation. |
| submitted | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | Explicit override for form submission. |
| validationTiming | input | import("@angular/core").InputSignal&lt;UiValidationTiming&gt; | When to show local errors. Explicit server messages remain visible until a committed edit. |
| error | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit error from a server, Signal Forms, or another validation source. |
| errorRevision | input | import("@angular/core").InputSignal&lt;string \| number&gt; | A new validation attempt may return identical text without an intervening null. |
| autoDismissErrorOnInput | input | import("@angular/core").InputSignal&lt;boolean&gt; | Hides the current explicit error on user input by default. Once correction begins, dismiss the previous server message and error styling until the next validation attempt. |
| errorDismissed | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | Optional notification when an error is hidden locally. Use it to remove the error from parent state as well. |

### UiFormComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| submitted | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | External submission state for Signal Forms or another form state manager. |

### UiFormControlDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit ID override. |
| describedBy | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Additional description IDs. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null \| undefined&gt; | Supports dynamic `aria-describedby` on the same host. Both component and adapter receive the binding so later host writes preserve the composite control's own hints. Undefined keeps the original attribute. Explicit null removes the description. |
| invalid | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | Explicit invalid state override. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean \| null, unknown&gt; | Explicit required state override. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean \| null, unknown&gt; | Explicit disabled state override. |
| errorMessage | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit error text takes precedence over messages derived from Angular validation errors. |

### UiFormItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Static classes provided by the caller. |

### UiFormLabelDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Label ID used by composite groups for `aria-labelledby`. Falls back to the parent field's stable ID. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Static classes provided by the caller. |

### UiFormDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Static classes provided by the caller. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit element ID. |

### UiFormMessageComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Static classes provided by the caller. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit element ID. |

### UiFormErrorSummaryComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| heading | input | import("@angular/core").InputSignal&lt;string&gt; | A translated introduction for the error list. |
| issues | input | import("@angular/core").InputSignal&lt;readonly UiFormIssue&lt;string&gt;[]&gt; | Include field errors and any messages applying to the entire form. |
| submitted | input | import("@angular/core").InputSignal&lt;boolean&gt; | Hide the summary before submission and after reset. |
| reveal | output | import("@angular/core").OutputEmitterRef&lt;UiFormTarget&lt;string&gt;&gt; | Open the target step or panel before the next render. |

### UiConditionalSectionDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| uiConditionalSection | input | import("@angular/core").InputSignal&lt;boolean&gt; | Business condition supplied by the application. |
| hideInactive | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Hide inactive content by default. |
| disableInactive | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disable native controls while inactive by default. |
| excludeInactive | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Explicitly omit inactive values even when the controls remain enabled. |
| validateInactive | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Retain required constraints in inactive but enabled sections only when explicitly requested. |
| clearInactive | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Clear only after a true-to-false transition, leaving initial and reset values under host control. |
| clear | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Requests a model reset from the application. Native values are never mutated behind Angular Forms. |

### UiRepeatRowDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| uiRepeatRow | input | import("@angular/core").InputSignal&lt;readonly UiRepeatRow&lt;T&gt;[]&gt; | The same row collection passed to the repeater, used to infer the template type. |

### UiFormRepeatComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| rows | model | import("@angular/core").ModelSignal&lt;readonly UiRepeatRow&lt;T&gt;[]&gt; | Immutable row list with unique keys. Updated once per successful action. |
| create | input | import("@angular/core").InputSignal&lt;(source?: T) =&gt; UiRepeatRow&lt;T&gt;&gt; | Create a new row or clone the supplied value with a unique key. |
| labels | input | import("@angular/core").InputSignal&lt;UiRepeatLabels&gt; | Localized action names and group title. |

### UiFormStepComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| heading | input | import("@angular/core").InputSignal&lt;string&gt; | Localized heading displayed at the start of the step. |

### UiAdaptiveFormComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| previousFieldLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Localized labels for the action row. |
| nextFieldLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Name for moving focus to the next visible field. |
| backLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Returns to the preceding group without clearing its draft. |
| nextLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Advances to the next group after native validation succeeds. |
| remainingLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Identifies the count of invalid required controls. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/form-examples.component.ts) for imports, state, and event handlers.

```html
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
                <input id="support-email" uiInput uiFormControl value="operator@example.local" />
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
```

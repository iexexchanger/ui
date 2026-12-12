# Form

Group related fields and show validation feedback.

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
```

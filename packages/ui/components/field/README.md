# Field

Compose labels, descriptions, groups, separators, cards, and validation messages with [shadcn/ui Base Nova Field](https://ui.shadcn.com/docs/components/base/field) styling. Field follows all parts of `base-nova/field.json` and the documentation examples. See `LICENSE.upstream.md` for the design license.

## Parts

| Part | Purpose |
| --- | --- |
| `UiFieldComponent` | Container with `role="group"`, orientation, and state styles |
| `UiFieldContentComponent` | Shared column for the label, description, and errors |
| `UiFieldGroupComponent` | Vertical group and CSS container for responsive layouts |
| `UiFieldSetDirective` | Native `fieldset` for semantic grouping and a shared disabled state |
| `UiFieldLegendDirective` | Native `legend` with `legend` and `label` variants |
| `UiFieldLabelDirective` | Native `label` that can wrap a Field to form a card |
| `UiFieldTitleComponent` | Heading without an additional label |
| `UiFieldDescriptionComponent` | Supporting text and links |
| `UiFieldSeparatorComponent` | Divider between sections with an optional caption |
| `UiFieldErrorComponent` | Custom message or list of unique errors |

Import the parts you need from `@ui/components/field`. All parts accept `class` overrides, which take precedence over the built-in utilities.

```html
<fieldset uiFieldSet>
    <legend uiFieldLegend>Profile</legend>
    <ui-field-description>User contact details.</ui-field-description>
    <ui-field-group>
        <ui-field>
            <label uiFieldLabel for="name">Full name</label>
            <input uiInput id="name" aria-describedby="name-description" />
            <ui-field-description id="name-description">What should we call you?</ui-field-description>
        </ui-field>
        <ui-field-separator>Notifications</ui-field-separator>
        <ui-field orientation="horizontal">
            <label uiFieldLabel for="news">Receive updates</label>
            <ui-switch id="news" />
        </ui-field>
    </ui-field-group>
</fieldset>
```

## Layout and state

`orientation="vertical"` stacks the parts. `horizontal` places them side by side. When FieldContent is present, a small control aligns with the start of the description. `responsive` switches from a column to a row when the nearest FieldGroup reaches 28 rem. A narrow sidebar keeps the vertical layout even in a wide viewport.

Field uses an 8 px gap and FieldContent uses 2 px. FieldGroup uses 20 px at the top level and 16 px when nested. FieldSet uses 16 px, or 12 px when a choice group is a direct child. A standard label is 14 px. Field preserves a custom default Input height of 40 px.

`invalid` and `data-invalid` style errors. `disabled` and `data-disabled` style disabled fields. An empty static data attribute enables the state, while `false` turns it off. Set `disabled` and `aria-invalid` on the control itself as well. To disable an entire group, use `<fieldset uiFieldSet disabled>` or the form state.

## Selection cards

```html
<label uiFieldLabel for="delivery-option">
    <ui-field orientation="horizontal">
        <ui-field-content>
            <ui-field-title id="delivery-title">Express delivery</ui-field-title>
            <ui-field-description id="delivery-hint">Next business day.</ui-field-description>
        </ui-field-content>
        <ui-switch id="delivery-option" aria-labelledby="delivery-title" aria-describedby="delivery-hint" />
    </ui-field>
</label>
```

Placing a Field directly inside a label adds a border, 10 px of padding, a selected background, and a focus ring. Disabling the nested control suppresses the hover highlight. Use the same structure inside a Radio Group and give each item a unique value.

FieldTitle uses `data-slot="field-label"` to match the current design and `data-field-title` to distinguish it from a label. If you have CSS targeting `data-slot="field-title"`, switch that selector to `[data-field-title]`.

## Errors and separators

`errors` accepts a readonly array of strings, objects with a `message` property, null, and undefined. You can bind `errors()` from Signal Forms directly. FieldError trims messages, drops empty entries, and keeps the first occurrence of each message in its original order. A single error renders as text. Multiple errors render as a list with logical indentation for RTL.

```html
<ui-field-error [errors]="field().errors()" />
<ui-field-error>A custom message takes precedence.</ui-field-error>
```

Nonempty projected content takes precedence over the array. It stays mounted while CSS hides the fallback list and any completely empty container. Use `@if` for conditional content and avoid whitespace-only text. The separator also supports a dynamic projected caption. Neither FieldError nor FieldSeparator creates a MutationObserver, timers, or DOM subscriptions. Empty errors take up no space and produce no screen reader announcement.

## Angular Signal Forms

Field handles layout. The form owns values and validation. Use `[formField]` with existing iEX UI controls. For consistent error styling after a field is touched, use UiFormItem and UiFormControl. The adapter passes through `required`, `disabled`, ARIA attributes, and error visibility without creating a second value model.

```ts
readonly data = signal({ email: '' });
readonly profile = form(this.data, (path) => {
    required(path.email, { message: 'Enter your email.' });
    email(path.email, { message: 'Enter a valid email.' });
});
readonly emailError = computed(() => this.profile.email().invalid() && this.profile.email().touched());
```

```html
<ui-form-item>
    <ui-field [invalid]="emailError()">
        <label uiFieldLabel for="email">Email</label>
        <input uiInput uiFormControl id="email" type="email" [formField]="profile.email"
            [describedBy]="emailError() ? 'email-error' : null" />
        @if (emailError()) {
            <ui-field-error id="email-error" [errors]="profile.email().errors()" />
        }
    </ui-field>
</ui-form-item>
```

Import `FormField`, `form`, validators, and `submit` from `@angular/forms/signals`. Import the adapters from `@ui/components/form`. Avoid binding `[invalid]` alongside `[formField]` on the control because Angular manages that input. Use `submit(profile, action)` to submit and `profile().reset(initialValue)` to reset.

Reactive Forms are also supported. The examples include a FormControl with a minimum amount. Associate descriptions and errors with the input through aria-describedby. Use label[for] or aria-labelledby for its accessible name. Your application decides when to send form data to an API.

## Examples to try

`/forms#field-examples` covers Signal Forms submission and reset, Input, Textarea, Select, a native range input, FieldSet, Checkbox, Radio Group, Switch, cards, separators, responsive layouts, errors, FormControl, RTL, and dark mode. The range example pairs Field with a native control. Slider is a separate package.

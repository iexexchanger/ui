# Label

`UiLabelDirective` styles a native `<label>` while preserving browser behavior and accessibility. Import it from `@ui/components/label`.

```html
<label uiLabel for="email">Email</label>
<input uiInput id="email" type="email" />
```

The default layout uses `flex`, vertical centering, an 8 px gap, and 14 px medium-weight text with a line height of 1. The label inherits its color and disables text selection. Supply custom utilities through `class` to override the defaults with `cn`.

## Associating a label with a field

Use `for="id"` or `[htmlFor]="fieldId"`. The value must match the unique ID of the actual input. Clicking the label focuses a text field or toggles a checkbox. The directive adds no click handler, `tabindex`, or role.

```html
<div class="flex items-center gap-2">
    <ui-checkbox id="terms" [formField]="fields.terms" />
    <label uiLabel for="terms">I accept the terms</label>
</div>

<label uiLabel>
    <input type="checkbox" [formField]="fields.remember" />
    Remember my choice
</label>
```

`UiCheckboxComponent` forwards its ID to the internal native input. Other composite controls should also put the ID on the actual field. Avoid calling `click()` or toggling a model from a label handler. The browser already performs the action, so a manual handler can trigger it twice.

## Disabled state

When the label follows a native field with the `peer` class, `peer-disabled:opacity-50` and `peer-disabled:cursor-not-allowed` apply.

```html
<div class="flex items-center gap-2">
    <input id="notifications" type="checkbox" class="peer" disabled />
    <label uiLabel for="notifications">Notifications</label>
</div>
```

For a composite control, use a `group` container with `data-disabled="true"`. The label gets 50% opacity and `pointer-events: none`. Disable the field itself separately. In Signal Forms, apply the `disabled(path, { when: ... })` rule and bind the field state to the container.

```html
<div class="group flex items-center gap-2" [attr.data-disabled]="fields.terms().disabled()">
    <ui-checkbox id="disabled-terms" [formField]="fields.terms" />
    <label uiLabel for="disabled-terms">I accept the terms</label>
</div>
```

CSS cannot use `for` to locate the field or enforce your application's disabled state. `:disabled` applies to native controls. Adding `peer` to a custom `ui-checkbox` element does not make it a disabled native field. The directive uses no DOM observers or form state subscriptions.

## Composition and text direction

```html
<label uiLabel for="contact" class="flex-wrap">
    Contact
    <ui-badge variant="secondary">Optional</ui-badge>
</label>
<input uiInput id="contact" />
```

Set `class` to handle long text and additional badges. The label inherits `dir="rtl"` and dark mode colors from its container. Apply one styling directive per native label. Inside `UiField`, use `uiFieldLabel` to pick up Field states. Applying `uiLabel` and `uiFieldLabel` together causes conflicts over classes and `data-slot`.

## Source and Angular integration

The implementation follows [shadcn/ui Base Label](https://ui.shadcn.com/docs/components/base/label) and the [`base-nova` source](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/label.tsx) at revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`. Styles match the [Nova style sheet](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/styles/style-nova.css). Examples cover Checkbox, Field, and RTL.

The upstream component styles a standard HTML label. In Angular, a directive targets the same native element. React's `htmlFor` maps to `for`/`htmlFor`, and `className` maps to the `class` input. No additional runtime or field wrapper is required. Typography and both disabled styles match the original.

See [LICENSE.upstream.md](./LICENSE.upstream.md) for the design license.

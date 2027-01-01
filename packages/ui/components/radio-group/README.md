# Radio Group

A single-choice group with [shadcn/ui Base Nova](https://ui.shadcn.com/docs/components/base/radio-group) styling and native radio inputs. The design follows `base-nova/radio-group.json` and the behavior follows [Base UI Radio](https://base-ui.com/react/components/radio). See `LICENSE.upstream.md` for the design license.

```ts
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import type { UiRadioGroupChangeEvent } from '@ui/components/radio-group';
```

```html
<h3 id="delivery-title">Delivery method</h3>
<ui-radio-group name="delivery" defaultValue="standard" aria-labelledby="delivery-title">
    <ui-field orientation="horizontal" class="items-center">
        <ui-radio-group-item id="delivery-standard" value="standard" />
        <label uiLabel for="delivery-standard">Standard delivery</label>
    </ui-field>
    <ui-field orientation="horizontal" class="items-center">
        <ui-radio-group-item id="delivery-express" value="express" />
        <label uiLabel for="delivery-express">Express delivery</label>
    </ui-field>
</ui-radio-group>
```

## Styling and composition

The outer circle measures 16 px, the center dot 8 px, and the keyboard focus ring 3 px. The selected circle uses the theme's `primary` background and the dot uses `primary-foreground`. Selection is immediate, without a spring animation or extra shadow. The hit target extends 12 px horizontally and 8 px vertically while the circle stays the same size.

By default, the group fills the available width and stacks items vertically with an 8 px gap. `orientation="horizontal"` enables wrapping. Use `class` to override group layout or item styles. Dimensions assume a 16 px root font size.

Pair Field/FieldContent/FieldDescription with `aria-describedby` for a description. A wrapping `label uiFieldLabel` makes an entire card clickable. If the label contains a Field with its own ARIA role, explicitly point the item's `aria-labelledby` to FieldTitle and `aria-describedby` to the description. For a shared label, use FieldSet/FieldLegend and `aria-labelledby` on the group.

The parts expose `data-slot="radio-group"`, `radio-group-item`, `radio-group-input`, and `radio-group-indicator`. State attributes include `data-checked`, `data-unchecked`, `data-state`, `data-disabled`, `data-readonly`, and `data-required`. The group also exposes `data-orientation`.

## State and events

- `[(value)]` is a typed `string | null` model. `null` clears the selection. An empty string remains a valid item value.
- `defaultValue` applies once. An explicit `[value]`, including `null`, and Angular Forms take precedence. Later changes to `defaultValue` leave the selection intact.
- `disabled` disables the entire group or an individual item depending on where you set it. Native `fieldset[disabled]` and Angular Forms disabled states are supported.
- `readonly` preserves focus and submission while preventing changes through the mouse, a label, or the keyboard.
- `required` enables native browser validation for a required selection.
- `invalid` or `aria-invalid` styles an error. Items inherit the group state and can override `aria-invalid` individually.
- `valueChangeDetails` fires before a user selection is recorded. Call `event.cancel()` to reject the change and restore native selection across the group.
- `focus(options)` focuses the checked enabled item or the first enabled item. The native input receives the focus options.
- `touch` and `touchedChange` apply when focus leaves the group. Moving between items leaves `touched` unchanged.

Give every item a unique value within its group. The group tracks changes to `id`, `value`, order, and membership without manual registration. Independent groups automatically receive distinct native names. Explicitly sharing a `name` within one form merges the radios at the browser level. Use distinct names for independent groups.

## Labels and keyboard controls

The item's `id` appears only on the native input. Use an external `label[for]`, a wrapping label, `aria-label`, `aria-labelledby`, or `aria-describedby`. Give the group its own accessible name on `ui-radio-group`.

Tab and Space retain native behavior. Arrow keys wrap between enabled items. Home and End select the first and last enabled items. Horizontal arrows respect RTL. Changing the selection keeps the page from scrolling to the input.

## Forms and reset

The selected item's `name` and `value` produce a single FormData entry. Use `form="form-id"` to place the group outside its form. A native `reset` restores the initial selection of a standalone group. With an Angular form binding, the selected item follows the model after reset. For example, a standalone `[formField]` keeps its current choice unless the application also resets the field. Canceling reset keeps the current selection. The group removes its reset listener when the form owner changes or the group is destroyed.

The group supports `[formControl]`, `formControlName`, `[(ngModel)]`, `updateOn: 'blur'`, and Angular Signal Forms' `[formField]`. `uiFormControl` passes descriptions, errors, required, and disabled through a typed adapter. Programmatic form writes skip the change callback. Choose one way to manage the model for each instance.

Angular composition with a native input replaces React `render` and `nativeButton`. Use string IDs to represent object values in the Angular API. CSS draws the center dot without an icon or font dependency.

## Examples and test coverage

See `/forms#radio-group-examples` for basic selection, descriptions, cards, FieldSet, disabled and read-only states, errors, native forms, Reactive Forms, Signal Forms, cancellation, RTL, and dark mode. Tests cover labels, FormData, required selection, reset, keyboard controls, dynamic items, nested groups, form adapters, and listener cleanup.

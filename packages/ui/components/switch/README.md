# Switch

A setting toggle with [shadcn/ui Base Nova](https://ui.shadcn.com/docs/components/base/switch) styling and [Base UI Switch](https://base-ui.com/react/components/switch) behavior. The implementation follows `base-nova/switch.json` and the basic, description, card, disabled, error, size, and RTL examples. See `LICENSE.upstream.md` for the design license.

```ts
import { UiSwitchComponent } from '@ui/components/switch';
import type { UiSwitchSize, UiSwitchChangeEvent } from '@ui/components/switch';
```

```html
<ui-field orientation="horizontal" class="items-center">
    <ui-switch id="notifications" name="notifications" [(checked)]="enabled" />
    <label uiLabel for="notifications">Receive notifications</label>
</ui-field>
```

## Sizing and motion

| Size | Track | Thumb |
| --- | --- | --- |
| `default` | 32 × 18,4 px | 16 px |
| `sm` | 24 × 14 px | 12 px |

The thumb sits 1 px from the nearest edge and moves in the opposite direction in RTL. CSS transitions animate the track color and thumb position. Rapid toggles resume from the current position. Pressing keeps the thumb at full size. The disabled state dims once, and there are no extra shadows. `prefers-reduced-motion` disables transitions. The keyboard focus ring is 3 px. Dimensions assume a 16 px root font.

The hit target extends 12 px horizontally and 8 px vertically around the track. `class` styles the track itself. Use the `[uiSwitchThumb]` slot for custom thumb content. Nested SVGs are capped at 10 px in the standard size and 8 px in the compact size.

The parts expose `data-slot="switch"`, `switch-input`, and `switch-thumb`. State attributes include `data-state`, `data-checked`, `data-unchecked`, `data-disabled`, `data-readonly`, and `data-required`. The track also exposes `data-size`.

## State and forms

- `[(checked)]` is a boolean model. `defaultChecked` applies once when a standalone switch is created. An explicit `checked=false` and Angular Forms take precedence.
- `disabled` prevents interaction, focus, and value submission. Native `fieldset[disabled]` preserves these semantics.
- `readonly` prevents changes while preserving focus and submission.
- `required` enables native validation that requires the switch to be on.
- `invalid` or `aria-invalid` applies error styling. Inside `uiFormControl`, the form decides when to show errors.
- `checkedChangeDetails` lets you call `event.cancel()` before the model updates. Canceling restores the previous checked state without firing additional events.
- `touch` and `touchedChange` report blur. `focus(options)` focuses the native input. `reset()` clears the touched state and preserves the current form model.

Switch supports `[formControl]`, `formControlName`, `[(ngModel)]`, `updateOn: 'blur'`, Angular Signal Forms' `[formField]`, and the typed `uiFormControl` adapter. Use a single source of truth for each instance.

```html
<form id="preferences">
    <ui-switch name="news" value="enabled" uncheckedValue="disabled" defaultChecked />
    <button type="reset">Reset</button>
</form>
<ui-switch form="preferences" name="external" defaultChecked />
```

By default, a checked Switch submits `on` and an unchecked one omits the entry. Set `uncheckedValue` to submit an explicit off value without duplicates. The template's `value` input maps to the `submissionValue` property in TypeScript. Signal Forms reserves `value` for a different control type.

`form` supports an external form and changes in form ownership. Native reset restores the initial state. Canceling reset preserves the current selection. The listener detaches when the form changes or the component is destroyed. Pending resets stop on teardown.

## Accessibility and compatibility

Switch uses a native checkbox with `role="switch"`. Tab and Space work natively. `id`, `aria-label`, `aria-labelledby`, and `aria-describedby` belong to the focusable input. Both an external `label[for]` and a wrapping label toggle the switch exactly once. The legacy `ariaLabel` input remains available. Standard `aria-label` takes precedence.

For a card containing a Field, point `aria-labelledby` to FieldTitle and `aria-describedby` to the description. The decorative thumb stays outside the accessibility tree. Angular composition with a native input replaces React `render`/`nativeButton` without additional wrappers.

See `/forms#switch-examples` for all documented compositions, read-only mode, native forms, both Angular adapters, cancellation, and dark mode.

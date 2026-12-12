# Checkbox

Checkbox combines [shadcn/ui Base Nova](https://ui.shadcn.com/docs/components/base/checkbox) styling with native checkbox semantics and Angular form adapters. The implementation follows the source, all eight Checkbox examples, and the [Base UI contract](https://base-ui.com/react/components/checkbox) at shadcn revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`. See `LICENSE.upstream.md` for licensing.

```html
<ui-field orientation="horizontal">
    <ui-checkbox id="terms" name="terms" [(checked)]="accepted"
        aria-describedby="terms-description" />
    <ui-field-content>
        <label uiFieldLabel for="terms">I accept the terms</label>
        <ui-field-description id="terms-description">Acceptance of the terms of service.</ui-field-description>
    </ui-field-content>
</ui-field>
```

The box measures 16 px with a 4 px radius and a 3 px keyboard focus ring. The check uses the shadcn/ui Base Nova SVG path on a 24 × 24 grid, rendered at 14 px with a 2-unit stroke and rounded caps. The stroke leaves about 2.75 px on each side. The mixed state uses a horizontal line of the same weight.

Background, border, and indicator colors transition over 150 ms with `cubic-bezier(0.4, 0, 0.2, 1)`. The reference indicator uses `transition-none`, so there is no additional scale animation. `prefers-reduced-motion` disables transitions. A FieldLabel card shows a single outer focus ring. Standalone checkboxes keep their own ring. The hit target extends beyond the square as in Nova.

Component styles constrain the SVG to the available space when you reduce the box with `class="size-3"`. With `size-5` or `size-6`, the indicator stays at 14 px. It requires no Font Awesome dependency. The shadcn, Lucide, and Feather licenses are in `LICENSE.upstream.md`.

## State and events

- `[(checked)]` is the boolean model for controlled state, groups, and table row selection.
- `defaultChecked` initializes an uncontrolled checkbox. An explicit `[checked]` or Angular Forms takes precedence. Pick one way to control the value.
- `[indeterminate]` shows a minus sign and sets `aria-checked="mixed"`. The first allowed activation checks the box and clears the mixed state. Updating the input can set it again.
- `disabled` prevents focus and toggling. Checkbox also respects `fieldset[disabled]` and disabled state from Forms.
- `readonly` keeps the checkbox focusable and includes its value in submissions while preventing changes.
- `required` enables native validation that the box is checked.
- `invalid` or `[aria-invalid]` applies error styling. Set `[invalid]` on Field separately to style its label.
- `checkedChangeDetails` fires before the model updates. Call `event.cancel()` to restore the previous `checked` and `indeterminate` states without a second click.
- `touch` and `touchedChange` fire on blur. `focus(options)` targets the native input.

`class` applies directly to the square. Style it with `data-state`, `data-checked`, `data-unchecked`, `data-indeterminate`, `data-disabled`, `data-readonly`, `data-required`, `data-slot="checkbox"`, and `data-slot="checkbox-indicator"`.

## Labels and keyboard controls

The component moves `id` from the host to the native `input`. Use an external `label[for]` or a wrapping `label` without manual click handlers. `aria-label`, `aria-labelledby`, and `aria-describedby` also pass through to the input. The icon adds no tab stop.

Tab moves focus and Space toggles the checkbox. Enter follows the browser’s native checkbox behavior in a form. RTL preserves the keyboard controls and mirrors the layout through the parent’s logical spacing. Labels and descriptions can wrap on narrow screens.

## Native submission and reset

```html
<form id="preferences">
    <ui-checkbox name="news" value="yes" uncheckedValue="no" defaultChecked />
    <button type="reset">Reset</button>
</form>
<ui-checkbox form="preferences" name="external" value="enabled" />
```

`name` and `value` supply the FormData entry. Omitting `value` submits `on` for a checked box. Without `uncheckedValue`, unchecked boxes submit nothing. An optional `uncheckedValue` uses a hidden input without duplicating values. Set `form` to associate an external checkbox with a form. Native reset restores the initial selection unless canceled.

In TypeScript, the string input `value` is named `submissionValue`. Angular Signal Forms reserves `value` for nonboolean controls, so `checked` is the only model.

## Angular Forms

Use `[formControl]`, `formControlName`, `[(ngModel)]` (including `updateOn: 'blur'`), or `[formField]` from Angular Signal Forms 22. The `uiFormControl` adapter supplies the ID, descriptions, required and disabled states, and error visibility. Programmatic form resets do not fire a second change callback.

The Angular component uses a native input in place of the React `render` and `nativeButton` props. Compose lists with Field and FieldSet as in the shadcn documentation. A typed application model handles bulk and mixed selection without the Base UI Checkbox Group runtime.

## Examples and tests

Visit `/forms#checkbox-examples` for a basic checkbox, descriptions, errors, disabled and readonly states, a card, a group, a table with mixed selection, a native form, both Angular adapters, canceled changes, RTL, and dark mode. Regression tests cover native labels, FormData, reset, cancellation, mixed state, and form integration.

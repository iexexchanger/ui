# Number Field

A localized numeric field with a `number | null` model, native validation, keyboard controls, and step buttons. It supports Reactive Forms, ngModel, and Signal Forms and shares sizing and semantic tokens with Input Group.

```ts
import { UiNumberFieldComponent } from '@ui/components/number-field';
```

```html
<label for="quantity">Quantity</label>
<ui-number-field
    id="quantity"
    name="quantity"
    [(value)]="quantity"
    [min]="0"
    [max]="100"
    [step]="0.5"
    locale="de-DE"
/>
```

The `id` belongs to the actual `input[role=spinbutton]`. The wrapper omits duplicate IDs and ARIA names. Without an explicit ID, the field generates a stable application-scoped ID. Always supply label[for], `aria-label`, or `aria-labelledby`. Use `aria-describedby` for help and error messages. `uiFormControl` passes through shared metadata.

## Formatting, model, and editing

`locale` defaults to Angular's `LOCALE_ID`. Use the same locale on the server and client. `formatOptions` supports the standard `Intl.NumberFormat` decimal, currency, percent, and unit styles. `notation` accepts only `standard` because compact and scientific displays cannot reliably round-trip through the editor. An invalid Intl configuration falls back to en-US and reports `numberConfiguration`.

```ts
readonly currency = { style: 'currency', currency: 'USD' } as const;
readonly percent = { style: 'percent', maximumFractionDigits: 2 } as const;
```

```html
<ui-number-field [(value)]="amount" [formatOptions]="currency" [step]="0.01" />
<ui-number-field [(value)]="ratio" [formatOptions]="percent" [step]="0.001" />
```

In percent mode, the model value `0.125` displays as `12.5%`. Entering `12.5` or `12.5%` sets the model to `0.125`. Min, max, and step always use **model units**. A step of `0.01` equals one percentage point. Currency formatting performs no conversions or fee calculations.

While the field is unfocused, Intl may round the display. Focusing the field shows the full precision of the original JavaScript number without grouping or currency decorations. Validation and model updates never parse the formatted display, since some locales omit digits entirely in unit expressions. Read-only mode keeps the formatted display and supports selection and copying.

The parser accepts ASCII digits, digits from the active Intl numbering system, locale-specific separators, a sign, and the `e` exponent marker. It validates the entire grouping pattern, including Indian grouping. Currency symbols, percent signs, and recognized unit forms are allowed only at the edges. Arbitrary text, `NaN`, `Infinity`, invalid grouping, and ambiguous separators from other locales are rejected. The parser never infers 1 or 2 from a unit name without digits.

A complete finite number updates the model immediately and preserves the draft and caret. An empty string represents `null`. The editor keeps incomplete values such as `-`, `1,`, and `1e-` visible, along with any invalid text. The model retains the last accepted number. On blur or Enter, a trailing decimal separator after digits resolves to an integer. A lone sign or incomplete exponent remains invalid. IME input waits for compositionend before emitting a value.

On blur or Enter, the field clamps the accepted number to the min/max range and formats the display. A step mismatch stays invalid until the user corrects it or takes an explicit step. External model writes replace the draft without firing user events. Read `inputState()` for the current `empty/valid/incomplete/invalid` state.

## Stepping and keyboard controls

- ArrowUp and ArrowDown move to the nearest step in the requested direction.
- PageUp and PageDown move ten steps.
- Home and End move to the first and last valid values when the corresponding bounds exist. Without a bound, the key moves the caret. Shift+Home and Shift+End select text without changing the value or form state.
- The field ignores Ctrl/Meta/Alt combinations, IME events, and events already canceled.
- `step="any"` disables step validation. Each action adds or subtracts 1, preserving the fractional offset. A zero, negative, or nonnumeric step falls back to 1.
- Steps start at min or 0. With min=0, max=10, and step=3, incrementing stops at 9. Typing 10 still results in a step error. If the current draft exceeds a bound, pressing the arrow that would move it farther out of range has no effect. After pasting “12,” in de-DE, the next step starts from 12, just as it would after pressing Enter.

Internal decimal step arithmetic avoids accumulating errors such as `0.2 + 0.1`. The public model remains a JavaScript number. It **does not guarantee arbitrary precision** or exact representation of every large integer. Use a decimal library for monetary calculations that require exact arithmetic.

By default, the number is centered between equal-width buttons. `showButtons=false` keeps text entry and keyboard controls and aligns the text to the start. `size` accepts `xs/sm/default/md/lg/xl`. The buttons use native type=button and localized `incrementLabel/decrementLabel`. Pointer interaction keeps focus in the input. Tab moves between native elements normally. Calling preventDefault on click cancels the step. Reset and writeValue cancel pending button actions.

## Composition

```ts
import {
    UiNumberFieldComponent,
    UiNumberFieldGroupComponent,
    UiNumberFieldInputDirective,
    UiNumberFieldIncrementDirective,
    UiNumberFieldDecrementDirective,
} from '@ui/components/number-field';
```

```html
<ui-number-field [(value)]="quantity" aria-label="Quantity" [min]="0">
    <ui-number-field-group class="max-w-sm">
        <input uiNumberFieldInput class="text-center tabular-nums" />
        <button uiNumberFieldDecrement><span aria-hidden="true">−</span></button>
        <button uiNumberFieldIncrement><span aria-hidden="true">+</span></button>
    </ui-number-field-group>
</ui-number-field>
```

Each root has one `input[uiNumberFieldInput]`. Projecting it replaces the built-in group. Nested NumberField instances isolate their parts. Group passes `class` to the existing Input Group frame and inherits the root size. Input uses native text editing with `inputMode=decimal` or `numeric`. This keyboard hint leaves parsing rules unchanged. The root owns the inner input's type, name, value, and CVA. Use normal Angular content projection for add-ons, labels, and buttons.

## Forms and constraints

`[(value)]`, `[formControl]`, `formControlName`, `[(ngModel)]`, and `[formField]` share one controller. `min/max` accept finite numbers or undefined to support optional Signal Forms metadata. Required, disabled, readonly, and invalid are booleans. In Signal Forms, set required/min/max/readonly/disabled through form rules.

Native validation and Angular validators report `required`, `number`, `min`, `max`, `step`, and `numberConfiguration`. Signal Forms also receives parse errors through CVA validator interop. `touch` and `touched` update when focus leaves the entire field. Moving from the input to a button keeps focus inside the field.

A native form receives **one** canonical ASCII input containing `String(value)`. The formatted field has no second name. Invalid or incomplete drafts serialize as an empty string and block normal validated submission. `null` also serializes as an empty string. An empty name excludes the value from FormData. Without an explicit name, Signal Forms uses its reactive `FieldState.name()`. `form="id"` associates both internal inputs with an external form.

Disabled fields exclude their value from FormData and block actions. Read-only fields support serialization and copying. Native disabled fieldsets, nested fieldsets, and the first legend exception work even before observer callbacks run.

`defaultValue` initializes a standalone field without a value binding or CVA. Otherwise, reset starts from the initial model. Canceling reset leaves the model unchanged. Changing the form owner before reset completes protects the new owner from that reset. CVA and Signal Forms retain the value written by the form owner. The public `reset()` clears the draft and touched state while keeping the current model value. `focus(options)` focuses the actual input.

`valueChangeDetails` emits `{ value, previousValue, source, event }` for accepted user changes. Sources are input/blur/increment/decrement/keyboard/reset. Programmatic writeValue calls emit no such events.

## SSR and lifecycle

Use the same locale, options, and values on the server and client. The field avoids Navigator, browser-global counters, and random IDs. Native validity handling, fieldset observation, listeners, and deferred actions run only in the browser and are released on teardown. For matching initial markup, both environments must support the selected Intl locale and numbering system.

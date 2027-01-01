# Decimal Field

Edit exact decimal text, constrain precision and choose an optional unit.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add decimal-field` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add decimal-field` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add decimal-field` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add decimal-field` | `bun install` |

Import from `@ui/components/decimal-field`.

## Anatomy

- `ui-decimal-field` → [`UiDecimalFieldComponent`](../../packages/ui/components/decimal-field/decimal-field.component.ts)
- `ui-amount-field` → [`UiAmountFieldComponent`](../../packages/ui/components/decimal-field/amount-field.component.ts)

## API

### UiDecimalFieldComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;string&gt; | Editable decimal text. Blank is the default, and a pending decimal point remains editable. |
| normalizeOnBlur | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Normalize complete values on blur. Defaults to true for standalone decimals and false inside an amount field so opening its unit selector preserves the entire edit. |
| precision | input | import("@angular/core").InputSignal&lt;number&gt; | Maximum significant whole and fractional digits combined, from 1 to 1000. Defaults to 38. |
| scale | input | import("@angular/core").InputSignal&lt;number&gt; | Places reserved for the fractional part, from zero to precision. Defaults to 18. |
| rounding | input | import("@angular/core").InputSignal&lt;UiDecimalRounding&gt; | Reject excess places unless the caller explicitly opts into rounding. |
| minimum | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Inclusive lower limit as a decimal string, applied after any rounding. |
| maximum | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Inclusive upper limit as a decimal string, applied after any rounding. |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | Native control name. Signal Forms supplies the field path when omitted. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID of the visible text input. The form bridge can provide its own ID. |
| form | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Optional external form owner. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Name the editor directly if there is no associated label. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | References to labels, merged with those from the form bridge. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | References to descriptions, merged with those from the form bridge. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Omit the control from validation and native submission. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keep valid values available for submission while preventing edits. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Require a complete value instead of accepting an empty field. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | External error state independent of local decimal rules. |
| invalidText | input | import("@angular/core").InputSignal&lt;string&gt; | Localizable native validity message for invalid or out-of-range decimal text. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Interaction state shared with Signal Forms. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Emits when the native text input loses focus. |

### UiAmountFieldComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Visible group legend. The projected decimal still needs its own accessible name. |
| unitLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for the unit selector and its compact panel. |
| units | input | import("@angular/core").InputSignal&lt;readonly string[]&gt; | Unit strings in display order. Provide distinct options including the selected unit. |
| unit | model | import("@angular/core").ModelSignal&lt;string&gt; | Current unit. Selecting a unit or resetting the form can emit unitChange. |
| unitName | input | import("@angular/core").InputSignal&lt;string&gt; | Native form key for the unit, omitted by default. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disable both controls and omit them from native submission. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/decimal-field-examples.component.ts) for imports, state, and event handlers.

```html
<form class="grid w-full min-w-0 gap-4 text-sm">
    <ui-amount-field
        label="Sample mass"
        unitLabel="Mass unit"
        unit="mg"
        unitName="unit"
        [units]="['mg', 'g', 'kg']"
    >
        <ui-decimal-field
            #mass="uiDecimalField"
            aria-label="Sample mass"
            name="mass"
            minimum="0"
            required
            value="0.123456789012345678"
        />
        Enter a nonnegative number. Units do not convert the draft.
    </ui-amount-field>
    <p class="break-all">
        @if (mass.result().kind === 'valid') {
            Submitted value: {{ mass.canonicalValue() }}
        } @else {
            Enter a complete number with up to 20 whole digits and 18 fractional places.
        }
    </p>
    <button uiButton type="reset" variant="outline" class="justify-self-start">
        Reset mass and unit
    </button>
</form>
```

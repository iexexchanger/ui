# Number Field

Enter a number or adjust it in steps within a range.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add number-field` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add number-field` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add number-field` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add number-field` | `bun install` |

Import from `@ui/components/number-field`.

## Anatomy

- `ui-number-field-group, [uiNumberFieldGroup]` → [`UiNumberFieldGroupComponent`](../../packages/ui/components/number-field/number-field-group.component.ts)
- `input[uiNumberFieldInput]` → [`UiNumberFieldInputDirective`](../../packages/ui/components/number-field/number-field-input.directive.ts)
- `button[uiNumberFieldIncrement]` → [`UiNumberFieldIncrementDirective`](../../packages/ui/components/number-field/number-field-step.directive.ts)
- `button[uiNumberFieldDecrement]` → [`UiNumberFieldDecrementDirective`](../../packages/ui/components/number-field/number-field-step.directive.ts)
- `ui-number-field` → [`UiNumberFieldComponent`](../../packages/ui/components/number-field/number-field.component.ts)

## API

### UiNumberFieldGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Customizes the shared frame without adding another control state. |

### UiNumberFieldIncrementDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes for the native button. |

### UiNumberFieldDecrementDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes for the native button. |

### UiNumberFieldComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;number \| null&gt; | Numeric model value. Native forms submit a canonical ASCII number without `Intl` formatting. |
| defaultValue | input | import("@angular/core").InputSignal&lt;number \| null \| undefined&gt; | Initial value and native reset target for a standalone field. |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | Field name compatible with optional Signal Forms metadata and an explicit `name=""`. |
| form | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Associates the visible and canonical inputs with an external form by ID. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID of the native input. The wrapper never duplicates it. |
| locale | input | import("@angular/core").InputSignal&lt;string&gt; | Locale shared by SSR and hydration, independent of `navigator`. |
| formatOptions | input | import("@angular/core").InputSignal&lt;UiNumberFieldFormatOptions&gt; | Standard decimal, currency, percent, and unit options. Display rounding leaves the model unchanged. |
| size | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Frame and button sizes follow the InputGroup scale. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables editing and omits the canonical value from `FormData`. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents typing and stepping while preserving focus, copying, and form submission. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Required state shared by native validation, the field validator, and optional Signal Forms metadata. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An external error leaves both the draft and numeric model unchanged. |
| min | input | import("@angular/core").InputSignalWithTransform&lt;number \| undefined, unknown&gt; | Lower bound in model units. `undefined` leaves room for an optional Signal Forms `min`. |
| max | input | import("@angular/core").InputSignalWithTransform&lt;number \| undefined, unknown&gt; | Upper bound in model units. Validation and stepping apply only finite bounds. |
| step | input | import("@angular/core").InputSignal&lt;number \| "any"&gt; | Positive step size. `any` disables step validation and uses one for step actions. |
| showButtons | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows the default buttons. Projected layouts control their own parts. |
| placeholder | input | import("@angular/core").InputSignal&lt;string&gt; | A placeholder supplements the accessible name without replacing it. |
| autocomplete | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Native hint for browser autofill. |
| inputMode | input | import("@angular/core").InputSignal&lt;"decimal" \| "numeric"&gt; | Suggests an on-screen keyboard while keeping signs and fractions valid for parsing. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Accessible name for the focusable input when no native `label[for]` is present. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Combines custom labeling with labels from the form control bridge. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Links descriptions and validation errors to the native input. |
| incrementLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Localized increment label. Override it to include the field's unit. |
| decrementLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Localized decrement label independent of the decorative minus icon. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Root classes leave the layout and semantics of child elements intact. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Separate touched state and blur event for Signal Forms. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Notifies the form only when focus leaves the entire field. |
| valueChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiNumberFieldChangeEvent&gt; | Identifies the source of a committed user change. `writeValue` emits no event. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowUp`, `End`, `Enter`, `Home`, `PageDown`, `PageUp`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/number-field-examples.component.ts) for imports, state, and event handlers.

```html
<section>
    <h3>Number formats</h3>
    <div class="fields">
        <div>
            <label for="number-decimal">Localized decimal</label>
            <ui-number-field
                id="number-decimal"
                locale="de-DE"
                aria-describedby="number-decimal-hint"
                [(value)]="decimal"
                [step]="0.01"
            />
            <p id="number-decimal-hint">German decimal · Stored value {{ decimal() ?? '—' }}</p>
        </div>
        <div>
            <label for="number-currency">Currency</label>
            <ui-number-field
                id="number-currency"
                locale="en-US"
                aria-describedby="number-currency-hint"
                [(value)]="amount"
                [formatOptions]="currency"
                [step]="0.01"
            />
            <p id="number-currency-hint">USD · Step $0.01</p>
        </div>
        <div>
            <label for="number-percent">Percentage</label>
            <ui-number-field
                id="number-percent"
                locale="en-US"
                aria-describedby="number-percent-hint"
                [(value)]="ratio"
                [formatOptions]="percent"
                [step]="0.001"
                [min]="0"
                [max]="1"
            />
            <p id="number-percent-hint">Stored value {{ ratio() ?? '—' }} · Range 0 to 1</p>
        </div>
        <div>
            <label for="number-arabic">Arabic numerals</label>
            <ui-number-field
                id="number-arabic"
                locale="ar-EG"
                dir="rtl"
                lang="ar"
                incrementLabel="زيادة القيمة"
                decrementLabel="إنقاص القيمة"
                [(value)]="arabic"
                [step]="0.5"
            />
            <p>Arabic digits · Right-to-left layout</p>
        </div>
    </div>
</section>
<section>
    <h3>Sizes</h3>
    <div class="fields sizes">
        <div>
            <label for="number-xs">Extra small</label>
            <ui-number-field id="number-xs" size="xs" [value]="4" />
        </div>
        <div>
            <label for="number-sm">Small</label>
            <ui-number-field id="number-sm" size="sm" [value]="4" />
        </div>
        <div>
            <label for="number-default">Default</label>
            <ui-number-field id="number-default" [value]="4" />
        </div>
        <div>
            <label for="number-lg">Large</label>
            <ui-number-field id="number-lg" size="lg" [value]="4" />
        </div>
    </div>
</section>
<section>
    <h3>Layout and states</h3>
    <div class="fields">
        <div>
            <label for="number-composed">Grouped buttons</label>
            <ui-number-field
                id="number-composed"
                aria-describedby="number-composed-hint"
                [(value)]="composed"
                [min]="0"
                [max]="100"
                [step]="5"
            >
                <ui-number-field-group>
                    <input uiNumberFieldInput class="tabular-nums" />
                    <button uiNumberFieldDecrement class="border-s border-input">
                        <span aria-hidden="true">−</span>
                    </button>
                    <button uiNumberFieldIncrement class="border-s border-input">
                        <span aria-hidden="true">+</span>
                    </button>
                </ui-number-field-group>
            </ui-number-field>
            <p id="number-composed-hint">Steps of 5 from 0 to 100</p>
        </div>
        <div>
            <label for="number-no-buttons">Without buttons</label>
            <ui-number-field
                id="number-no-buttons"
                aria-describedby="number-keys-hint"
                [value]="1250"
                [showButtons]="false"
                step="any"
            />
            <p id="number-keys-hint">Use the up and down arrow keys.</p>
        </div>
        <div>
            <label for="number-readonly">Read only</label>
            <ui-number-field id="number-readonly" [value]="42" readonly />
        </div>
        <div>
            <label for="number-disabled">Disabled</label>
            <ui-number-field id="number-disabled" [value]="42" disabled />
        </div>
    </div>
</section>
<section>
    <h3>Forms</h3>
    <div class="fields">
        <form ngNoForm (submit)="captureNative($event)" (reset)="nativeResult.set(null)">
            <label for="number-native">Native form</label>
            <ui-number-field
                id="number-native"
                name="quantity"
                [defaultValue]="3"
                [min]="0"
                [max]="10"
                required
            />
            <div class="flex flex-wrap gap-2">
                <button uiButton size="sm" type="submit">Read FormData</button>
                <button uiButton size="sm" variant="outline" type="reset">Reset</button>
            </div>
            <p role="status">
                {{ nativeResult() ?? 'Read the submitted value or reset to 3.' }}
            </p>
        </form>
        <div>
            <label for="number-reactive">Reactive Forms</label>
            <ui-number-field
                id="number-reactive"
                aria-describedby="number-reactive-hint"
                [formControl]="reactive"
                [min]="0"
                [max]="10"
                [step]="0.5"
            />
            <p id="number-reactive-hint">
                {{
                    reactive.valid
                        ? 'Value ' + (reactive.value ?? '—')
                        : 'Enter a number from 0 to 10 in steps of 0.5.'
                }}
            </p>
        </div>
        <form>
            <label for="number-ngmodel">Template-driven Forms</label>
            <ui-number-field
                id="number-ngmodel"
                name="templateAmount"
                [(ngModel)]="templateAmount"
                step="any"
            />
            <p>ngModel value {{ templateAmount ?? '—' }}</p>
        </form>
        <form>
            <label for="number-signal">Signal Forms</label>
            <ui-number-field
                id="number-signal"
                [formField]="fields.amount"
                aria-describedby="number-signal-description"
            />
            <div id="number-signal-description">
                @if (fields.amount().touched() && fields.amount().invalid()) {
                    <ui-field-error>Enter a whole number from 1 to 10.</ui-field-error>
                } @else {
                    <p>Required · Whole numbers from 1 to 10</p>
                }
            </div>
        </form>
    </div>
</section>
```

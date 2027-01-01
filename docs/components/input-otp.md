# Input OTP

Display a verification code in separate slots backed by one native input.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add input-otp` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add input-otp` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add input-otp` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add input-otp` | `bun install` |

Import from `@ui/components/input-otp`.

## Anatomy

- `ui-input-otp` → [`UiInputOtpComponent`](../../packages/ui/components/input-otp/input-otp.component.ts)
- `ui-input-otp-group` → [`UiInputOtpGroupComponent`](../../packages/ui/components/input-otp/input-otp-group.component.ts)
- `ui-input-otp-slot` → [`UiInputOtpSlotComponent`](../../packages/ui/components/input-otp/input-otp-slot.component.ts)
- `ui-input-otp-separator` → [`UiInputOtpSeparatorComponent`](../../packages/ui/components/input-otp/input-otp-separator.component.ts)

## API

### UiInputOtpComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| name | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;"sm" \| "lg" \| "md"&gt; | Default cell size. When space is limited, cells shrink proportionally without changing the input order. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Supports the standard ARIA attribute alongside the existing `ariaLabel` input. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; |  |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; |  |
| maxLength | input | import("@angular/core").InputSignalWithTransform&lt;number, number \| undefined&gt; | Maximum code length. Defaults to six slots when Signal Forms omits the rule. Accepts `undefined` on write and always returns a number. |
| pattern | input | import("@angular/core").InputSignal&lt;string \| RegExp \| readonly RegExp[] \| null&gt; | Pattern that defines which characters are allowed.  Accepts a string, a `RegExp`, a `readonly RegExp[]` of full-code validators from Signal Forms, or `null`. |
| inputMode | input | import("@angular/core").InputSignal&lt;string&gt; | Input mode for the hidden field. |
| autocomplete | input | import("@angular/core").InputSignal&lt;string&gt; | Autocomplete hint for the hidden field. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Localized accessible name for the underlying one-time code field. An explicit label or the standard `aria-label` input takes precedence. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the control is disabled. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the control is invalid. |
| autoFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Focuses the field after the first browser render. |
| value | model | import("@angular/core").ModelSignal&lt;string&gt; | One-time code shared through two-way binding. |
| completed | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | Emitted when all slots are filled. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiInputOtpGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| connected | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | When true, renders the slots as a single segmented control.  When false, leaves a small gap between slots. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiInputOtpSlotComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| index | input | import("@angular/core").InputSignal&lt;number&gt; | Index of this slot. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiInputOtpSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

## Keyboard interaction

Keys handled by this component family include `ArrowLeft`, `ArrowRight`, `Backspace`, `Delete`, `End`, `Home`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/input-otp-examples.component.ts) for imports, state, and event handlers.

```html
<ui-input-otp [maxLength]="6" [(value)]="otpValue">
    <ui-input-otp-group>
        <ui-input-otp-slot [index]="0" />
        <ui-input-otp-slot [index]="1" />
        <ui-input-otp-slot [index]="2" />
    </ui-input-otp-group>
    <ui-input-otp-separator />
    <ui-input-otp-group>
        <ui-input-otp-slot [index]="3" />
        <ui-input-otp-slot [index]="4" />
        <ui-input-otp-slot [index]="5" />
    </ui-input-otp-group>
</ui-input-otp>
```

# Onboarding

Guide readers through a sequence and distinguish completion from dismissal.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add onboarding` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add onboarding` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add onboarding` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add onboarding` | `bun install` |

Import from `@ui/components/onboarding`.

## Anatomy

- `ui-onboarding` → [`UiOnboardingComponent`](../../packages/ui/components/onboarding/onboarding.component.ts)

## API

### UiOnboardingComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| steps | input | import("@angular/core").InputSignal&lt;readonly { readonly title: string; readonly description: string; }[]&gt; | Descriptive, localized steps in reading order. |
| index | model | import("@angular/core").ModelSignal&lt;number&gt; | Current zero-based position. |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; | A host can reopen the introduction by setting this model to true. |
| skipLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Exit without recording completion. |
| backLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Return to the previous page. |
| nextLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Advance one page. |
| doneLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Confirm the last page. |
| finished | output | import("@angular/core").OutputEmitterRef&lt;"skipped" \| "completed"&gt; | Fires once on explicit completion or dismissal. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/onboarding-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 grid-cols-1 gap-3">
    <ui-onboarding [steps]="steps" [(open)]="open" [(index)]="index" />
    @if (!open()) {
        <button
            type="button"
            class="min-h-11 rounded-md border px-3"
            (click)="index.set(0); open.set(true)"
        >
            Start again
        </button>
    }
</div>
```

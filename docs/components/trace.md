# Trace

Display the stages of a task and the status of each stage.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add trace` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add trace` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add trace` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add trace` | `bun install` |

Import from `@ui/components/trace`.

## Anatomy

- `ui-trace, ol[uiTrace], ul[uiTrace]` → [`UiTraceComponent`](../../packages/ui/components/trace/trace.component.ts)
- `ui-trace-step, li[uiTraceStep]` → [`UiTraceStepComponent`](../../packages/ui/components/trace/trace-step.component.ts)
- `button[uiTraceTrigger]` → [`UiTraceTriggerDirective`](../../packages/ui/components/trace/trace-trigger.directive.ts)
- `ui-trace-details, [uiTraceDetails]` → [`UiTraceDetailsComponent`](../../packages/ui/components/trace/trace-details.component.ts)
- `ui-trace-line, [uiTraceLine]` → [`UiTraceLineComponent`](../../packages/ui/components/trace/trace-parts.ts)
- `ui-trace-icon, [uiTraceIcon]` → [`UiTraceIconComponent`](../../packages/ui/components/trace/trace-parts.ts)
- `ui-trace-title, [uiTraceTitle]` → [`UiTraceTitleComponent`](../../packages/ui/components/trace/trace-parts.ts)
- `ui-trace-description, [uiTraceDescription]` → [`UiTraceDescriptionComponent`](../../packages/ui/components/trace/trace-parts.ts)
- `ui-trace-meta, [uiTraceMeta]` → [`UiTraceMetaComponent`](../../packages/ui/components/trace/trace-parts.ts)
- `ui-trace-actions, [uiTraceActions]` → [`UiTraceActionsComponent`](../../packages/ui/components/trace/trace-parts.ts)

## API

### UiTraceComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| orientation | input | import("@angular/core").InputSignal&lt;UiTraceOrientation&gt; | A horizontal list supports native scrolling and preserves DOM order. |
| aria-label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name that describes the process being displayed. |
| aria-live | input | import("@angular/core").InputSignal&lt;"off" \| "polite" \| "assertive"&gt; | Controls announcements for the entire list. Use `off` to avoid repeated readings of streaming updates. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends list styles with the application's semantic utilities. |

### UiTraceStepComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| status | input | import("@angular/core").InputSignal&lt;UiTraceStatus&gt; | Describes current process status without initiating any actions. |
| open | input | import("@angular/core").InputSignalWithTransform&lt;boolean \| null, unknown&gt; | With `null`, the step manages its own state. A boolean gives control to the application. |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Initial standalone expansion state, read once after input binding. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blocks user requests while preserving programmatic control through `open`. |
| openChange | output | import("@angular/core").OutputEmitterRef&lt;boolean&gt; | Emits a request without modifying the controlled input. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends step styles while preserving the `listitem` role. |

### UiTraceTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Combines the button's local disabled state with the step's `disabled` setting. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes preserve visible keyboard focus. |

### UiTraceDetailsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | A custom ID reactively updates `aria-controls` on all of the step's buttons. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Detail classes control spacing and handle long content. |

### UiTraceLineComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styles while preserving content semantics. |

### UiTraceIconComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styles while preserving content semantics. |

### UiTraceTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styles while preserving content semantics. |

### UiTraceDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styles while preserving content semantics. |

### UiTraceMetaComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styles while preserving content semantics. |

### UiTraceActionsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styles while preserving content semantics. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/trace-examples.component.ts) for imports, state, and event handlers.

```html
<div class="w-full space-y-4">
    <ol uiTrace aria-label="Document processing">
        <li uiTraceStep status="success">
            <ui-trace-line>
                <ui-trace-title>Read attachment</ui-trace-title>
                <ui-trace-meta>120 ms</ui-trace-meta>
            </ui-trace-line>
            <ui-trace-description>Source file is available.</ui-trace-description>
        </li>
        <li uiTraceStep [status]="status()" [(open)]="expanded">
            <ui-trace-line>
                <button uiTraceTrigger>
                    <ui-trace-title>Extract content</ui-trace-title>
                </button>
                <ui-trace-meta>Step 2 of 3</ui-trace-meta>
            </ui-trace-line>
            <ui-trace-details>
                <p>Details stay mounted while the step is collapsed.</p>
                <label class="grid gap-1">
                    Note
                    <input
                        class="min-w-0 max-w-full rounded border border-input px-2 py-1"
                        value="Review extracted text"
                    />
                </label>
            </ui-trace-details>
        </li>
        <li uiTraceStep [status]="status() === 'success' ? 'running' : 'pending'">
            <ui-trace-title>Prepare summary</ui-trace-title>
        </li>
    </ol>
    <button uiButton variant="outline" (click)="complete()">Complete current step</button>
</div>
```

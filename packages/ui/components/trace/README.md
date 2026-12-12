# Trace

Display process steps with statuses and expandable details. Use Trace for operation history, task progress, and tool activity. It shows the steps you provide without executing them or requiring a specific server or provider.

```ts
import {
    UiTraceComponent,
    UiTraceStepComponent,
    UiTraceLineComponent,
    UiTraceTitleComponent,
    UiTraceDescriptionComponent,
    UiTraceMetaComponent,
    UiTraceTriggerDirective,
    UiTraceDetailsComponent,
} from './ui/trace';
```

```html
<ol uiTrace aria-label="Preparing report">
    <li uiTraceStep status="success" [(open)]="detailsOpen">
        <ui-trace-line>
            <button uiTraceTrigger><span uiTraceTitle>Checking data</span></button>
            <time uiTraceMeta>120 ms</time>
        </ui-trace-line>
        <p uiTraceDescription>Checked 24 records</p>
        <ui-trace-details id="report-check-details">
            <p>Result details</p>
        </ui-trace-details>
    </li>
</ol>
```

## Statuses and composition

`UiTraceComponent` supports `ui-trace`, `ol[uiTrace]`, `ul[uiTrace]`, and `role="list"`. The default is `orientation="vertical"`. Set `horizontal` to arrange steps in a natively scrolling row. DOM order stays intact, and direction and logical spacing respect RTL. Use `aria-label` to name the process. The default `aria-live="off"` avoids repeated announcements of long logs. Enable `polite` or `assertive` explicitly if needed.

`UiTraceStepComponent` supports `ui-trace-step` and `li[uiTraceStep]` and has `role="listitem"`. Set `status` to `pending` (default), `running`, `success`, `error`, or `skipped`. Running steps use `aria-busy`. Each status has localized screen reader text and a decorative marker. Use Description to explain results or errors in words so readers can understand them without color.

| Part | Purpose |
| ----------------------------- | --------------------------------------------------- |
| `UiTraceLineComponent` | Title and metadata on one line |
| `UiTraceTitleComponent` | Step name |
| `UiTraceDescriptionComponent` | Brief result or cause of failure |
| `UiTraceMetaComponent` | Duration, time, or counters |
| `UiTraceIconComponent` | Decorative icon with `aria-hidden="true"` |
| `UiTraceActionsComponent` | Independent native actions beside the trigger |
| `UiTraceTriggerDirective` | Native disclosure button `button[uiTraceTrigger]` |
| `UiTraceDetailsComponent` | Mounted details with a stable ARIA relationship |

Every part accepts `class`. Use `data-slot`, `data-status`, `data-state`, and `data-orientation` to style parts with semantic tokens. Place independent buttons and links in Actions, outside the disclosure button.

## Expansion state and accessibility

Without `open`, a step manages its own expansion. `defaultOpen` sets the initial standalone state once. With `[open]`, the application decides whether to apply each change. `openChange` reports the requested state, and `[(open)]` accepts it directly. `open=null` returns control to the step. Process status and expansion remain independent. Either the step's `disabled` or the trigger's local `disabled` blocks user requests while allowing programmatic changes through `open`.

`button[uiTraceTrigger]` always has `type="button"`. The browser handles Enter and Space. Requests run after click propagation and Angular rendering, so `preventDefault()` on the button or an ancestor cancels expansion. PendingTasks tracks the wait. Destroying the owner cancels the pending request.

Give each step one Details panel. Multiple triggers can share it, for example in a responsive layout. Buttons receive `aria-expanded` for the actual state and `aria-controls` pointing to the panel. Without a custom `id`, the panel uses a stable SSR ID. Changes to `id` update references reactively. Custom IDs must be unique on the page.

Closed details remain in the DOM with `hidden`, `display:none`, and `inert`, preserving field and child component state. When a panel closes with focus inside, focus returns to the first available step button. If the browser cannot focus it, Trace tries the next one. Focus outside the panel stays in place. Details render eagerly. For expensive child views, use your own `@if` and decide which state to preserve.

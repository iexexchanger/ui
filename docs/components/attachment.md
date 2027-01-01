# Attachment

Show an attached file with its details and available actions.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add attachment` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add attachment` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add attachment` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add attachment` | `bun install` |

Import from `@ui/components/attachment`.

## Anatomy

- `ui-attachment, [uiAttachment]` → [`UiAttachmentComponent`](../../packages/ui/components/attachment/attachment.component.ts)
- `button[uiAttachmentAction]` → [`UiAttachmentActionDirective`](../../packages/ui/components/attachment/attachment-action.directive.ts)
- `ui-attachment-preview` → [`UiAttachmentPreviewComponent`](../../packages/ui/components/attachment/attachment-preview.component.ts)
- `a[uiAttachmentTrigger], button[uiAttachmentTrigger]` → [`UiAttachmentTriggerDirective`](../../packages/ui/components/attachment/attachment-trigger.directive.ts)
- `ui-attachment-group, div[uiAttachmentGroup]` → [`UiAttachmentGroupComponent`](../../packages/ui/components/attachment/attachment-parts.ts)
- `ui-attachment-media, [uiAttachmentMedia]` → [`UiAttachmentMediaComponent`](../../packages/ui/components/attachment/attachment-parts.ts)
- `ui-attachment-content, [uiAttachmentContent]` → [`UiAttachmentContentComponent`](../../packages/ui/components/attachment/attachment-parts.ts)
- `ui-attachment-title, [uiAttachmentTitle]` → [`UiAttachmentTitleComponent`](../../packages/ui/components/attachment/attachment-parts.ts)
- `ui-attachment-description, [uiAttachmentDescription]` → [`UiAttachmentDescriptionComponent`](../../packages/ui/components/attachment/attachment-parts.ts)
- `ui-attachment-actions, [uiAttachmentActions]` → [`UiAttachmentActionsComponent`](../../packages/ui/components/attachment/attachment-parts.ts)

## API

### UiAttachmentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| state | input | import("@angular/core").InputSignal&lt;UiAttachmentState&gt; | Reflects only the file state accepted by the application. |
| progress | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Progress from 0 to 100 percent. Null and nonnumeric values indicate indeterminate progress. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blocks nested actions without changing or removing the file. |
| size | input | import("@angular/core").InputSignal&lt;UiAttachmentSize&gt; | Matches spacing and media dimensions to the card density. |
| orientation | input | import("@angular/core").InputSignal&lt;UiAttachmentOrientation&gt; | Chooses a horizontal or vertical layout. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes preserve the semantic state tokens. |
| progressLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for the progress indicator. The caller can include the file name. |
| removeRequested | output | import("@angular/core").OutputEmitterRef&lt;MouseEvent&gt; | Requests removal and leaves DOM updates to the application. |
| retryRequested | output | import("@angular/core").OutputEmitterRef&lt;MouseEvent&gt; | Requests a retry without starting a network operation. |

### UiAttachmentActionDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| action | input | import("@angular/core").InputSignal&lt;UiAttachmentAction&gt; | Selects the request to emit or leaves the click to the application. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables this action independently of the entire card. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extra button classes. Icon-only buttons need an accessible name. |

### UiAttachmentPreviewComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| src | input | import("@angular/core").InputSignal&lt;string \| null&gt; | The application owns external URLs. Set this to `null` to allow a Blob fallback. |
| file | input | import("@angular/core").InputSignal&lt;Blob \| null&gt; | Keeps Blob and File objects local. They are never uploaded or serialized during SSR. |
| alt | input | import("@angular/core").InputSignal&lt;string&gt; | An empty alt marks the image as decorative. The title supplies the file name. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | CSS classes that control the preview's shape and dimensions. |

### UiAttachmentTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Adds a local disabled state to the card's disabled state. |
| type | input | import("@angular/core").InputSignal&lt;string \| null&gt; | MIME type for links. Buttons always use `type="button"`. |
| tabIndex | input | import("@angular/core").InputSignalWithTransform&lt;number \| null \| undefined, unknown&gt; | Preserves native focus order, including roving `tabIndex=-1`. Disabled controls leave the tab order temporarily and use the latest binding when reenabled. Explicit `null` restores native order. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extra classes that preserve native navigation and a visible focus ring. |

### UiAttachmentGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styling while preserving native semantics. |

### UiAttachmentMediaComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styling while preserving native semantics. |

### UiAttachmentContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styling while preserving native semantics. |

### UiAttachmentTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styling while preserving native semantics. |

### UiAttachmentDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styling while preserving native semantics. |

### UiAttachmentActionsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the default styling while preserving native semantics. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/attachment-examples.component.ts) for imports, state, and event handlers.

```html
<div class="w-full space-y-4">
    <ui-attachment-group>
        @if (attached()) {
            <article
                uiAttachment
                [state]="state()"
                [progress]="progress()"
                (removeRequested)="attached.set(false)"
                (retryRequested)="restart()"
            >
                <ui-attachment-media>
                    <span class="text-xs font-semibold">PDF</span>
                </ui-attachment-media>
                <ui-attachment-content>
                    <ui-attachment-title>Annual report.pdf</ui-attachment-title>
                    <ui-attachment-description>PDF document · 245 KB</ui-attachment-description>
                </ui-attachment-content>
                <ui-attachment-actions>
                    <button uiAttachmentAction action="retry">Retry</button>
                    <button uiAttachmentAction action="remove">Remove</button>
                </ui-attachment-actions>
            </article>
        }
    </ui-attachment-group>
    <div class="flex flex-wrap gap-2">
        <button uiButton variant="outline" (click)="advance()">Advance progress</button>
        <button uiButton variant="outline" (click)="state.set('error')">Show error</button>
        <button uiButton variant="outline" (click)="restart()">Restore file</button>
    </div>
</div>
```

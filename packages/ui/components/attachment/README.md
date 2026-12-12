# Attachment

Display a file preview, name, metadata, progress, and actions in one card. The application owns the file and handles uploads, removal, retries, and download authorization.

```ts
import {
    UiAttachmentComponent,
    UiAttachmentPreviewComponent,
    UiAttachmentContentComponent,
    UiAttachmentTitleComponent,
    UiAttachmentDescriptionComponent,
    UiAttachmentActionsComponent,
    UiAttachmentActionDirective,
    UiAttachmentTriggerDirective,
} from './ui/attachment';
```

```html
<article
    uiAttachment
    [state]="state()"
    [progress]="progress()"
    (removeRequested)="removeFile()"
    (retryRequested)="retryUpload()"
>
    <a uiAttachmentTrigger [href]="downloadUrl()" download aria-label="Download report.pdf"></a>
    <ui-attachment-preview [file]="file()" alt="" />
    <ui-attachment-content>
        <span uiAttachmentTitle>report.pdf</span>
        <span uiAttachmentDescription>PDF · 240 KB</span>
    </ui-attachment-content>
    <ui-attachment-actions>
        <button uiAttachmentAction action="remove" aria-label="Remove report.pdf">Delete</button>
    </ui-attachment-actions>
</article>
```

## State and actions

`state` accepts `idle`, `uploading`, `processing`, `error`, or `done` (the default). Busy states expose a progress bar named by `progressLabel` and set `aria-busy`. Finite `progress` values are clamped to 0–100. Values of `null`, `NaN`, or infinity show indeterminate progress without `aria-valuenow`. Screen readers also receive a text status. Use `UiAttachmentDescriptionComponent` to explain a failure.

Setting `disabled` on the card disables every trigger and action. An action can also set its own `disabled`. The `action="remove"` and `action="retry"` actions pass a `MouseEvent` to `removeRequested` and `retryRequested` respectively. The file stays visible until your application updates its model. The default `action="default"` fires only the usual `(click)`.

Remove and retry requests run after the click finishes propagating and Angular renders. A button or ancestor can cancel a request with `(click)="$event.preventDefault()"`. Changes to disabled state during the click also take effect before the action runs. Angular PendingTasks tracks the pending request. Destroying the directive cancels it. Synthetic server events never trigger requests. Native action buttons always use `type="button"`.

## Parts and sizes

| Part | Purpose |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| `UiAttachmentGroupComponent` | Horizontally scrollable group with `role="group"`. Give it an `aria-label`. |
| `UiAttachmentComponent` | Root element, either `ui-attachment` or `[uiAttachment]`. Native `article` and `li` elements retain their roles. |
| `UiAttachmentMediaComponent` | Custom icon or media |
| `UiAttachmentPreviewComponent` | Manages image loading and cleanup for `src` or `file` |
| `UiAttachmentContentComponent` | File name and metadata |
| `UiAttachmentTitleComponent` | Full file name with visual truncation |
| `UiAttachmentDescriptionComponent` | File type, size, or error details |
| `UiAttachmentActionsComponent` | Independent buttons above the card-wide trigger |
| `UiAttachmentActionDirective` | Applies only to `button[uiAttachmentAction]` |
| `UiAttachmentTriggerDirective` | Applies only to `a[uiAttachmentTrigger]` or `button[uiAttachmentTrigger]` |

All parts accept `class`. Use `size="default|sm|xs"` for padding and media dimensions and `orientation="horizontal|vertical"` for layout. Override `--ui-attachment-media-size` to customize media size. Style individual parts with semantic tokens and `data-slot`, `data-state`, `data-size`, `data-orientation`, and `data-disabled`. Logical spacing follows the inherited text direction, including RTL.

The trigger extends a link or button across the card. Include the file name in its accessible name. Links preserve `href`, `download`, `target`, the MIME `type`, and RouterLink behavior. A disabled link leaves the tab order and blocks click and auxclick before RouterLink or application handlers can navigate. The `[tabIndex]` binding survives initialization and changes to `disabled`. The index becomes `-1` while disabled and returns to the latest bound value when enabled. Without a binding, a static `tabindex` remains in effect. Use `[tabIndex]="null"` for the browser’s default order or `[tabIndex]` to control the index as you would on Button. Place actions alongside the trigger in `ui-attachment-actions` to avoid nesting interactive elements. Put additional links in Actions or explicitly position them above the trigger.

## Previews, SSR, and resource cleanup

`src: string | null` takes precedence over `file: Blob | null`. An empty string hides the image. The application owns external URLs, so the preview never revokes them. For a Blob or File, it creates an object URL after the browser renders and revokes it when the source changes or the component is destroyed. The server and initial client markup match. SSR never calls `URL.createObjectURL`.

Preview displays images. For PDFs, audio, and other files, use Media with an icon or a native media element. Use an empty `alt` for a decorative thumbnail beside the file name. An image error sets `data-error` without changing the file state or retrying the request. A late error from a previous source cannot mark the new image as broken.

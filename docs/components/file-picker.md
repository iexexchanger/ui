# File Picker

Choose files from a system dialog, paste them, or drag them into a drop zone.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add file-picker` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add file-picker` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add file-picker` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add file-picker` | `bun install` |

Import from `@ui/components/file-picker`.

## Anatomy

- `[uiFilePicker]` → [`UiFilePickerDirective`](../../packages/ui/components/file-picker/file-picker.directive.ts)

## API

### UiFilePickerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| uiFilePicker | input | import("@angular/core").InputSignal&lt;HTMLInputElement&gt; | Native `type="file"` input. The application sets `accept` and `multiple`. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blocks the dialog, paste, and drop and removes the region from the tab order. |
| filesSelected | output | import("@angular/core").OutputEmitterRef&lt;readonly File[]&gt; | Nonempty snapshot in browser order, including unsupported files. |
| draggingChange | output | import("@angular/core").OutputEmitterRef&lt;boolean&gt; | Emits only when a file drag enters or leaves the active state. |

## Keyboard interaction

Keys handled by this component family include `Enter`, `Space`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/file-picker-examples.component.ts) for imports, state, and event handlers.

```html
<div class="w-full space-y-3">
    <input #fileInput type="file" hidden multiple accept=".txt" />
    <div
        [uiFilePicker]="fileInput"
        (filesSelected)="addFiles($event)"
        class="cursor-pointer rounded-lg border border-dashed border-input p-5 text-center focus-visible:outline-2 focus-visible:outline-ring data-dragging:border-primary data-dragging:bg-accent"
    >
        Choose .txt files, drop them here, or paste copied files.
    </div>
    @if (files().length) {
        <ul class="space-y-1" aria-label="Selected files">
            @for (file of files(); track file) {
                <li class="flex items-center justify-between gap-3">
                    <span class="min-w-0 break-all">{{ file.name }}</span>
                    <button
                        type="button"
                        uiButton
                        size="sm"
                        variant="outline"
                        [attr.aria-label]="'Remove ' + file.name"
                        (click)="removeFile(file)"
                    >
                        Remove
                    </button>
                </li>
            }
        </ul>
    }
    <p role="status" class="text-sm text-muted-foreground">{{ message() }}</p>
</div>
```

# File Picker

`UiFilePickerDirective` connects a file selection area to a native `input[type=file]`. Each dialog selection, drop, or paste emits one nonempty list through `filesSelected`. The `readonly File[]` preserves the source order. Your application decides which files to accept, how to display errors, and when to start uploading.

```ts
import { UiFilePickerDirective } from '@ui/components/file-picker';
```

```html
<div
    #picker="uiFilePicker"
    [uiFilePicker]="field"
    [disabled]="disabled()"
    (filesSelected)="selectFiles($event)"
    [class.border-primary]="picker.dragging()"
    class="rounded-lg border border-dashed p-4 focus-visible:outline"
    aria-label="Choose photos"
    aria-describedby="photos-hint"
>
    <input #field type="file" hidden multiple accept="image/*" [disabled]="disabled()" />
    Choose photos
</div>
<p id="photos-hint">Click, drag, or paste images here.</p>
```

## File dialog, drag and drop, and paste

- Give the area an accessible name with visible text, `aria-label`, or `aria-labelledby`. Use `aria-describedby` to associate help text. Give each description a unique ID if the area repeats.
- The area has the button role and participates in Tab navigation. A click, Enter press, or Space release opens the dialog once. Call `picker.open()` from a separate button to open it there. Browsers require user activation.
- `multiple` and `accept` belong to the native input. Without `multiple`, the dialog allows one file. `accept` suggests file types to the dialog. For drops and pastes, the directive emits **the full original list**, even in single-file mode or when a type does not match. This lets your application explain file count and format errors. A single-photo handler can take the first file.
- The directive clears the input when it handles `change` so selecting the same file again starts another operation. Canceling the dialog and pasting plain text retain native browser behavior. Use `filesSelected` as the source of files to upload. Once cleared, the input has no files to include in native form submission.
- Bind the same `disabled` flag to the area and the input. The directive also respects a parent `fieldset` that disables the input. Dropping a file on a disabled area keeps the current page open. Place remove and download buttons next to the selection area.
- `picker.dragging()` and `(draggingChange)` report when a user drags files over the area. You can also style `data-dragging`. Moving between children keeps the drag active.
- The directive handles files only in the browser. Server-rendered markup includes the accessible name and makes the area focusable. If a user selects files through an external native label before hydration, Angular picks them up once on attachment. The same rule applies when replacing the input with a populated one. A disabled input clears its selection without emitting files. The directive never reads file contents. It removes listeners when the input changes or the directive is destroyed.

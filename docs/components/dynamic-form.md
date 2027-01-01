# Dynamic Form

Build a responsive form from typed fields, validate steps and protect unsaved edits.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add dynamic-form` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add dynamic-form` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add dynamic-form` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add dynamic-form` | `bun install` |

Import from `@ui/components/dynamic-form`.

## Anatomy

- `ui-dynamic-form` → [`UiDynamicFormComponent`](../../packages/ui/components/dynamic-form/dynamic-form.component.ts)

## API

### UiDynamicFormComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| fields | input | import("@angular/core").InputSignal&lt;readonly UiDynamicField[]&gt; | An ordered schema. Conditional references must point to earlier sibling fields. |
| sources | input | import("@angular/core").InputSignal&lt;Readonly&lt;Record&lt;string, UiFieldSource&gt;&gt;&gt; | Resolve named option lists using declared sibling values and an abort signal. |
| calculations | input | import("@angular/core").InputSignal&lt;Readonly&lt;Record&lt;string, UiFieldCalculation&gt;&gt;&gt; | Trusted, synchronous derived text editors. A schema can only reference a registered key. |
| fileChange | output | import("@angular/core").OutputEmitterRef&lt;UiFieldFile&gt; | Emit the native selection on a file change. Files never enter the serializable draft. |
| value | model | import("@angular/core").ModelSignal&lt;UiDynamicValue&gt; | The editable model includes hidden drafts until reset. Defaults to an empty object. A replacement record becomes the reset baseline and clears native file selections. |
| validators | input | import("@angular/core").InputSignal&lt;Readonly&lt;Record&lt;string, UiDynamicValidator&gt;&gt;&gt; | Named application validators. Unknown names fail closed on submit. |
| templates | input | import("@angular/core").InputSignal&lt;Readonly&lt;Record&lt;string, TemplateRef&lt;UiDynamicFieldContext&gt;&gt;&gt;&gt; | Trusted application templates keyed by custom editor name. |
| serverErrors | input | import("@angular/core").InputSignal&lt;Readonly&lt;Record&lt;string, string&gt;&gt;&gt; | Errors by dotted field path. Blank messages never override local validation. Clear resolved errors in the host after an edit. |
| disabled | input | import("@angular/core").InputSignal&lt;boolean&gt; | Disable all editing and exclude native fields from FormData. |
| saveChanges | input | import("@angular/core").InputSignal&lt;UiSaveChanges \| undefined&gt; | Optional save handler for the nearest confirmation scope. |
| protectUnsavedChanges | input | import("@angular/core").InputSignal&lt;boolean \| undefined&gt; | Override the inherited protection setting for this editor. |
| submitted | output | import("@angular/core").OutputEmitterRef&lt;UiDynamicValue&gt; | Emit once after all active fields pass validation. Call markSaved after persistence. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/dynamic-form-examples.component.ts) for imports, state, and event handlers.

```html
<ui-dialog #dialog (openChange)="$event && draft.set(saved())">
    <button uiButton uiDialogTrigger variant="outline">Edit invitation</button>
    <ui-dialog-content>
        <ui-dialog-title>Invitation</ui-dialog-title>
        <ui-dialog-description>
            Changes stay in this example. Use the shortcut to toggle instructions.
        </ui-dialog-description>
        <div class="grid gap-4" [uiShortcuts]="actions">
            @for (action of actions.items(); track action.id) {
                <button type="button" uiButton variant="ghost" (click)="actions.invoke(action.id)">
                    {{ action.label }}
                    <kbd>{{ action.shortcut }}</kbd>
                </button>
            }
            @if (showHelp()) {
                <p class="text-sm">
                    Guest details are optional. Submit the last step to keep changes.
                </p>
            }
            @if (dialog.isOpen()) {
                <ui-dynamic-form
                    #editor
                    [fields]="fields"
                    [(value)]="draft"
                    [saveChanges]="save"
                    (submitted)="saved.set($event); editor.markSaved(); dialog.closeDialog()"
                />
            }
        </div>
    </ui-dialog-content>
</ui-dialog>
```

# Alert Dialog

Ask for confirmation in a modal before continuing.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add alert-dialog` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add alert-dialog` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add alert-dialog` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add alert-dialog` | `bun install` |

Import from `@ui/components/alert-dialog`.

## Anatomy

- `ui-alert-dialog` → [`UiAlertDialogComponent`](../../packages/ui/components/alert-dialog/alert-dialog.component.ts)
- `ui-alert-dialog-trigger` → [`UiAlertDialogTriggerComponent`](../../packages/ui/components/alert-dialog/alert-dialog-trigger.component.ts)
- `ui-alert-dialog-title` → [`UiAlertDialogTitleComponent`](../../packages/ui/components/alert-dialog/alert-dialog-title.component.ts)
- `ui-alert-dialog-description` → [`UiAlertDialogDescriptionComponent`](../../packages/ui/components/alert-dialog/alert-dialog-description.component.ts)
- `ui-alert-dialog-content` → [`UiAlertDialogContentComponent`](../../packages/ui/components/alert-dialog/alert-dialog-content.component.ts)
- `ui-alert-dialog-header` → [`UiAlertDialogHeaderComponent`](../../packages/ui/components/alert-dialog/alert-dialog-header.component.ts)
- `ui-alert-dialog-footer` → [`UiAlertDialogFooterComponent`](../../packages/ui/components/alert-dialog/alert-dialog-footer.component.ts)
- `ui-alert-dialog-body` → [`UiAlertDialogBodyComponent`](../../packages/ui/components/alert-dialog/alert-dialog-body.component.ts)
- `button[uiAlertDialogAction]` → [`UiAlertDialogActionComponent`](../../packages/ui/components/alert-dialog/alert-dialog-action.component.ts)
- `button[uiAlertDialogCancel]` → [`UiAlertDialogCancelComponent`](../../packages/ui/components/alert-dialog/alert-dialog-cancel.component.ts)
- `ui-alert-dialog-media, [uiAlertDialogMedia]` → [`UiAlertDialogMediaComponent`](../../packages/ui/components/alert-dialog/alert-dialog-media.component.ts)

## API

### UiAlertDialogComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Opens the dialog on initialization. |
| restoreFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to return focus to the trigger on close. |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Open state exposed through `[open]`, `(openChange)`, and `[(open)]`. |

### UiAlertDialogTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Initial CSS classes. |

### UiAlertDialogDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Initial CSS classes. |

### UiAlertDialogContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| size | input | import("@angular/core").InputSignal&lt;UiAlertDialogSize&gt; | The default panel expands to 384 px on larger screens. Use sm to keep it at 320 px. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Accessible name for dialogs without a visible title. Missing labels and descriptions never produce dangling `aria-labelledby` or `aria-describedby` references. |
| showCloseButton | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to show the close button. |
| closeOnEscape | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether Escape dismisses the dialog. |
| closeOnInteractOutside | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether an outside click or tap dismisses the dialog. Defaults to `false` so the user must explicitly cancel, close, or confirm. |
| animateOnBlockedOutsideInteract | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to animate the panel when an outside click cannot dismiss it. |
| closeButtonLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible label for the close button. |
| interactOutside | output | import("@angular/core").OutputEmitterRef&lt;PointerEvent&gt; | Emits when the user interacts outside the dialog. |
| blockedInteractOutside | output | import("@angular/core").OutputEmitterRef&lt;PointerEvent&gt; | Emits when the dialog blocks an outside interaction. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied on `ui-alert-dialog-content`. |

### UiAlertDialogHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Initial CSS classes. |

### UiAlertDialogFooterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Initial CSS classes. |

### UiAlertDialogBodyComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Initial CSS classes. |

### UiAlertDialogActionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; | Uses the shared Button variants for color, size, and spacing. |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| type | input | import("@angular/core").InputSignal&lt;"button" \| "submit" \| "reset"&gt; | Only an explicit `type="submit"` submits the form. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blocks programmatic and keyboard activation when the native button is disabled. |
| closeOnClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Preserves automatic dismissal by default. For asynchronous actions, set this to false and close the root dialog only after success. |

### UiAlertDialogCancelComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; | Defaults the secondary action to an outline button unless the caller selects another variant. |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| type | input | import("@angular/core").InputSignal&lt;"button" \| "submit" \| "reset"&gt; | Only an explicit `type="submit"` submits the form. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blocks programmatic and keyboard activation when the native button is disabled. |
| closeOnClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Preserves automatic dismissal by default. For asynchronous actions, set this to false and close the root dialog only after success. |

### UiAlertDialogMediaComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Customizes the icon and background colors while preserving the 40 px slot. |

## Keyboard interaction

Keys handled by this component family include `Escape`.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/alert-dialog-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background p-3 text-foreground sm:p-4">
    <div class="flex flex-wrap gap-3">
        <ui-alert-dialog>
            <ui-alert-dialog-trigger>
                <button uiButton variant="outline">Default confirmation</button>
            </ui-alert-dialog-trigger>
            <ui-alert-dialog-content>
                <ui-alert-dialog-header>
                    <ui-alert-dialog-title>Continue with this action?</ui-alert-dialog-title>
                    <ui-alert-dialog-description>
                        Check the details before confirming. Clicking outside gently reminds you to
                        make a choice.
                    </ui-alert-dialog-description>
                </ui-alert-dialog-header>
                <ui-alert-dialog-footer>
                    <button uiAlertDialogCancel>Cancel</button>
                    <button uiAlertDialogAction (click)="status.set('Action confirmed')">
                        Continue
                    </button>
                </ui-alert-dialog-footer>
            </ui-alert-dialog-content>
        </ui-alert-dialog>
        <ui-alert-dialog>
            <ui-alert-dialog-trigger>
                <button uiButton variant="outline">Compact with icon</button>
            </ui-alert-dialog-trigger>
            <ui-alert-dialog-content size="sm">
                <ui-alert-dialog-header>
                    <ui-alert-dialog-media>
                        <ui-icon [icon]="bellIcon" />
                    </ui-alert-dialog-media>
                    <ui-alert-dialog-title>Allow notifications?</ui-alert-dialog-title>
                    <ui-alert-dialog-description>
                        Receive updates about important order changes.
                    </ui-alert-dialog-description>
                </ui-alert-dialog-header>
                <ui-alert-dialog-footer>
                    <button uiAlertDialogCancel>Later</button>
                    <button uiAlertDialogAction (click)="status.set('Notifications enabled')">
                        Allow
                    </button>
                </ui-alert-dialog-footer>
            </ui-alert-dialog-content>
        </ui-alert-dialog>
        <ui-alert-dialog>
            <ui-alert-dialog-trigger>
                <button uiButton variant="destructive">Delete draft</button>
            </ui-alert-dialog-trigger>
            <ui-alert-dialog-content>
                <ui-alert-dialog-header>
                    <ui-alert-dialog-media class="bg-destructive/10 text-destructive">
                        <ui-icon [icon]="trashIcon" />
                    </ui-alert-dialog-media>
                    <ui-alert-dialog-title>Delete draft?</ui-alert-dialog-title>
                    <ui-alert-dialog-description>
                        The draft will be removed from this demo. Other data remains available.
                    </ui-alert-dialog-description>
                </ui-alert-dialog-header>
                <ui-alert-dialog-footer>
                    <button uiAlertDialogCancel>Cancel</button>
                    <button
                        uiAlertDialogAction
                        variant="destructive"
                        (click)="status.set('Draft deleted in this demo')"
                    >
                        Delete
                    </button>
                </ui-alert-dialog-footer>
            </ui-alert-dialog-content>
        </ui-alert-dialog>
        <ui-alert-dialog [(open)]="asyncOpen">
            <ui-alert-dialog-trigger>
                <button uiButton variant="outline">Waiting for the result</button>
            </ui-alert-dialog-trigger>
            <ui-alert-dialog-content [closeOnEscape]="!saving()">
                <ui-alert-dialog-header>
                    <ui-alert-dialog-media>
                        <ui-icon [icon]="shieldIcon" />
                    </ui-alert-dialog-media>
                    <ui-alert-dialog-title>Save settings?</ui-alert-dialog-title>
                    <ui-alert-dialog-description>
                        The dialog closes when the local action completes.
                    </ui-alert-dialog-description>
                </ui-alert-dialog-header>
                <ui-alert-dialog-footer>
                    <button uiAlertDialogCancel [disabled]="saving()">Cancel</button>
                    <button
                        uiAlertDialogAction
                        [closeOnClick]="false"
                        [disabled]="saving()"
                        (click)="save()"
                    >
                        {{ saving() ? 'Saving…' : 'Save' }}
                    </button>
                </ui-alert-dialog-footer>
            </ui-alert-dialog-content>
        </ui-alert-dialog>
        <ui-alert-dialog size="lg">
            <ui-alert-dialog-trigger>
                <button uiButton variant="outline">Long content</button>
            </ui-alert-dialog-trigger>
            <ui-alert-dialog-content>
                <ui-alert-dialog-header>
                    <ui-alert-dialog-title>Check the terms</ui-alert-dialog-title>
                    <ui-alert-dialog-description>
                        Content scrolls inside the dialog while the document keeps its position.
                    </ui-alert-dialog-description>
                </ui-alert-dialog-header>
                <ui-alert-dialog-body>
                    @for (index of paragraphs; track index) {
                        <p class="mb-4">
                            Item {{ index }}. Review the details and confirm only after reviewing
                            it.
                        </p>
                    }
                </ui-alert-dialog-body>
                <ui-alert-dialog-footer>
                    <button uiAlertDialogCancel>Cancel</button>
                    <button uiAlertDialogAction>Read</button>
                </ui-alert-dialog-footer>
            </ui-alert-dialog-content>
        </ui-alert-dialog>
        <div dir="rtl">
            <ui-alert-dialog>
                <ui-alert-dialog-trigger>
                    <button uiButton variant="outline">تأكيد الإجراء</button>
                </ui-alert-dialog-trigger>
                <ui-alert-dialog-content>
                    <ui-alert-dialog-header>
                        <ui-alert-dialog-media>
                            <ui-icon [icon]="bellIcon" />
                        </ui-alert-dialog-media>
                        <ui-alert-dialog-title>تفعيل الإشعارات؟</ui-alert-dialog-title>
                        <ui-alert-dialog-description>
                            تلقي إشعارات حول التغييرات المهمة.
                        </ui-alert-dialog-description>
                    </ui-alert-dialog-header>
                    <ui-alert-dialog-footer>
                        <button uiAlertDialogCancel>إلغاء</button>
                        <button uiAlertDialogAction>متابعة</button>
                    </ui-alert-dialog-footer>
                </ui-alert-dialog-content>
            </ui-alert-dialog>
        </div>
    </div>
    <button
        uiButton
        variant="outline"
        class="mt-6"
        [attr.aria-pressed]="dark()"
        (click)="dark.set(!dark())"
    >
        Dark Alert Dialog theme
    </button>
    <p class="mt-3 text-sm text-muted-foreground" role="status">{{ status() }}</p>
</div>
```

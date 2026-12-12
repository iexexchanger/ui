# Alert Dialog

Build a confirmation dialog with the layout of [shadcn/ui Base Nova](https://ui.shadcn.com/docs/components/base/alert-dialog) and the interaction model of [Base UI Alert Dialog](https://base-ui.com/react/components/alert-dialog). See the original [alert-dialog.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/alert-dialog.tsx) and the license in `LICENSE.upstream.md`.

```html
<ui-alert-dialog [(open)]="confirmationOpen">
    <ui-alert-dialog-trigger>
        <button uiButton variant="outline">Delete draft</button>
    </ui-alert-dialog-trigger>
    <ui-alert-dialog-content>
        <ui-alert-dialog-header>
            <ui-alert-dialog-title>Delete draft?</ui-alert-dialog-title>
            <ui-alert-dialog-description>This will delete the contents of your draft.</ui-alert-dialog-description>
        </ui-alert-dialog-header>
        <ui-alert-dialog-footer>
            <button uiAlertDialogCancel>Cancel</button>
            <button uiAlertDialogAction variant="destructive" (click)="removeDraft()">Delete</button>
        </ui-alert-dialog-footer>
    </ui-alert-dialog-content>
</ui-alert-dialog>
```

## Appearance

With `size="default"`, Content has a maximum width of 320 px on narrow screens and 384 px at viewport widths of 640 px or more. `size="sm"` stays at 320 px and places two buttons in separate columns. The legacy `lg` option allows up to 672 px for longer content. The size on Content overrides the legacy root size.

The dialog stays centered with 16 px of clearance on each side. Its height is capped in `dvh` units, and the content scrolls internally. The backdrop is 10% black with a 2 px blur. The panel uses popover tokens and a thin border, with a muted/50 background behind the footer actions.

`ui-alert-dialog-media` reserves a 40 px icon slot beside the title on wide screens at the default size. On mobile and in compact dialogs, it sits above the text. Lucide icons are 24 px. Font Awesome icons use a 20 px optical size. The portal inherits the theme and RTL direction.

## Outside clicks and motion

By default, clicking outside **keeps the dialog open** and plays a 620 ms spring animation. Each click restarts the animation. It runs independently of the panel’s enter and exit transforms.

Set `animateOnBlockedOutsideInteract=false` to disable only this feedback or `closeOnInteractOutside=true` to allow backdrop clicks to dismiss the dialog. Both `(interactOutside)` and `(blockedInteractOutside)` remain available. The usual 100 ms fade and scale transitions respect `prefers-reduced-motion`.

## Actions, focus, and cleanup

Use `button[uiAlertDialogAction]` or `button[uiAlertDialogCancel]` on native buttons. The legacy `ui-alert-dialog-action` and `ui-alert-dialog-cancel` elements also work. **Do not combine uiButton with uiAlertDialogAction or uiAlertDialogCancel on the same button.** Both directives already include Button styling. They support `variant`, `size`, `disabled`, `type`, `class`, and `closeOnClick`.

The default remains `closeOnClick=true` for compatibility. For asynchronous confirmation, set it to false, disable the actions while the request is pending, and update `open` on success. Calling `preventDefault()` in the click handler also cancels automatic dismissal. Disabled actions block application handlers even for clicks sent with dispatchEvent.

The dialog sets `role="alertdialog"` and aria-modal and references the actual title and description IDs. Initial focus goes to `cdkFocusInitial` or, by default, the safer cancel action. Tab stays inside the dialog. Escape closes it when `closeOnEscape=true`. Unless you set `restoreFocus=false`, focus returns after the exit animation to the trigger or to the previously focused element for programmatic opens.

Reopening cancels the exit timer. If navigation removes the CDK overlay, the open state stays in sync. Destroying the component releases the portal, scroll lock, and animation timers.

See the examples at `/overlays#alert-dialog-examples`.

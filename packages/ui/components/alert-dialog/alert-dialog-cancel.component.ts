import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { UiButtonVariant } from '../button';
import { ALERT_DIALOG_BUTTON_TEMPLATE, UiAlertDialogButtonBase } from './alert-dialog-button';

/**
 * Cancels the action with a native button. `button[uiAlertDialogCancel]` styles the host directly.
 * The legacy tag renders one button. Disabled checks run before application handlers, which can
 * cancel the click or set `closeOnClick` to false for asynchronous actions.
 */
@Component({
    selector: 'ui-alert-dialog-cancel, button[uiAlertDialogCancel]',
    imports: [NgTemplateOutlet],
    template: ALERT_DIALOG_BUTTON_TEMPLATE,
    styles: [':host:not(button) { display: contents; }'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogCancelComponent extends UiAlertDialogButtonBase {
    protected override readonly slot = 'alert-dialog-cancel' as const;
    /**
     * Defaults the secondary action to an outline button unless the caller selects another variant.
     */
    override readonly variant = input<UiButtonVariant>('outline');
}

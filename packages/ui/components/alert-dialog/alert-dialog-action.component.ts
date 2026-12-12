import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ALERT_DIALOG_BUTTON_TEMPLATE, UiAlertDialogButtonBase } from './alert-dialog-button';

/**
 * Confirms the action with a native button. `button[uiAlertDialogAction]` styles the host directly.
 * The legacy tag renders one button. Disabled checks run before application handlers, which can
 * cancel the click or set `closeOnClick` to false for asynchronous actions.
 */
@Component({
    selector: 'ui-alert-dialog-action, button[uiAlertDialogAction]',
    imports: [NgTemplateOutlet],
    template: ALERT_DIALOG_BUTTON_TEMPLATE,
    styles: [':host:not(button) { display: contents; }'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogActionComponent extends UiAlertDialogButtonBase {
    protected override readonly slot = 'alert-dialog-action' as const;
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiAlertDialogButtonBase } from './alert-dialog-button';

/**
 * Confirms the action with a native button. `button[uiAlertDialogAction]` styles the host directly.
 * Disabled checks run before application handlers, which can
 * cancel the click or set `closeOnClick` to false for asynchronous actions.
 */
@Component({
    selector: 'button[uiAlertDialogAction]',
    template: '<ng-content />',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogActionComponent extends UiAlertDialogButtonBase {
    protected override readonly slot = 'alert-dialog-action' as const;
}

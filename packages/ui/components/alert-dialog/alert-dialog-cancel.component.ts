import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { UiButtonVariant } from '../button';
import { UiAlertDialogButtonBase } from './alert-dialog-button';

/**
 * Cancels the action with a native button. `button[uiAlertDialogCancel]` styles the host directly.
 * Disabled checks run before application handlers, which can
 * cancel the click or set `closeOnClick` to false for asynchronous actions.
 */
@Component({
    selector: 'button[uiAlertDialogCancel]',
    template: '<ng-content />',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogCancelComponent extends UiAlertDialogButtonBase {
    protected override readonly slot = 'alert-dialog-cancel' as const;
    /**
     * Defaults the secondary action to an outline button unless the caller selects another variant.
     */
    override readonly variant = input<UiButtonVariant>('outline');
}

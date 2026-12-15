import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogFooterComponent,
    UiDialogHeaderComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import { UiFieldComponent, UiFieldGroupComponent } from '@ui/components/field';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';

/**
 * Keeps saved values local to this preview. Resetting the native form on open discards
 * unfinished edits after Cancel, Escape, an outside press, or the corner close button.
 */
@Component({
    selector: 'iex-dialog-preview',
    imports: [
        UiButtonComponent,
        UiDialogCloseDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogDescriptionComponent,
        UiDialogFooterComponent,
        UiDialogHeaderComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
        UiFieldComponent,
        UiFieldGroupComponent,
        UiInputDirective,
        UiLabelDirective,
    ],
    templateUrl: './dialog-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogPreviewComponent {
    protected readonly profile = signal({ name: 'Anna Demina', username: '@anna' });

    /**
     * Saves only after native validation succeeds. Enter and the submit button follow the
     * same path and the dialog restores focus to its trigger.
     *
     * @param event Native form submission to handle without navigating away.
     * @param dialog Owner of the edit form.
     * @param name Display name for the next opening.
     * @param username Profile handle for the next opening.
     */
    protected saveProfile(
        event: SubmitEvent,
        dialog: UiDialogComponent,
        name: string,
        username: string,
    ): void {
        event.preventDefault();
        this.profile.set({ name, username });
        dialog.closeDialog();
    }
}

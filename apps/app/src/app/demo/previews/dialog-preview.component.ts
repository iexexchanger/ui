import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiDialogComponent,
    UiDialogTriggerDirective,
    UiDialogContentComponent,
    UiDialogTitleComponent,
    UiDialogDescriptionComponent,
} from '@ui/components/dialog';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';

/**
 * The Dialog preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-dialog-preview',
    imports: [
        UiDialogComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogDescriptionComponent,
        UiButtonComponent,
        UiInputDirective,
        UiLabelDirective,
    ],
    templateUrl: './dialog-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogPreviewComponent {}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiAttachmentComponent,
    UiAttachmentMediaComponent,
    UiAttachmentContentComponent,
    UiAttachmentTitleComponent,
    UiAttachmentDescriptionComponent,
    UiAttachmentActionsComponent,
    UiAttachmentActionDirective,
} from '@ui/components/attachment';

/**
 * The Attachment preview delegates removal to the data owner. Projected content retains native
 * article and button semantics.
 */
@Component({
    selector: 'iex-attachment-preview',
    imports: [
        UiAttachmentComponent,
        UiAttachmentMediaComponent,
        UiAttachmentContentComponent,
        UiAttachmentTitleComponent,
        UiAttachmentDescriptionComponent,
        UiAttachmentActionsComponent,
        UiAttachmentActionDirective,
    ],
    templateUrl: './attachment-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttachmentPreviewComponent {
    protected readonly removed = signal(false);
}

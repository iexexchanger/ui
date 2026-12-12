import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiAttachmentComponent,
    UiAttachmentGroupComponent,
    UiAttachmentMediaComponent,
    UiAttachmentContentComponent,
    UiAttachmentTitleComponent,
    UiAttachmentDescriptionComponent,
    UiAttachmentActionsComponent,
    UiAttachmentActionDirective,
    type UiAttachmentState,
} from '@ui/components/attachment';

/**
 * Displays controlled attachment states without network transfers. The host updates state in
 * response to public remove and retry events.
 */
@Component({
    selector: 'iex-attachment-examples',
    imports: [
        UiButtonComponent,
        UiAttachmentComponent,
        UiAttachmentGroupComponent,
        UiAttachmentMediaComponent,
        UiAttachmentContentComponent,
        UiAttachmentTitleComponent,
        UiAttachmentDescriptionComponent,
        UiAttachmentActionsComponent,
        UiAttachmentActionDirective,
    ],
    template: `
        <div class="w-full space-y-4">
            <ui-attachment-group>
                @if (attached()) {
                    <article
                        uiAttachment
                        [state]="state()"
                        [progress]="progress()"
                        (removeRequested)="attached.set(false)"
                        (retryRequested)="restart()"
                    >
                        <ui-attachment-media>
                            <span class="text-xs font-semibold">PDF</span>
                        </ui-attachment-media>
                        <ui-attachment-content>
                            <ui-attachment-title>Annual report.pdf</ui-attachment-title>
                            <ui-attachment-description>
                                PDF document · 245 KB
                            </ui-attachment-description>
                        </ui-attachment-content>
                        <ui-attachment-actions>
                            <button uiAttachmentAction action="retry">Retry</button>
                            <button uiAttachmentAction action="remove">Remove</button>
                        </ui-attachment-actions>
                    </article>
                }
            </ui-attachment-group>
            <div class="flex flex-wrap gap-2">
                <button uiButton variant="outline" (click)="advance()">Advance progress</button>
                <button uiButton variant="outline" (click)="state.set('error')">Show error</button>
                <button uiButton variant="outline" (click)="restart()">Restore file</button>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttachmentExamplesComponent {
    protected readonly attached = signal(true);
    protected readonly state = signal<UiAttachmentState>('uploading');
    protected readonly progress = signal(25);

    /**
     * Restores the attachment card to the start of the simulated upload.
     */
    protected restart(): void {
        this.attached.set(true);
        this.progress.set(0);
        this.state.set('uploading');
    }

    /**
     * Updates local progress to demonstrate a determinate indicator.
     */
    protected advance(): void {
        const next = Math.min(100, this.progress() + 25);
        this.progress.set(next);
        this.state.set(next === 100 ? 'done' : 'uploading');
    }
}

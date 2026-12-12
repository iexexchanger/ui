import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { AttachmentExamplesComponent } from '../../pages/attachment-examples.component';

/**
 * Loads the Attachment example on its own. The section overview reuses its layout, description,
 * and source.
 */
@Component({
    selector: 'iex-attachment-detailed-examples',
    imports: [ExampleCardComponent, AttachmentExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Attachment"
            description="Track a PDF upload, simulate a failure, and retry or remove the file."
            packageName="@ui/components/attachment"
        >
            <iex-attachment-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttachmentDetailedExamplesComponent {}

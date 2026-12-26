import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiMediaGalleryComponent } from '@ui/components/media-gallery';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Open images at full height, zoom and move between slides.
 */
@Component({
    selector: 'iex-media-gallery-detailed-examples',
    imports: [ExampleCardComponent, UiMediaGalleryComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Media Gallery"
            packageName="@ui/components/media-gallery"
            description="Open images at full height, zoom and move between slides."
        >
            <div class="grid w-full min-w-0 grid-cols-1 gap-3">
                <ui-media-gallery label="View logo variants" [images]="images" />
            </div>
        </iex-example-card>
    `,
})
export class MediaGalleryDetailedExamplesComponent {
    protected readonly images = [
        { src: 'brand/icon.svg', alt: 'iEX symbol' },
        { src: 'brand/logo.svg', alt: 'iEX UI logotype' },
    ];
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiImageCropperComponent } from '@ui/components/image-cropper';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * The embedded illustration loads locally. Its contrasting layers make crop movement visible
 * along both axes.
 */
const landscape = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600">
    <defs>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
            <stop stop-color="#5b6491"/>
            <stop offset=".65" stop-color="#fcbbb2"/>
        </linearGradient>
    </defs>
    <rect width="960" height="600" fill="url(#sky)"/>
    <circle cx="570" cy="218" r="85" fill="#fff1c2"/>
    <path d="M0 338L155 160L308 365L415 235L552 340L781 120L960 330V600H0Z" fill="#7979a2"/>
    <path d="M0 250L240 403L420 315L618 415L853 235L960 330V600H0Z" fill="#465576"/>
    <path d="M0 410H960V600H0Z" fill="#658b9b"/>
    <path d="M310 465H623M411 518H650M360 437H710M254 540H433" stroke="#fbd8c5" stroke-width="6"/>
    <path d="M0 310L384 600H0ZM700 600L960 420V600Z" fill="#193b53"/>
</svg>`;

/**
 * Encodes a small crop locally. Moving or resizing the frame changes the selected pixels
 * without uploading a file.
 */
@Component({
    selector: 'iex-image-cropper-detailed-examples',
    imports: [ExampleCardComponent, UiImageCropperComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Image Cropper"
            description="Move and zoom the image, then create a PNG from the visible area."
            packageName="@ui/components/image-cropper"
        >
            <div class="grid w-full max-w-sm min-w-0 gap-3">
                <ui-image-cropper
                    #editor
                    [src]="source"
                    [ratio]="4 / 3"
                    alt="Sunset over a mountain lake"
                    label="Crop image"
                    zoomLabel="Zoom"
                    resetLabel="Reset"
                    hint="Use arrow keys to pan and + or − to zoom."
                    (ready)="loaded.set(true)"
                    (cropChange)="message.set('')"
                />
                <div class="flex flex-wrap items-center gap-2 text-sm">
                    <button
                        type="button"
                        class="rounded-md bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50"
                        [disabled]="!loaded() || busy()"
                        (click)="encode(editor)"
                    >
                        Create PNG
                    </button>
                    <span role="status">{{ message() }}</span>
                </div>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageCropperDetailedExamplesComponent {
    protected readonly source = 'data:image/svg+xml,' + encodeURIComponent(landscape);
    protected readonly loaded = signal(false);
    protected readonly busy = signal(false);
    protected readonly message = signal('');

    /**
     * Encodes the current crop and reports its file size. The browser can reclaim the Blob
     * after the call because the example creates no object URL.
     */
    protected async encode(editor: UiImageCropperComponent): Promise<void> {
        this.busy.set(true);
        try {
            const blob = await editor.exportBlob({ width: 320 });
            this.message.set('320 × 240 PNG · ' + blob.size + ' bytes');
        } catch {
            this.message.set('Could not encode the selected crop.');
        } finally {
            this.busy.set(false);
        }
    }
}

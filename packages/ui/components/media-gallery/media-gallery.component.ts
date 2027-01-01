import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    Directive,
    computed,
    input,
    linkedSignal,
    model,
    output,
    signal,
} from '@angular/core';
import {
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '../dialog';

/**
 * Source URLs come from the application. Use an informative alternative for every image.
 */
export interface UiGalleryImage {
    readonly src: string;
    readonly alt: string;
}

/**
 * A focused slide or zoom button must stay in the dialog when it reaches its limit.
 * Defer native disabling until blur and reject subsequent clicks in the meantime.
 * An unavailable button that never had focus stays out of the tab order.
 *
 * @internal
 */
@Directive({
    selector: 'button[uiGalleryDisabled]',
    host: {
        '[disabled]': 'disabled() && !focused()',
        '[attr.aria-disabled]': 'disabled() && focused() ? "true" : null',
        '(focus)': 'focused.set(true)',
        '(blur)': 'focused.set(false)',
        '(click)': 'activate($event)',
    },
})
class UiGalleryControlDirective {
    readonly disabled = input.required<boolean>({ alias: 'uiGalleryDisabled' });
    readonly activated = output<void>();
    protected readonly focused = signal(false);

    /**
     * Handles pointer and keyboard activation through the button's native click.
     * Do not bubble a disabled action to a parent listening for gallery clicks.
     *
     * @param event Native activation of the slide or zoom control.
     */
    protected activate(event: MouseEvent): void {
        if (this.disabled()) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        this.activated.emit();
    }
}

/**
 * A full-screen viewer for one image or a sequence. Zoom increases the image's scrollable
 * layout size. Only a magnified image joins the dialog's tab order for native keyboard
 * scrolling. Horizontal flicks change slides only at fit size.
 * Reaching either limit leaves focus on the control that moved the image. The zoom
 * actions wrap together when the dialog is too narrow for a single row.
 */
@Component({
    selector: 'ui-media-gallery,ui-image-viewer',
    imports: [
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
        UiGalleryControlDirective,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-dialog (openChange)="zoom.set(1)">
            <button type="button" uiDialogTrigger [disabled]="!image()">
                {{ localizedLabel() }}
            </button>
            <ui-dialog-content presentation="fullscreen">
                <ui-dialog-title>{{ localizedLabel() }}</ui-dialog-title>
                @if (image(); as item) {
                    @let magnified = zoom() > 1;
                    <div
                        class="window"
                        [attr.tabindex]="magnified ? 0 : null"
                        [attr.role]="magnified ? 'region' : null"
                        [attr.aria-label]="magnified ? item.alt.trim() || localizedLabel() : null"
                        (touchstart)="start($event)"
                        (touchend)="finish($event)"
                        (touchcancel)="cancel()"
                    >
                        <img
                            [src]="item.src"
                            [alt]="item.alt"
                            [style.width.%]="100 * zoom()"
                            [style.height.%]="100 * zoom()"
                        />
                    </div>
                    <div class="controls">
                        <button
                            type="button"
                            [uiGalleryDisabled]="position() <= 0"
                            (activated)="index.set(position() - 1)"
                        >
                            {{ localizedPreviousLabel() }}
                        </button>
                        <output dir="ltr">{{ position() + 1 }} / {{ images().length }}</output>
                        <button
                            type="button"
                            [uiGalleryDisabled]="position() + 1 >= images().length"
                            (activated)="index.set(position() + 1)"
                        >
                            {{ localizedNextLabel() }}
                        </button>
                        <div class="zoom">
                            <button
                                type="button"
                                [uiGalleryDisabled]="zoom() === 1"
                                [attr.aria-label]="localizedZoomOutLabel()"
                                (activated)="zoom.set(zoom() - 1)"
                            >
                                −
                            </button>
                            <button
                                type="button"
                                [uiGalleryDisabled]="zoom() === 4"
                                [attr.aria-label]="localizedZoomInLabel()"
                                (activated)="zoom.set(zoom() + 1)"
                            >
                                +
                            </button>
                        </div>
                    </div>
                }
            </ui-dialog-content>
        </ui-dialog>
    `,
    styles: `
        button {
            border: 1px solid var(--border);
            border-radius: var(--radius);
            padding: 0.5rem 0.75rem;
            min-inline-size: 44px;
            min-block-size: 44px;
            overflow-wrap: anywhere;
        }
        button:disabled,
        button[aria-disabled='true'] {
            opacity: 0.5;
        }
        .window {
            height: 55dvh;
            overflow: auto;
            overscroll-behavior: contain;
            min-width: 0;
        }
        .window:focus-visible {
            /* Keep the focus ring distinct from the dialog in low-contrast palettes. */
            outline: 2px solid color-mix(in oklab, var(--ring) 80%, var(--foreground));
            outline-offset: 2px;
        }
        img {
            max-width: none;
            object-fit: contain;
        }
        .controls,
        .zoom {
            display: flex;
            gap: 0.5rem;
        }
        .controls {
            align-items: center;
            flex-wrap: wrap;
            justify-content: center;
        }
        .controls button {
            /* Give space back to labels before wrapping, keeping the 44 px targets. */
            padding-inline: min(0.75rem, 4%);
        }
        output {
            font-variant-numeric: tabular-nums;
        }
    `,
})
export class UiMediaGalleryComponent {
    /**
     * Slides in reading order. An empty array disables the trigger. After zooming in,
     * press Tab to reach the scrollable image and use the arrow keys to pan. Its
     * alternative text names this region, with the gallery label as a fallback.
     */
    readonly images = input.required<readonly UiGalleryImage[]>();
    /** Selected zero-based position. The display clamps stale indexes after removal. */
    readonly index = model(0);
    /** Name of both the trigger and the dialog. */
    readonly label = input('Image gallery');
    protected readonly localizedLabel = uiLabel(
        this.label,
        'ui.mediaGallery.label',
        'Image gallery',
        'Галерея изображений',
    );
    /** Localized controls for non-gesture navigation. */
    readonly previousLabel = input('Previous');
    protected readonly localizedPreviousLabel = uiLabel(
        this.previousLabel,
        'ui.mediaGallery.previousLabel',
        'Previous',
        'Назад',
    );
    /** Label for advancing one slide. */
    readonly nextLabel = input('Next');
    protected readonly localizedNextLabel = uiLabel(
        this.nextLabel,
        'ui.mediaGallery.nextLabel',
        'Next',
        'Далее',
    );
    /** Accessible name for magnification. */
    readonly zoomInLabel = input('Zoom in');
    protected readonly localizedZoomInLabel = uiLabel(
        this.zoomInLabel,
        'ui.mediaGallery.zoomInLabel',
        'Zoom in',
        'Увеличить',
    );
    /** Accessible name for reducing magnification. */
    readonly zoomOutLabel = input('Zoom out');
    protected readonly localizedZoomOutLabel = uiLabel(
        this.zoomOutLabel,
        'ui.mediaGallery.zoomOutLabel',
        'Zoom out',
        'Уменьшить',
    );
    protected readonly position = computed(() =>
        Math.max(0, Math.min(this.images().length - 1, Math.floor(this.index()))),
    );
    protected readonly image = computed(() => this.images()[this.position()]);
    protected readonly zoom = linkedSignal(() => {
        this.image();
        return 1;
    });
    private origin: Touch | null = null;

    /**
     * Ignore a second finger so browser zoom remains available.
     */
    protected start(event: TouchEvent): void {
        this.origin =
            event.touches.length === 1 && this.zoom() === 1 ? event.touches.item(0) : null;
    }
    /**
     * Drop interrupted swipes without changing the slide.
     */
    protected cancel(): void {
        this.origin = null;
    }
    /**
     * Respect the reading direction and require a horizontal gesture.
     */
    protected finish(event: TouchEvent): void {
        const first = this.origin;
        this.cancel();
        const end = event.changedTouches.item(0);
        if (!first || !end || first.identifier !== end.identifier || this.zoom() !== 1) return;
        const dx = end.clientX - first.clientX;
        if (Math.abs(dx) < 50 || Math.abs(dx) <= Math.abs(end.clientY - first.clientY)) return;
        const rtl =
            event.currentTarget instanceof Element && event.currentTarget.matches(':dir(rtl)');
        const next = this.position() + (dx > 0 === rtl ? 1 : -1);
        if (this.images()[next]) this.index.set(next);
    }
}

export { UiMediaGalleryComponent as UiImageViewerComponent };

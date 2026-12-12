import { isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    PLATFORM_ID,
    afterRenderEffect,
    computed,
    effect,
    inject,
    input,
    signal,
} from '@angular/core';
import { cn } from '../../utils';

/**
 * Displays an external `src` or a temporary Blob URL. An explicit `src` takes precedence, including
 * an empty string to hide the image. Creating the Blob URL after browser rendering keeps server and
 * initial client markup identical. Source changes replace the image and discard stale error
 * handlers. Only URLs created here are revoked on replacement or destruction.
 */
@Component({
    selector: 'ui-attachment-preview',
    template: `
        @for (source of previewSources(); track source) {
            <img
                [src]="source"
                [alt]="alt()"
                loading="lazy"
                decoding="async"
                class="size-full object-cover"
                [attr.data-error]="failed() ? '' : null"
                (error)="onError()"
            />
        }
    `,
    host: {
        'data-slot': 'attachment-preview',
        '[attr.data-error]': 'failed() ? "" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAttachmentPreviewComponent {
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly objectUrl = signal<string | null>(null);
    protected readonly failed = signal(false);
    /** The application owns external URLs. Set this to `null` to allow a Blob fallback. */
    readonly src = input<string | null>(null);
    /** Keeps Blob and File objects local. They are never uploaded or serialized during SSR. */
    readonly file = input<Blob | null>(null);
    /** An empty alt marks the image as decorative. The title supplies the file name. */
    readonly alt = input('');
    /** CSS classes that control the preview's shape and dimensions. */
    readonly className = input('', { alias: 'class' });
    protected readonly resolvedSrc = computed(() => this.src() ?? this.objectUrl());
    protected readonly previewSources = computed<readonly string[]>(() => {
        const source = this.resolvedSrc();
        return source ? [source] : [];
    });
    protected readonly hostClass = computed(() =>
        cn(
            'inline-flex size-[var(--ui-attachment-media-size,3rem)] shrink-0 overflow-hidden rounded-md bg-muted',
            this.className(),
        ),
    );

    /**
     * Creates and releases object URLs in the browser. Checks API availability for SSR, older
     * WebViews, and test DOMs.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            const file = this.file();
            const src = this.src();
            const urls = this.element.ownerDocument.defaultView?.URL;
            this.objectUrl.set(null);
            if (
                !this.browser ||
                src !== null ||
                !file ||
                typeof urls?.createObjectURL !== 'function' ||
                typeof urls.revokeObjectURL !== 'function'
            )
                return;
            const url = urls.createObjectURL(file);
            this.objectUrl.set(url);
            cleanup(() => urls.revokeObjectURL(url));
        });
        effect(() => {
            this.resolvedSrc();
            this.failed.set(false);
        });
    }

    /**
     * Records an image error without changing the application's file state.
     */
    protected onError(): void {
        this.failed.set(true);
    }
}

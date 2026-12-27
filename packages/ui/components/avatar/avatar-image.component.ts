import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    PLATFORM_ID,
    afterRenderEffect,
    booleanAttribute,
    computed,
    effect,
    forwardRef,
    inject,
    input,
    linkedSignal,
    output,
    untracked,
    viewChild,
} from '@angular/core';

import { cn } from '../../utils';
import { UI_IMAGE_LOADING } from '../../utils/image-loading';
import { UI_AVATAR_IMAGE_STATE } from './avatar.tokens';
import type { UiAvatarImageState } from './avatar.tokens';
import type { UiAvatarImageLoadingStatus, UiAvatarReferrerPolicy } from './avatar.types';

/**
 * Immutable settings for a single load. Object identity distinguishes the current request from
 * stale events, even when the URL changes from A to B and back to A.
 */
interface AvatarImageRequest {
    readonly key: string;
    readonly src: string | null;
    readonly srcSet: string | null;
    readonly sizes: string | null;
    readonly crossOrigin: '' | 'anonymous' | 'use-credentials' | null;
    readonly referrerPolicy: UiAvatarReferrerPolicy | null;
    readonly fetchPriority: 'auto' | 'high' | 'low';
    readonly inPlace: boolean;
}

/**
 * Supports preloading or loading in the rendered image. Browser work starts after rendering and
 * never runs on the server. A failed image and its alt text stay hidden so the fallback
 * provides the accessible name until loading succeeds. The performance profile only sets the
 * initial loading policy, so changing system preferences cannot restart a request.
 */
@Component({
    selector: 'ui-avatar-image',
    providers: [{ provide: UI_AVATAR_IMAGE_STATE, useExisting: forwardRef(() => UiAvatarImageComponent) }],
    template: `
        @if (request().inPlace || imageLoadingStatus() === 'loaded') {
            @for (current of requests(); track current.key) {
                <img
                    #image
                    data-slot="avatar-image"
                    [class]="imageClass()"
                    [attr.data-loading]="imageLoadingStatus() === 'loading' ? '' : null"
                    [attr.data-error]="imageLoadingStatus() === 'error' ? '' : null"
                    [attr.aria-hidden]="imageLoadingStatus() !== 'loaded' ? 'true' : null"
                    [alt]="alt()"
                    [attr.width]="width()"
                    [attr.height]="height()"
                    [attr.loading]="loading()"
                    [attr.decoding]="decoding()"
                    [attr.fetchpriority]="current.fetchPriority"
                    [attr.crossorigin]="current.crossOrigin"
                    [attr.referrerpolicy]="current.referrerPolicy"
                    [attr.sizes]="current.sizes"
                    [attr.srcset]="current.srcSet"
                    [attr.src]="current.src"
                    (load)="onImageEvent($event, current)"
                    (error)="onImageEvent($event, current)"
                />
            }
        }
    `,
    styles: `
        :host {
            display: contents;
            border-radius: inherit;
        }

        /* Keep the image in the layout. Setting display to none would prevent lazy loading. */
        img[data-loading],
        img[data-error] {
            visibility: hidden;
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAvatarImageComponent implements UiAvatarImageState {
    /**
     * Image URL. An empty value avoids a request for the current page.
     */
    readonly src = input<string | null>(null);

    /**
     * Image candidates, applied before `src` to prevent a redundant request.
     */
    readonly srcSet = input<string | null>(null);

    /**
     * Expected display width used to choose a candidate from `srcSet`.
     */
    readonly sizes = input<string | null>(null);

    /**
     * Alternative text. An empty string marks the image as decorative.
     */
    readonly alt = input<string>('');

    /**
     * `lazy` loads the image in place and skips preloading. A binding takes precedence over the
     * performance profile when the component is created.
     * @defaultValue eager unless the active profile disables preloading
     */
    readonly loading = input<'lazy' | 'eager'>(
        inject(UI_IMAGE_LOADING, { optional: true })?.() ?? 'eager',
    );

    /**
     * Browser hint for image decoding.
     */
    readonly decoding = input<'async' | 'sync' | 'auto'>('async');

    /**
     * Network priority for both preloaded and directly loaded images.
     */
    readonly fetchPriority = input<'auto' | 'high' | 'low'>('auto');

    /**
     * CORS mode. `null` leaves the attribute unset and preserves the browser default.
     */
    readonly crossOrigin = input<'' | 'anonymous' | 'use-credentials' | null>(null);

    /**
     * Allowed values for the request's referrer policy.
     */
    readonly referrerPolicy = input<UiAvatarReferrerPolicy | null>(null);

    /**
     * Intrinsic width. The avatar container controls the displayed size.
     */
    readonly width = input<number | null>(null);

    /**
     * Intrinsic height used to calculate the native aspect ratio.
     */
    readonly height = input<number | null>(null);

    /**
     * Keeps `<img>` in the markup during loading and on error, including in server-rendered
     * HTML. By default the image appears after preloading, as in Base UI.
     */
    readonly keepMounted = input(false, { transform: booleanAttribute });

    /**
     * Applies classes directly to `<img>` rather than its Angular wrapper.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Reports status changes once, even if the browser repeats an event.
     */
    readonly loadingStatusChange = output<UiAvatarImageLoadingStatus>();

    private readonly document = inject(DOCUMENT);
    private readonly image = viewChild<ElementRef<HTMLImageElement>>('image');

    /**
     * Changing the normalized settings immediately invalidates the previous load result.
     */
    protected readonly request = computed<AvatarImageRequest>(
        () => {
            const source = {
                src: this.src()?.trim() || null,
                srcSet: this.srcSet()?.trim() || null,
                sizes: this.sizes()?.trim() || null,
                crossOrigin: this.crossOrigin(),
                referrerPolicy: this.referrerPolicy(),
                fetchPriority: this.fetchPriority(),
                inPlace: this.keepMounted() || this.loading() === 'lazy',
            };
            // The key identifies the resource independently of object identity. JSON keeps
            // values separate even when URLs contain delimiter characters.
            return { ...source, key: JSON.stringify(source) };
        },
        {
            // Reuse the request and its loaded state when normalization yields the same
            // resource. Otherwise, trimming a URL would flash the fallback, emit another
            // notification, and create an unnecessary loader.
            equal: (previous, current) => previous.key === current.key,
        },
    );

    /**
     * Keying the rendered image prevents events from a previous `<img>` from completing the new
     * request.
     */
    protected readonly requests = computed<readonly AvatarImageRequest[]>(() => [this.request()]);

    /**
     * Resets synchronously when the request changes, without an intermediate effect.
     */
    private readonly status = linkedSignal<AvatarImageRequest, UiAvatarImageLoadingStatus>({
        source: this.request,
        computation: (request) => (request.src || request.srcSet ? 'loading' : 'error'),
    });

    /**
     * Exposes read-only state to the container and its consumers.
     */
    readonly imageLoadingStatus = this.status.asReadonly();

    /**
     * The image and fallback share the same space to prevent layout shifts.
     */
    protected readonly imageClass = computed<string>(() =>
        cn('absolute inset-0 aspect-square size-full rounded-[inherit] object-cover', this.className()),
    );

    /**
     * Connects status notifications and client-side image loading.
     *
     * Direct loading handles images that finished before hydration. Each preloader belongs to
     * one request. Cleanup detaches its handlers and discards late results.
     */
    constructor() {
        effect(() => {
            const status = this.imageLoadingStatus();
            untracked(() => this.loadingStatusChange.emit(status));
        });

        if (!isPlatformBrowser(inject(PLATFORM_ID))) {
            return;
        }
        afterRenderEffect((onCleanup) => {
            const request = this.request();
            if (!request.src && !request.srcSet) {
                return;
            }

            if (request.inPlace) {
                const image = this.image()?.nativeElement;
                if (image) {
                    // The load event may have fired before hydration or listener registration.
                    untracked(() => this.resolveCompleteImage(image, request));
                }
                return;
            }

            const image = this.document.createElement('img');
            let cancelled = false;
            /**
             * Complete only the active request. Cleanup blocks late events.
             */
            const settle = (): void => {
                if (!cancelled) {
                    this.resolveCompleteImage(image, request);
                }
            };
            image.addEventListener('load', settle);
            image.addEventListener('error', settle);
            onCleanup(() => {
                cancelled = true;
                image.removeEventListener('load', settle);
                image.removeEventListener('error', settle);
            });

            untracked(() => {
                this.configurePreload(image, request);
                settle();
            });
        });
    }

    /**
     * Configures resource selection before assigning the preload URL.
     *
     * Set request policies, `sizes`, and `srcset` before `src` so the browser never starts a
     * second request with incomplete settings.
     *
     * @param image Image element created for this request.
     * @param request Normalized settings for the current resource.
     */
    private configurePreload(image: HTMLImageElement, request: AvatarImageRequest): void {
        image.decoding = this.decoding();
        image.fetchPriority = request.fetchPriority;
        if (request.crossOrigin !== null) {
            image.crossOrigin = request.crossOrigin;
        }
        if (request.referrerPolicy !== null) {
            image.referrerPolicy = request.referrerPolicy;
        }
        if (request.sizes) {
            image.sizes = request.sizes;
        }
        if (request.srcSet) {
            image.srcset = request.srcSet;
        }
        if (request.src) {
            image.src = request.src;
        }
    }

    /**
     * Checks whether the current image in the template has finished loading.
     *
     * An event alone cannot establish readiness. The shared check verifies `complete` and
     * `naturalWidth` and rejects stale requests.
     *
     * @param event Native `load` or `error` event.
     * @param request Request associated with the template listener.
     */
    protected onImageEvent(event: Event, request: AvatarImageRequest): void {
        const image = this.image()?.nativeElement;
        if (image && event.target === image) {
            this.resolveCompleteImage(image, request);
        }
    }

    /**
     * Records the result of a completed image load for the active request.
     *
     * Late events from an older resource cannot update the current state, even if the URLs
     * match again. Zero `naturalWidth` indicates a loading or decoding error.
     *
     * @param image Image from the template or preloader.
     * @param request Request whose completion is being checked.
     */
    private resolveCompleteImage(image: HTMLImageElement, request: AvatarImageRequest): void {
        if (request !== this.request() || !image.complete) {
            return;
        }
        this.status.set(image.naturalWidth > 0 ? 'loaded' : 'error');
    }
}

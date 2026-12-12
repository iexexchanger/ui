import {
    DestroyRef,
    Injectable,
    PLATFORM_ID,
    computed,
    inject,
    signal,
} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';

import {ViewportRuler} from '@angular/cdk/scrolling';

import type {UiViewportBreakpoint, UiViewportSize} from './viewport.types';

/**
 * Shares viewport measurements across components. CDK ViewportRuler tracks browser changes without
 * per-component resize listeners. The server reports zero dimensions.
 */
@Injectable({
    providedIn: 'root',
})
export class UiViewportService {
    /**
     * Destroy ref.
     */
    private readonly destroyRef = inject(DestroyRef);

    /**
     * CDK viewport ruler.
     */
    private readonly viewportRuler = inject(ViewportRuler);

    /**
     * Browser platform flag.
     */
    private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

    /**
     * Start at zero on the server. Publish only geometry changes so repeated resize events never
     * trigger unnecessary positioning.
     */
    private readonly sizeSignal = signal<UiViewportSize>(
        { width: 0, height: 0 },
        { equal: (previous, next) => previous.width === next.width && previous.height === next.height },
    );

    /**
     * Current viewport dimensions.
     */
    readonly size = this.sizeSignal.asReadonly();

    /**
     * Viewport width in CSS pixels.
     */
    readonly width = computed<number>(() => {
        return this.size().width;
    });

    /**
     * Viewport height in CSS pixels.
     */
    readonly height = computed<number>(() => {
        return this.size().height;
    });

    /**
     * Breakpoint for the current viewport width.
     */
    readonly breakpoint = computed<UiViewportBreakpoint>(() => {
        const width = this.width();

        if (width >= 1536) {
            return '2xl';
        }

        if (width >= 1280) {
            return 'xl';
        }

        if (width >= 1024) {
            return 'lg';
        }

        if (width >= 768) {
            return 'md';
        }

        if (width >= 640) {
            return 'sm';
        }

        return 'xs';
    });

    /**
     * Mobile viewport.
     */
    readonly isMobile = computed<boolean>(() => {
        return this.width() < 768;
    });

    /**
     * Tablet viewport.
     */
    readonly isTablet = computed<boolean>(() => {
        const width = this.width();

        return width >= 768 && width < 1024;
    });

    /**
     * Desktop viewport.
     */
    readonly isDesktop = computed<boolean>(() => {
        return this.width() >= 1024;
    });

    /**
     * Whether the viewport is at least lg.
     */
    readonly isLgUp = computed<boolean>(() => {
        return this.width() >= 1024;
    });

    /**
     * Whether the viewport is at least xl.
     */
    readonly isXlUp = computed<boolean>(() => {
        return this.width() >= 1280;
    });

    /**
     * Read the first browser measurement synchronously from CDK and subscribe until the
     * application injector is destroyed.
     */
    public constructor() {
        if (!this.isBrowser) {
            return;
        }

        this.measure();

        this.viewportRuler
            .change(80)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.measure();
            });
    }

    /**
     * Reads the latest CDK measurement. Keep the existing signal value when the dimensions are
     * unchanged.
     */
    public measure(): void {
        if (!this.isBrowser) {
            return;
        }

        this.sizeSignal.set(this.viewportRuler.getViewportSize());
    }
}

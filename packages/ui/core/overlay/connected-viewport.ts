import type { ViewportMargin } from '@angular/cdk/overlay';

/** Visible bounds in the same CSS coordinate space as getBoundingClientRect. */
export interface UiConnectedOverlayViewport {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
    readonly layoutWidth: number;
    readonly layoutHeight: number;
}

/**
 * Account for the on-screen keyboard and panning during pinch zoom. visualViewport already reports
 * CSS pixels. Multiplying by scale again would break comparisons with DOMRect. Fall back to the
 * layout viewport when needed.
 */
export function getConnectedOverlayViewport(documentRef: Document): UiConnectedOverlayViewport {
    const view = documentRef.defaultView;
    const layoutWidth = documentRef.documentElement.clientWidth || view?.innerWidth || 0;
    const layoutHeight = documentRef.documentElement.clientHeight || view?.innerHeight || 0;
    const visual = view?.visualViewport;
    return {
        left: finite(visual?.offsetLeft, 0),
        top: finite(visual?.offsetTop, 0),
        width: finite(visual?.width, layoutWidth),
        height: finite(visual?.height, layoutHeight),
        layoutWidth,
        layoutHeight,
    };
}

/**
 * Reads effective CSS zoom independently of transform animations and pinch zoom. DOMRect includes
 * CSS zoom, while CSS sizes and translations take unscaled pixels. On older browsers, multiply
 * ancestor zoom values when currentCSSZoom is unavailable.
 * @param element Panel in the current portal tree.
 * @returns Positive scale factor, or one without layout.
 */
export function getConnectedOverlayCssZoom(element: HTMLElement): number {
    const nativeZoom = element.currentCSSZoom;
    if (Number.isFinite(nativeZoom) && nativeZoom > 0) return nativeZoom;
    const view = element.ownerDocument.defaultView;
    if (!view) return 1;
    let zoom = 1;
    for (let current: HTMLElement | null = element; current; current = current.parentElement) {
        const value = view.getComputedStyle(current).zoom;
        const parsed = Number.parseFloat(value);
        if (Number.isFinite(parsed) && parsed > 0) {
            zoom *= value.endsWith('%') ? parsed / 100 : parsed;
        }
    }
    return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

/** Pass obscured viewport edges to CDK as margins before it chooses a side. */
export function getConnectedOverlayViewportMargin(viewport: UiConnectedOverlayViewport, padding: number): ViewportMargin {
    return {
        top: viewport.top + padding,
        bottom: Math.max(0, viewport.layoutHeight - viewport.top - viewport.height) + padding,
        // CDK viewport margins interpret start and end as physical left and right even when anchor
        // alignment is mirrored.
        start: viewport.left + padding,
        end: Math.max(0, viewport.layoutWidth - viewport.left - viewport.width) + padding,
    };
}

/**
 * Shifts the panel inside the padded viewport. If the panel cannot fit,
 * keep its top and left edges visible.
 */
export function constrainConnectedOverlayPosition(
    panel: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
    viewport: Pick<UiConnectedOverlayViewport, 'left' | 'top' | 'width' | 'height'>,
    padding: number,
): { readonly x: number; readonly y: number } {
    const minLeft = viewport.left + padding;
    const minTop = viewport.top + padding;
    const maxLeft = Math.max(minLeft, viewport.left + viewport.width - padding - panel.width);
    const maxTop = Math.max(minTop, viewport.top + viewport.height - padding - panel.height);
    return {
        x: Math.min(Math.max(panel.left, minLeft), maxLeft) - panel.left,
        y: Math.min(Math.max(panel.top, minTop), maxTop) - panel.top,
    };
}

function finite(value: number | undefined, fallback: number): number {
    return value !== undefined && Number.isFinite(value) && value >= 0 ? value : fallback;
}

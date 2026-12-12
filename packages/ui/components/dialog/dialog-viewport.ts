import { EnvironmentInjector, afterNextRender, afterRenderEffect, inject } from '@angular/core';
import type { AfterRenderRef, ElementRef, Signal } from '@angular/core';
import { getConnectedOverlayViewport } from '../../core/overlay/connected-viewport';

const visualProperties = ['top', 'left', 'width', 'height'] as const;

/**
 * Restores the original CSS layout when the keyboard hides or adjustment is disabled. Avoids
 * unnecessary DOM writes during normal operation.
 *
 * @param layer Scroll region for the current portal.
 */
function resetDialogViewport(layer: HTMLElement): void {
    if (!layer.hasAttribute('data-visual-viewport')) {
        return;
    }
    layer.removeAttribute('data-visual-viewport');
    for (const property of visualProperties) {
        layer.style.removeProperty('--ui-dialog-visual-' + property);
    }
}

/**
 * Measures the visual viewport in CSS coordinates. Keep native `100dvh` until keyboard or zoom
 * limits the panel. On scroll, update only changed coordinates on the existing node.
 *
 * @param layer Overlay in the portal's own document.
 */
function updateDialogViewport(layer: HTMLElement): void {
    const bounds = getConnectedOverlayViewport(layer.ownerDocument);
    const constrained = bounds.top > 0 || bounds.left > 0 ||
        bounds.height < bounds.layoutHeight || bounds.width < bounds.layoutWidth;
    if (!constrained || bounds.width === 0 || bounds.height === 0) {
        resetDialogViewport(layer);
        return;
    }

    for (const property of visualProperties) {
        const name = '--ui-dialog-visual-' + property;
        const value = bounds[property] + 'px';
        if (layer.style.getPropertyValue(name) !== value) {
            layer.style.setProperty(name, value);
        }
    }
    if (!layer.hasAttribute('data-visual-viewport')) {
        layer.setAttribute('data-visual-viewport', '');
    }
}

/**
 * Synchronizes both dialog types with the visual viewport after rendering. Batch window and
 * keyboard events into one measurement per render. Remove listeners and cancel pending work on
 * portal replacement, mode changes, or teardown. Render effects do not run during SSR.
 *
 * @param viewport Owner's template query, empty between openings.
 * @param enabled Whether the current dialog should follow visual viewport offsets.
 */
export function bindDialogViewport(
    viewport: Signal<ElementRef<HTMLElement> | undefined>,
    enabled: () => boolean,
): void {
    const injector = inject(EnvironmentInjector);
    afterRenderEffect((cleanup) => {
        const layer = viewport()?.nativeElement;
        if (!layer) {
            return;
        }
        const view = layer.ownerDocument.defaultView;
        const visual = view?.visualViewport;
        if (!enabled() || !view || !visual) {
            resetDialogViewport(layer);
            return;
        }

        const events = new view.AbortController();
        const options = { passive: true, signal: events.signal };
        let pending: AfterRenderRef | undefined;
        /**
         * Batch events from one browser layout update. Read coordinates after resizing settles
         * rather than during an intermediate event.
         */
        const schedule = (): void => {
            pending ??= afterNextRender(() => {
                pending = undefined;
                updateDialogViewport(layer);
            }, { injector });
        };
        visual.addEventListener('resize', schedule, options);
        visual.addEventListener('scroll', schedule, options);
        view.addEventListener('resize', schedule, options);
        cleanup(() => {
            events.abort();
            pending?.destroy();
        });
        updateDialogViewport(layer);
    });
}

import { isPlatformBrowser } from '@angular/common';
import { Overlay } from '@angular/cdk/overlay';
import type { ConnectedPosition, FlexibleConnectedPositionStrategy, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import {
    DestroyRef,
    Injector,
    NgZone,
    PLATFORM_ID,
    ViewContainerRef,
    afterNextRender,
    inject,
    signal,
    untracked,
} from '@angular/core';
import type { AfterRenderRef, TemplateRef } from '@angular/core';
import { Subscription } from 'rxjs';
import { buildConnectedOverlayPositions, getConnectedOverlaySide } from './connected-position';
import type { UiConnectedOverlayAlign, UiConnectedOverlaySide } from './connected-position';
import { registerUiLayer, uiLayerOwnsEvent } from './layer.directive';
import { acquireBodyScrollLock } from './body-scroll-lock';
import { constrainConnectedOverlayPosition, getConnectedOverlayCssZoom, getConnectedOverlayViewport, getConnectedOverlayViewportMargin } from './connected-viewport';
import type { UiConnectedOverlayViewport } from './connected-viewport';
import { UiPortalContext } from './portal-context';

/**
 * Shares one lazy viewport read between panels awaiting their next animation frame. Readers
 * hold no anchor, callback or component references, even if every panel closes before drawing.
 */
const pendingViewports = new WeakMap<Window, () => UiConnectedOverlayViewport>();

/**
 * Returns a reader shared by the pending callbacks of this window. The first read detaches
 * the batch, so later requests cannot reuse stale geometry when frame timestamps are rounded.
 * Synchronous openings read separately because a scroll lock can change the available width.
 *
 * @param view Owner of the scheduled frame, including an iframe.
 * @returns A lazy snapshot of visual and layout viewport dimensions in CSS pixels.
 */
function viewportForNextFrame(view: Window): () => UiConnectedOverlayViewport {
    const pending = pendingViewports.get(view);
    if (pending) return pending;
    let snapshot: UiConnectedOverlayViewport | undefined;
    /**
     * Reads once on the first live panel's frame. The other callbacks retain this reader
     * independently of any later batch.
     */
    const read = (): UiConnectedOverlayViewport => {
        if (!snapshot) {
            pendingViewports.delete(view);
            snapshot = getConnectedOverlayViewport(view.document);
        }
        return snapshot;
    };
    pendingViewports.set(view, read);
    return read;
}

/**
 * Accepts physical sides and logical directions that adapt to RTL.
 */
export type UiAnchoredSide = UiConnectedOverlaySide | 'inline-start' | 'inline-end';

/**
 * Positioning options for one panel. The component effect reads every value so signal changes
 * update the existing portal.
 */
export interface UiAnchoredOverlayOptions {
    readonly open: boolean;
    readonly anchor: HTMLElement | null;
    readonly template: TemplateRef<unknown>;
    readonly side: UiAnchoredSide;
    readonly align: UiConnectedOverlayAlign;
    readonly sideOffset: number;
    readonly alignOffset: number;
    readonly collisionPadding: number;
    /**
     * An explicit boolean lets the panel switch modality without remounting. Omit it for an
     * informational panel that never needs a backdrop.
     */
    readonly modal?: boolean;
    /**
     * Controls scroll locking independently of modality. On touch devices, Select can intercept
     * outside presses while preserving native page scrolling.
     */
    readonly lockScroll?: boolean;
    /**
     * Lets a panel overlap its anchor and use the full viewport height. The owner aligns the
     * selected item in onPosition. Other panels stay within the space on the chosen side.
     */
    readonly overlapAnchor?: boolean | ((anchor: HTMLElement) => boolean);
    /**
     * How long to keep the portal mounted after closing. Match the CSS exit duration.
     */
    readonly exitDuration?: number;
    /**
     * Reports the final position, including edge adjustments. Use this to place the arrow without
     * another resize observer or frame.
     */
    readonly onPosition?: (anchor: HTMLElement, pane: HTMLElement) => void;
    readonly onOpen?: (panel: HTMLElement) => void;
    readonly onPanelChange?: (panel: HTMLElement | null) => void;
    readonly onOutside: (event: MouseEvent) => void;
    readonly onKeydown: (event: KeyboardEvent) => void;
    readonly onDetach: () => void;
}

/**
 * Shared positioning and transitions for anchored panels. On close, disable interaction
 * immediately and keep the DOM for 100 ms by default. Avoid permanent will-change so the
 * browser can release compositing layers.
 */
export const UI_ANCHORED_OVERLAY_STYLES = `
    :host { display: contents; }
    .ui-anchored-overlay {
        max-width: var(--available-width);
        max-height: var(--available-height);
        transform-origin: var(--transform-origin);
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        --ui-popup-x: 0px;
        --ui-popup-y: 0px;
    }
    .ui-anchored-overlay[role="menu"][data-modal-panel] {
        --ui-menu-row-height: 2.75rem;
        width: 100%;
        min-width: 0;
        border-radius: 0;
        box-shadow: none;
        animation: none;
    }
    .ui-anchored-overlay[data-side="top"] { --ui-popup-y: 8px; }
    .ui-anchored-overlay[data-side="bottom"] { --ui-popup-y: -8px; }
    .ui-anchored-overlay[data-side="left"] { --ui-popup-x: 8px; }
    .ui-anchored-overlay[data-side="right"] { --ui-popup-x: -8px; }
    .ui-anchored-overlay[data-state="open"] { animation: ui-anchored-enter 100ms ease-out; }
    .ui-anchored-overlay[data-state="closed"] {
        animation: ui-anchored-exit 100ms ease-in forwards;
        pointer-events: none;
        overflow: hidden;
    }
    @keyframes ui-anchored-enter {
        from { opacity: 0; transform: translate(var(--ui-popup-x), var(--ui-popup-y)) scale(.95); }
        to { opacity: 1; transform: translate(0, 0) scale(1); }
    }
    @keyframes ui-anchored-exit {
        from { opacity: 1; transform: scale(1); }
        to { opacity: 0; transform: scale(.95); }
    }
    @media (prefers-reduced-motion: reduce) {
        .ui-anchored-overlay[data-state] { animation: none; }
    }
`;

/**
 * Manages one panel's portal, position, exit animation, and cleanup. Construct in the owner's
 * injection context. The component owns open state, selection, and semantics. Subscriptions, the
 * resize observer, frames, and the exit timer share the controller's lifetime.
 * Panels in a single window reuse the same viewport geometry for scheduled updates.
 */
export class UiAnchoredOverlay {
    private readonly overlay = inject(Overlay);
    private readonly container = inject(ViewContainerRef);
    private readonly injector = inject(Injector);
    private readonly destroyRef = inject(DestroyRef);
    private readonly zone = inject(NgZone);
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private overlayRef: OverlayRef | null = null;
    private positionStrategy: FlexibleConnectedPositionStrategy | null = null;
    private events = new Subscription();
    private positionEvents: Subscription | null = null;
    private options: UiAnchoredOverlayOptions | null = null;
    private renderRef: AfterRenderRef | null = null;
    private observer: ResizeObserver | null = null;
    private observedAnchor: HTMLElement | null = null;
    private releaseViewportEvents: (() => void) | null = null;
    private releaseLayer: (() => void) | null = null;
    private releaseScroll: (() => void) | null = null;
    private exitTimer: ReturnType<typeof setTimeout> | null = null;
    private frame: number | null = null;
    private frameView: Window | null = null;
    private panel: HTMLElement | null = null;
    private positioning = false;
    private readonly portalContext = new UiPortalContext();

    readonly placedSide = signal<UiConnectedOverlaySide>('bottom');
    readonly direction = signal<'ltr' | 'rtl'>('ltr');

    /**
     * Tie cleanup to the owner even if the panel closes before the first render.
     */
    constructor() {
        this.destroyRef.onDestroy(() => this.dispose());
    }

    /**
     * Updates an open panel in place. Reopening during the exit animation cancels removal and
     * reuses the portal.
     */
    synchronize(options: UiAnchoredOverlayOptions): void {
        untracked(() => this.update(options));
    }

    /**
     * Keep CDK work outside the calling effect's dependency tracking so layout reads cannot
     * retrigger input synchronization.
     */
    private update(options: UiAnchoredOverlayOptions): void {
        this.options = options;
        if (!this.browser || this.destroyRef.destroyed) {
            return;
        }
        if (!options.open || !options.anchor) {
            this.beginExit();
            return;
        }
        this.cancelExit();
        const view = options.anchor.ownerDocument.defaultView;
        const direction = view?.getComputedStyle(options.anchor).direction || options.anchor.closest('[dir]')?.getAttribute('dir');
        this.direction.set(direction === 'rtl' ? 'rtl' : 'ltr');
        const side = this.resolveSide(options.side);
        if (!this.overlayRef) {
            this.placedSide.set(side);
            this.positionStrategy = this.overlay
                .position()
                .flexibleConnectedTo(options.anchor)
                .withFlexibleDimensions(false)
                .withPush(true);
            this.positionEvents = this.positionStrategy.positionChanges.subscribe((event) => {
                const logicalSide = getConnectedOverlaySide(event.connectionPair, side);
                this.placedSide.set(
                    this.direction() === 'rtl' && (logicalSide === 'left' || logicalSide === 'right')
                        ? logicalSide === 'left'
                            ? 'right'
                            : 'left'
                        : logicalSide,
                );
                if (!this.positioning) {
                    this.writeMeasurements();
                    this.constrainToViewport();
                }
            });
            this.overlayRef = this.overlay.create({
                positionStrategy: this.positionStrategy,
                scrollStrategy: this.overlay.scrollStrategies.noop(),
                disposeOnNavigation: true,
                panelClass: 'ui-anchored-overlay-pane',
                hasBackdrop: options.modal !== undefined,
                backdropClass: 'cdk-overlay-transparent-backdrop',
                // CDK checks the predicate before routing a key. A closing child must let Escape
                // reach the parent. Reopening reuses the existing portal and subscriptions.
                eventPredicate: () => this.options?.open === true,
            });
            this.bindEvents(this.overlayRef);
        }
        this.positionStrategy?.setOrigin(options.anchor);
        this.positionStrategy?.withPositions(this.positions(side, options));
        this.overlayRef.setDirection(this.direction());
        const pane = this.overlayRef.overlayElement;
        this.portalContext.connect(options.anchor, pane, () => {
            if (!this.options?.open) return;
            this.direction.set(pane.dir === 'rtl' ? 'rtl' : 'ltr');
            this.overlayRef?.setDirection(this.direction());
            this.positionStrategy?.withPositions(this.positions(this.resolveSide(this.options.side), this.options));
            this.scheduleMeasurements();
        });
        this.writeMeasurements(false);
        if (!this.overlayRef.hasAttached()) {
            this.overlayRef.attach(new TemplatePortal(options.template, this.container));
        }
        this.synchronizeBackdrop();
        this.updatePosition();
        this.renderRef?.destroy();
        this.renderRef = afterNextRender(() => this.activate(), { injector: this.injector });
    }

    /**
     * Returns the current panel for nesting, focus, and pointer transition checks.
     */
    getPanel(): HTMLElement | null {
        return this.panel;
    }

    /**
     * Accepts events only for the top open layer. The owner recorded during capture survives
     * dismissal of a child menu.
     */
    owns(event: Event): boolean {
        return this.options?.open === true && uiLayerOwnsEvent(event, this.panel);
    }

    /**
     * Releases all resources. Safe to call repeatedly or when navigating away during an exit
     * animation.
     */
    dispose(): void {
        this.cancelExit();
        this.renderRef?.destroy();
        this.renderRef = null;
        this.deactivate();
        this.events.unsubscribe();
        this.events = new Subscription();
        this.positionEvents?.unsubscribe();
        this.positionEvents = null;
        this.overlayRef?.dispose();
        this.overlayRef = null;
        this.positionStrategy = null;
    }

    /**
     * Register the mounted panel once so repositioning leaves the stack order intact. Watch the
     * trigger's size as well. Read the current anchor on demand to keep focus ownership when the
     * trigger changes.
     */
    private activate(): void {
        if (!this.options?.open || !this.overlayRef || this.destroyRef.destroyed) {
            return;
        }
        const panel = this.overlayRef.overlayElement.querySelector<HTMLElement>('.ui-anchored-overlay');
        if (!panel) {
            return;
        }
        const initialActivation = this.panel !== panel;
        this.panel = panel;
        this.releaseLayer ??= registerUiLayer(panel, () => this.options?.anchor ?? null);
        panel.inert = false;
        this.synchronizeBackdrop();
        this.options.onPanelChange?.(panel);
        if (this.options.modal && this.options.lockScroll !== false && !this.releaseScroll) {
            this.releaseScroll = acquireBodyScrollLock(panel.ownerDocument);
        } else if (!this.options.modal || this.options.lockScroll === false) {
            this.releaseScroll?.();
            this.releaseScroll = null;
        }
        if (!this.observer) {
            const view = panel.ownerDocument.defaultView;
            const Observer = view?.ResizeObserver;
            if (Observer) {
                this.zone.runOutsideAngular(() => {
                    this.observer = new Observer(() => this.scheduleMeasurements());
                    this.observer.observe(panel);
                });
            }
        }
        if (this.observer && this.observedAnchor !== this.options.anchor) {
            if (this.observedAnchor) {
                this.observer.unobserve(this.observedAnchor);
            }
            this.observedAnchor = this.options.anchor;
            if (this.observedAnchor) {
                this.observer.observe(this.observedAnchor);
            }
        }
        this.writeMeasurements();
        this.bindViewportEvents(panel.ownerDocument.defaultView);
        if (initialActivation) {
            this.options.onOpen?.(panel);
        }
    }

    /**
     * Stop handling events immediately but keep the DOM through the exit animation. Reopening
     * cancels the removal timer.
     */
    private beginExit(): void {
        if (!this.overlayRef || this.exitTimer !== null) {
            return;
        }
        const reduced = this.options?.anchor?.ownerDocument.defaultView?.matchMedia?.(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        if (this.panel) {
            this.panel.inert = true;
        }
        if (this.overlayRef.backdropElement) {
            this.overlayRef.backdropElement.style.pointerEvents = 'none';
        }
        this.renderRef?.destroy();
        this.renderRef = null;
        this.deactivate();
        if (reduced) {
            this.dispose();
            return;
        }
        this.exitTimer = setTimeout(() => {
            this.exitTimer = null;
            this.dispose();
        }, this.number(this.options?.exitDuration ?? 100, 100, true));
    }

    /**
     * Drop geometry and active-layer subscriptions while keeping the portal mounted.
     */
    private deactivate(): void {
        this.portalContext.disconnect();
        this.releaseLayer?.();
        this.releaseLayer = null;
        this.releaseScroll?.();
        this.releaseScroll = null;
        this.observer?.disconnect();
        this.observer = null;
        this.observedAnchor = null;
        this.releaseViewportEvents?.();
        this.releaseViewportEvents = null;
        if (this.frame !== null) {
            this.frameView?.cancelAnimationFrame(this.frame);
        }
        this.frame = null;
        this.frameView = null;
        this.options?.onPanelChange?.(null);
        this.panel = null;
    }

    /**
     * Cancel pending removal without resetting panel contents.
     */
    private cancelExit(): void {
        if (this.exitTimer !== null) {
            clearTimeout(this.exitTimer);
            this.exitTimer = null;
        }
    }

    /**
     * Coalesces resize and CDK notifications per panel while sharing one viewport snapshot.
     * Closing a panel still cancels just its own callback.
     */
    private scheduleMeasurements(): void {
        const view = this.options?.anchor?.ownerDocument.defaultView;
        if (!view || this.frame !== null || !this.options?.open) {
            return;
        }
        this.frameView = view;
        const readViewport = viewportForNextFrame(view);
        this.frame = view.requestAnimationFrame(() => {
            this.frame = null;
            if (!this.options?.open || this.destroyRef.destroyed) {
                return;
            }
            this.updatePosition(readViewport());
        });
    }

    /**
     * Combines viewport changes and scrolling on the anchor's ancestors in one measurement frame.
     * Capture scroll on the document because nested scroll events do not bubble. This replaces CDK
     * repositioning to avoid duplicate passes for cdkScrollable and document events. Ignore the
     * panel itself and unrelated containers.
     * @param view Panel window. Skip listeners when no browser window exists.
     */
    private bindViewportEvents(view: Window | null): void {
        if (!view || this.releaseViewportEvents) {
            return;
        }
        const visual = view.visualViewport;
        const documentRef = view.document;
        const NodeType = documentRef.defaultView?.Node;
        const update = (): void => this.scheduleMeasurements();
        const scroll = (event: Event): void => {
            const anchor = this.options?.anchor;
            // The overlay registry item installs without utils. Use the anchor's document for the
            // Node constructor, including inside an iframe.
            if (anchor && NodeType && event.target instanceof NodeType && event.target.contains(anchor)) {
                update();
            }
        };
        this.zone.runOutsideAngular(() => {
            documentRef.addEventListener('scroll', scroll, { capture: true, passive: true });
            view.addEventListener('resize', update, { passive: true });
            visual?.addEventListener('resize', update, { passive: true });
            visual?.addEventListener('scroll', update, { passive: true });
        });
        this.releaseViewportEvents = () => {
            documentRef.removeEventListener('scroll', scroll, true);
            view.removeEventListener('resize', update);
            visual?.removeEventListener('resize', update);
            visual?.removeEventListener('scroll', update);
        };
    }

    /**
     * Choose a side using the full content, cap the height to the available space, then realign on
     * the chosen side. CDK can omit positionChanges when the connection pair stays the same. Apply
     * constraints on every measurement and use reapplyLastPosition to correct the offset left by
     * the unconstrained height.
     * @param snapshot Shared frame geometry, omitted during a synchronous open.
     */
    private updatePosition(snapshot?: UiConnectedOverlayViewport): void {
        const anchor = this.options?.anchor;
        if (!anchor || !this.options?.open) {
            return;
        }
        const viewport = snapshot ?? getConnectedOverlayViewport(anchor.ownerDocument);
        this.positioning = true;
        this.overlayRef?.overlayElement.style.removeProperty('translate');
        try {
            this.positionStrategy?.withViewportMargin(
                getConnectedOverlayViewportMargin(
                    viewport,
                    this.number(this.options.collisionPadding, 8, true),
                ),
            );
            this.writeMeasurements(false, viewport);
            this.overlayRef?.updatePosition();
            this.writeMeasurements(true, viewport);
            this.positionStrategy?.reapplyLastPosition();
        } finally {
            this.positioning = false;
        }
        this.constrainToViewport(viewport);
    }

    /**
     * Enforce collisionPadding at every edge. A panel can fit in CDK's viewport yet leave too
     * little space, especially when centered with a small alignOffset. Translate the container
     * separately from CDK transforms and child animations. Clear previous corrections before
     * measuring to prevent drift. Convert DOMRect offsets to the panel's CSS pixels under CSS
     * zoom.
     * @param snapshot Viewport used to choose the side and constrain this placement.
     */
    private constrainToViewport(snapshot?: UiConnectedOverlayViewport): void {
        const pane = this.overlayRef?.overlayElement;
        const options = this.options;
        const documentRef = options?.anchor?.ownerDocument;
        const view = documentRef?.defaultView;
        if (!pane || !options?.open || !documentRef || !view) {
            return;
        }
        pane.style.removeProperty('translate');
        const rect = pane.getBoundingClientRect();
        const viewport = snapshot ?? getConnectedOverlayViewport(documentRef);
        const padding = this.number(options.collisionPadding, 8, true);
        const { x: shiftX, y: shiftY } = constrainConnectedOverlayPosition(rect, viewport, padding);
        if (shiftX !== 0 || shiftY !== 0) {
            const zoom = getConnectedOverlayCssZoom(pane);
            pane.style.translate = `${shiftX / zoom}px ${shiftY / zoom}px`;
        }
        if (options.anchor) {
            options.onPosition?.(options.anchor, pane);
        }
    }

    /**
     * Toggle the backdrop without replacing the panel or its controls. Switchable menus have one
     * backdrop for the portal's lifetime, hidden and inert in nonmodal mode. Panels with no modal
     * setting never create one.
     */
    private synchronizeBackdrop(): void {
        const backdrop = this.overlayRef?.backdropElement;
        if (!backdrop) {
            return;
        }
        const active = this.options?.open === true && this.options.modal === true;
        backdrop.hidden = !active;
        backdrop.style.pointerEvents = active ? '' : 'none';
    }

    /**
     * Publish dimensions as CSS variables before opening and whenever layout changes. Bound width
     * by the viewport and height by space on the selected side. Convert measurements to the
     * panel's unscaled pixels so CSS zoom applies only once.
     * @param constrainToSide Cap the premeasured content once CDK has chosen a side.
     * @param snapshot Current frame dimensions when several panels reposition together.
     */
    private writeMeasurements(constrainToSide = true, snapshot?: UiConnectedOverlayViewport): void {
        const anchor = this.options?.anchor;
        const view = anchor?.ownerDocument.defaultView;
        const pane = this.overlayRef?.overlayElement;
        if (!anchor || !view || !pane || !this.options) {
            return;
        }
        const rect = anchor.getBoundingClientRect();
        const zoom = getConnectedOverlayCssZoom(pane);
        const padding = this.number(this.options.collisionPadding, 8, true);
        const offset = this.number(this.options.sideOffset, 4);
        const side = this.placedSide();
        const viewport = snapshot ?? getConnectedOverlayViewport(anchor.ownerDocument);
        const width = Math.max(0, viewport.width - padding * 2);
        const overlap = typeof this.options.overlapAnchor === 'function'
            ? this.options.overlapAnchor(anchor)
            : this.options.overlapAnchor;
        const maximumHeight = Math.max(0, viewport.height - padding * 2);
        const height = !constrainToSide || overlap
            ? maximumHeight
            : side === 'top'
              ? rect.top - viewport.top - padding - offset
              : side === 'bottom'
                ? viewport.top + viewport.height - rect.bottom - padding - offset
                : viewport.height - padding * 2;
        const horizontalAlign =
            this.options.align === 'center'
                ? 'center'
                : (this.options.align === 'start') !== (this.direction() === 'rtl')
                  ? 'left'
                  : 'right';
        const verticalAlign =
            this.options.align === 'start' ? 'top' : this.options.align === 'end' ? 'bottom' : 'center';
        const origin =
            side === 'top'
                ? `${horizontalAlign} bottom`
                : side === 'bottom'
                  ? `${horizontalAlign} top`
                  : `${side === 'left' ? 'right' : 'left'} ${verticalAlign}`;
        pane.style.setProperty('--anchor-width', `${rect.width / zoom}px`);
        pane.style.setProperty('--available-width', `${width / zoom}px`);
        // Cap panel height at the viewport even when scrolling has moved the anchor off screen.
        pane.style.setProperty('--available-height', `${Math.max(0, Math.floor(Math.min(height, maximumHeight))) / zoom}px`);
        pane.style.setProperty('--transform-origin', origin);
        pane.style.setProperty('direction', this.direction());
    }

    /**
     * Build fallback positions with logical alignment and physical offsets. Convert horizontal
     * sides explicitly because CDK reverses start and end in RTL.
     */
    private positions(side: UiConnectedOverlaySide, options: UiAnchoredOverlayOptions): ConnectedPosition[] {
        const rtl = this.direction() === 'rtl';
        const offset = this.number(options.sideOffset, 4);
        const alignOffset = this.number(options.alignOffset, 0);
        return buildConnectedOverlayPositions(side, options.align, Math.max(0, offset)).map((position) => {
            const horizontal = position.originY === position.overlayY;
            return {
                ...position,
                originX:
                    horizontal && rtl ? (position.originX === 'start' ? 'end' : 'start') : position.originX,
                overlayX:
                    horizontal && rtl ? (position.overlayX === 'start' ? 'end' : 'start') : position.overlayX,
                offsetX: (position.offsetX ?? 0) + (horizontal ? 0 : alignOffset * (rtl ? -1 : 1)),
                offsetY: (position.offsetY ?? 0) + (horizontal ? alignOffset : 0),
            };
        });
    }

    /**
     * Resolves a logical side using the trigger's text direction.
     */
    private resolveSide(side: UiAnchoredSide): UiConnectedOverlaySide {
        if (side === 'inline-start') {
            return this.direction() === 'rtl' ? 'right' : 'left';
        }
        if (side === 'inline-end') {
            return this.direction() === 'rtl' ? 'left' : 'right';
        }
        return side;
    }

    /**
     * Rejects NaN and infinite values before they reach CDK or CSS.
     */
    private number(value: number, fallback: number, positive = false): number {
        const finite = Number.isFinite(value) ? value : fallback;
        return positive ? Math.max(0, finite) : finite;
    }

    /**
     * Registers listeners once for this layer. The backdrop sits outside the panel, so its presses
     * arrive through outsidePointerEvents. Check ownership for both backdrop and outside presses.
     * Keep the root component in sync when navigation detaches the layer.
     * @param overlayRef CDK overlay whose subscriptions end with the portal.
     */
    private bindEvents(overlayRef: OverlayRef): void {
        this.events.add(
            overlayRef.outsidePointerEvents().subscribe((event) => {
                if (this.owns(event)) {
                    this.options?.onOutside(event);
                }
            }),
        );
        this.events.add(
            overlayRef.keydownEvents().subscribe((event) => {
                if (!event.defaultPrevented && this.owns(event)) {
                    this.options?.onKeydown(event);
                }
            }),
        );
        this.events.add(
            overlayRef.detachments().subscribe(() => {
                // CDK can destroy the layer during navigation before the animation ends. Reopening
                // must create a fresh OverlayRef.
                this.overlayRef = null;
                this.dispose();
                if (this.options?.open) {
                    this.options.onDetach();
                }
                // detach() leaves the container mounted while dispose() removes it. Finish after
                // the current CDK call to avoid recursive disposal.
                queueMicrotask(() => overlayRef.dispose());
            }),
        );
    }
}

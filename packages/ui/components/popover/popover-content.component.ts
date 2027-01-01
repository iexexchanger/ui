import { UiAnchoredOverlay } from '../../core/overlay/anchored-overlay';
import { UiPanelTarget, UI_ADAPTIVE_CONTROLS } from '../../core/overlay/adaptive';
import type { UiPanelPresentation } from '../../core/overlay/adaptive';
import { NgTemplateOutlet } from '@angular/common';
import { registerUiLayer, uiLayerContainsNode, uiLayerOwnsEvent, UiPortalContext } from '../../core/overlay';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Injector,
    TemplateRef,
    ViewContainerRef,
    afterNextRender,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    signal,
    viewChild,
    untracked,
} from '@angular/core';

import {
    Overlay,
    OverlayPositionBuilder,
} from '@angular/cdk/overlay';
import {TemplatePortal} from '@angular/cdk/portal';

import type {
    ConnectedOverlayPositionChange,
    ConnectedPosition,
    FlexibleConnectedPositionStrategy,
    OverlayConfig,
    OverlayRef,
    ScrollStrategy,
    ViewportMargin,
} from '@angular/cdk/overlay';
import type {Subscription} from 'rxjs';

import { cn, isDomNode } from '../../utils';
import { getUiTabStops, isUiFocusAvailable } from '../../utils/focus';
import { UiPopoverComponent } from './popover.component';
import { getConnectedOverlaySide } from '../../core/overlay/connected-position';
import {
    getConnectedOverlayViewport,
    getConnectedOverlayViewportMargin,
} from '../../core/overlay/connected-viewport';
import { constrainPopoverPosition, popoverPositions, popoverTransformOrigin } from './popover-position';
import { bindPopoverScrollLock } from './popover-scroll';
import type {
    UiPopoverAlign,
    UiPopoverScrollStrategy,
    UiPopoverSide,
    UiPopoverPhysicalSide,
} from './popover.types';

/**
 * Positioned popover with keyboard focus management and transitions.
 *
 * Uses Angular CDK Overlay directly.
 * - Creates an `OverlayRef` and renders projected content through a `TemplatePortal`.
 * - Anchors the panel to the trigger with `FlexibleConnectedPositionStrategy`.
 * - Defaults to `scrollStrategy="reposition"`.
 * - Flips and constrains the panel to the visible viewport when `avoidCollisions` is enabled.
 * - Renders outside the current layout to avoid clipping and offsets from `overflow`, relative
 *   positioning, and transforms.
 * - With `lockOutsideScroll`, blocks outside scrolling without modifying `body/html`. Scrolling
 *   inside the panel still works.
 *
 * Nested popovers share their logical parent's lifetime. Independent windows keep their own focus
 * boundaries and remain open when this panel closes. Only the rendered panel carries its
 * accessible name, even when a static label is supplied before opening.
 */
@Component({
    selector: 'ui-popover-content',
    imports: [NgTemplateOutlet],
    template: `
        <ng-template #contentTemplate>
            <div
                #panel
                data-slot="popover-content"
                [id]="popover.getContentId()"
                [class]="panelClass()"
                [attr.role]="target.dialogId() ? null : 'dialog'"
                [attr.aria-modal]="target.dialogId() ? null : 'false'"
                [attr.data-modal-panel]="target.dialogId() ? '' : null"
                tabindex="-1"
                [attr.aria-labelledby]="popover.getRegisteredTitleId()"
                [attr.aria-describedby]="popover.getRegisteredDescriptionId()"
                [attr.data-state]="popover.isOpen() ? 'open' : 'closed'"
                [attr.data-open]="popover.isOpen() ? '' : null"
                [attr.data-closed]="popover.isOpen() ? null : ''"
                [attr.inert]="popover.isOpen() ? null : ''"
                [attr.data-side]="placedSide()"
                [attr.data-align]="align()"
                [attr.dir]="target.dialogId() ? null : direction()"
                [attr.aria-label]="ariaLabel()"
                [style.--anchor-width.px]="triggerWidth()"
                [style.--anchor-height.px]="triggerHeight()"
                [style.--available-width.px]="availableWidth()"
                [style.--available-height.px]="availableHeight()"
                [style.--transform-origin]="transformOrigin()"
                [style.--ui-popover-max-height.px]="positioned() ? availableHeight() : viewportHeight()"
                (transitionend)="finishExit($event)"
                [style.--radix-popover-trigger-width.px]="triggerWidth()"
                [style.--radix-popover-anchor-width.px]="triggerWidth()"
                [style.--radix-popover-anchor-height.px]="triggerHeight()"
                [style.--radix-popover-content-available-width.px]="availableWidth()"
                [style.--radix-popover-content-available-height.px]="availableHeight()"
                [style.--radix-popover-content-transform-origin]="transformOrigin()"
                [style.--radix-popper-anchor-width.px]="triggerWidth()"
                [style.--radix-popper-anchor-height.px]="triggerHeight()"
                [style.--radix-popper-available-width.px]="availableWidth()"
                [style.--radix-popper-available-height.px]="availableHeight()"
                [style.--radix-popper-transform-origin]="transformOrigin()"
            >
                <ng-content />
                @if (bodyTemplate(); as body) {
                    <ng-container [ngTemplateOutlet]="body" ngTemplateOutletInjector="outlet" />
                }
            </div>
        </ng-template>
    `,
    styleUrl: './popover-content.component.scss',
    host: {
        'data-slot': 'popover-portal',
        '[attr.aria-label]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPopoverContentComponent {
    /**
     * Root popover.
     */
    protected readonly popover = inject(UiPopoverComponent);
    protected readonly target = inject(UiPanelTarget);
    private readonly adaptive = inject(UI_ADAPTIVE_CONTROLS, { optional: true })?.create(this.target, new UiAnchoredOverlay());
    /**
     * Overrides the adaptive profile. Fixed presentations are useful for popovers inside a
     * responsive overlay that already chooses its own surface.
     */
    readonly presentation = input<UiPanelPresentation>();
    /**
     * Calendars reserve space for an entire month before choosing an anchored surface.
     */
    readonly panelTask = input<'popover' | 'calendar'>('popover');

    /**
     * View container used to create the `TemplatePortal`.
     */
    private readonly viewContainerRef = inject(ViewContainerRef);

    /**
     * Service that creates CDK overlays.
     */
    private readonly overlay = inject(Overlay);

    /**
     * Builder for CDK overlay position strategies.
     */
    private readonly overlayPositionBuilder = inject(OverlayPositionBuilder);

    /**
     * `DestroyRef` for cleaning up the overlay.
     */
    private readonly destroyRef = inject(DestroyRef);
    private readonly portalContext = new UiPortalContext();
    private readonly parentContent = inject(UiPopoverContentComponent, { skipSelf: true, optional: true });
    private readonly childContents = new Set<UiPopoverContentComponent>();

    /**
     * Injector for scheduling `afterNextRender` from inside an `effect`.
     */
    private readonly injector = inject(Injector);

    /**
     * Template for the projected content.
     */
    private readonly contentTemplate = viewChild.required<TemplateRef<unknown>>('contentTemplate');

    /**
     * Native panel element inside the portal.
     */
    private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');

    /**
     * Preferred side of the trigger for the panel.
     */
    readonly side = input<UiPopoverSide>('bottom');

    /**
     * Alignment relative to the trigger.
     */
    readonly align = input<UiPopoverAlign>('center');

    /**
     * Offsets the panel along the alignment axis, following the logical direction in RTL.
     */
    readonly alignOffset = input(0);

    /**
     * Accessible name for panels without a `PopoverTitle`.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

    /**
     * Gap between the trigger and the panel.
     */
    readonly sideOffset = input(4);

    /**
     * Behavior during scrolling. The default `reposition` strategy keeps selects and dropdowns
     * anchored to their triggers.
     */
    readonly scrollStrategy = input<UiPopoverScrollStrategy>('reposition');

    /**
     * Allows the panel to flip sides and shift into view. CDK selects a fallback position, then
     * the final adjustment preserves `collisionPadding` after rounding and accounts for the
     * visible mobile viewport. Set to `false` to use only the requested position with no forced
     * shift.
     */
    readonly avoidCollisions = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Margin from the viewport edge.
     */
    readonly collisionPadding = input(8);

    /**
     * Optional selector for initial focus inside the panel, useful for Calendar. The target must
     * be accessible within the popover. An invalid selector or missing target falls back to the
     * first available control.
     */
    readonly initialFocus = input<string | null>(null);

    /**
     * Allows focus to move into the portal when it opens.
     */
    readonly autoFocus = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Allows fallback placement on the left and right. For most selects and dropdowns, keep this
     * `false` to fall back only from below to above the trigger.
     */
    readonly allowCrossAxisFallback = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Appends lazy content after regular projection. Angular creates the template in the portal's
     * injector on open and destroys it with the view after the exit transition. A closed panel
     * creates no template instances.
     */
    readonly bodyTemplate = input<TemplateRef<void> | null>(null);

    /**
     * Classes supplied to `ui-popover-content`.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Reference to the currently open overlay.
     */
    private overlayRef: OverlayRef | null = null;

    /**
     * Current CDK positioning strategy. Store it separately to subscribe to `positionChanges`
     * without relying on the `unknown` value of `overlayRef.getConfig().positionStrategy`.
     */
    private positionStrategy: FlexibleConnectedPositionStrategy | null = null;

    /**
     * Subscription to pointer events outside the overlay.
     */
    private outsidePointerSubscription: Subscription | null = null;

    /**
     * Subscription to keydown events.
     */
    private keydownSubscription: Subscription | null = null;

    /**
     * Subscription to panel position changes.
     */
    private positionSubscription: Subscription | null = null;

    /**
     * Subscription to backdrop clicks.
     */
    private backdropClickSubscription: Subscription | null = null;

    /**
     * Actual side after collision handling and fallback placement.
     */
    protected readonly placedSide = signal<UiPopoverPhysicalSide>('bottom');
    protected readonly direction = signal<'ltr' | 'rtl'>('ltr');
    protected readonly positioned = signal(false);
    protected readonly viewportHeight = signal(0);
    private exitTimer: ReturnType<typeof setTimeout> | null = null;
    private releaseLayer: (() => void) | null = null;
    private panelCleanups: Array<() => void> = [];
    private resizeObserver: ResizeObserver | null = null;
    private positionFrame: number | null = null;
    private viewportShift = { x: 0, y: 0 };

    /**
     * Width of the trigger.
     */
    protected readonly triggerWidth = signal(0);

    /**
     * Height of the trigger.
     */
    protected readonly triggerHeight = signal(0);

    /**
     * Available viewport width.
     */
    protected readonly availableWidth = signal(0);

    /**
     * Available height on the current side.
     */
    protected readonly availableHeight = signal(0);

    /**
     * Resolved panel classes.
     */
    protected readonly panelClass = computed(() => {
        return cn(
            'ui-popover-content z-50 flex w-72 min-w-0 max-w-[var(--available-width)] max-h-[var(--ui-popover-max-height)] flex-col gap-2.5 rounded-lg bg-popover p-2.5 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none',
            this.className(),
        );
    });

    /**
     * Scale origin based on the panel's actual side.
     */
    protected readonly transformOrigin = computed(() =>
        popoverTransformOrigin(this.placedSide(), this.align(), this.direction()),
    );

    /**
     * Synchronizes the portal with the open state and configuration after rendering. Effect
     * cleanup and owner destruction cancel deferred work. Child content registrations belong to
     * their injection scope and are released on destruction.
     */
    constructor() {
        this.parentContent?.childContents.add(this);
        effect((onCleanup) => {
            const isOpen = this.popover.isOpen();

            // Track positioning inputs so an open overlay receives updated
            // fallback positions and viewport margins.
            this.side();
            this.align();
            this.alignOffset();
            this.sideOffset();
            this.collisionPadding();
            this.avoidCollisions();
            this.allowCrossAxisFallback();
            this.popover.lockOutsideScroll();
            this.popover.backdrop();
            this.popover.getTriggerElement();
            const presentation = this.presentation();
            const task = this.panelTask();
            const label = this.ariaLabel();
            const outside = this.popover.closeOnInteractOutside();
            const escape = this.popover.closeOnEscape();

            if (this.adaptive) {
                const render = afterNextRender(() => {
                    this.adaptive?.synchronize({
                        open: this.popover.isOpen(),
                        anchor: this.popover.getTriggerElement(),
                        template: this.contentTemplate(),
                        side: this.side(),
                        align: this.align(),
                        alignOffset: this.alignOffset(),
                        sideOffset: this.sideOffset(),
                        collisionPadding: this.collisionPadding(),
                        task, presentation, label,
                        closeOnOutside: outside,
                        closeOnEscape: escape,
                        connected: (open) => {
                            if (open) this.attachOverlay();
                            else if (this.popover.isOpen()) this.disposeOverlay();
                            else this.beginExit();
                        },
                        onPanelChange: (panel) => {
                            const mounted = this.popover.getContentElement();
                            if (panel) this.popover.registerContent(panel);
                            else if (mounted) this.popover.unregisterContent(mounted);
                        },
                        onOpen: () => {
                            if (this.autoFocus() && this.initialFocus()) this.focusFirstFocusableOrPanel();
                        },
                        dismiss: () => this.popover.closePopover({ restoreFocus: this.popover.restoreFocusOnClose() }),
                        onDetach: () => this.popover.closePopover(),
                        onOutside: (event) => this.closeFromOutsidePointer(event),
                        onKeydown: (event) => this.closeFromKeyboard(event),
                    });
                }, { injector: this.injector });
                onCleanup(() => render.destroy());
                return;
            }

            if (isOpen) {
                const render = afterNextRender(() => {
                    if (this.destroyRef.destroyed || !this.popover.isOpen()) {
                        return;
                    }

                    this.attachOverlay();
                }, {
                    injector: this.injector,
                });
                onCleanup(() => render.destroy());

                return;
            }

            untracked(() => this.beginExit());
        });

        this.destroyRef.onDestroy(() => {
            this.parentContent?.childContents.delete(this);
            this.disposeOverlay();
        });
    }

    /**
     * Creates and opens the overlay.
     */
    private attachOverlay(): void {
        const trigger = this.popover.getTriggerElement();

        if (!trigger || !trigger.isConnected || trigger.closest('[inert]')) {
            this.popover.closePopover();
            return;
        }

        this.updateTriggerMetrics();
        const wasClosing = this.exitTimer !== null;
        this.cancelExit();

        if (!this.overlayRef) {
            this.overlayRef = this.createOverlayRef();
        } else {
            this.updatePositionStrategy();
        }
        this.bindOverlayEvents(this.overlayRef);
        this.portalContext.connect(trigger, this.overlayRef.overlayElement, () => {
            if (!this.popover.isOpen()) return;
            this.updateTriggerMetrics();
            this.updatePositionStrategy();
            this.schedulePosition();
        });

        if (this.overlayRef.hasAttached()) {
            this.synchronizeBackdrop();
            this.overlayRef.updatePosition();
            if (!wasClosing) {
                this.bindPanelEvents();
                return;
            }
        } else {
            this.positioned.set(false);
            const portal = new TemplatePortal(this.contentTemplate(), this.viewContainerRef);
            this.overlayRef.attach(portal);
            this.synchronizeBackdrop();
        }

        queueMicrotask(() => {
            if (this.destroyRef.destroyed || !this.popover.isOpen() || !this.overlayRef?.hasAttached()) {
                return;
            }
            this.registerPanel();
            this.updateTriggerMetrics();
            this.positionStrategy?.apply();
            this.bindPanelEvents();

            if (this.autoFocus()) {
                this.focusFirstFocusableOrPanel();
            }
        });
    }

    /**
     * Closes the overlay and keeps its `OverlayRef` for reuse.
     */
    private detachOverlay(): void {
        this.cancelExit();
        this.portalContext.disconnect();
        if (!this.overlayRef?.hasAttached()) {
            return;
        }

        this.unbindPanelEvents();
        this.unregisterPanel();
        this.overlayRef.detach();
        this.positioned.set(false);
    }

    /**
     * Removes the panel from the stack immediately while allowing its CSS exit transition to
     * finish. Closes logical child popovers before unregistering the parent. Focus restoration
     * accounts for their portals and leaves independent windows alone.
     *
     * @param restoreFocus Whether this layer restores focus. The ancestor handles it during a
     *   cascading close.
     */
    private beginExit(restoreFocus = true): void {
        this.portalContext.disconnect();
        const panel = this.panelRef()?.nativeElement;
        if (!panel || !this.overlayRef?.hasAttached() || this.exitTimer !== null) {
            return;
        }
        const ownedFocus = uiLayerContainsNode(panel, panel.ownerDocument.activeElement);
        this.closeLogicalChildren(panel, false);
        panel.inert = true;
        this.unbindPanelEvents();
        this.unbindInteractionEvents();
        this.unregisterPanel();
        if (restoreFocus && this.popover.restoreFocusOnClose() && ownedFocus) {
            this.popover.getTriggerElement()?.focus({ preventScroll: true });
        }
        if (panel.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
            this.detachOverlay();
            return;
        }
        this.exitTimer = setTimeout(() => this.detachOverlay(), 150);
    }

    /**
     * Closes only associated child panels, leaving independent Dialog and Drawer instances open.
     * Dependency injection identifies candidates. Each live anchor determines layer ownership.
     * Destroying a parent removes child portals immediately to avoid orphaned exit animations.
     *
     * @param panel Parent panel before removal from the shared stack.
     * @param dispose Whether to release child DOM immediately with the parent.
     */
    private closeLogicalChildren(panel: HTMLElement, dispose: boolean): void {
        for (const child of this.childContents) {
            if (!uiLayerContainsNode(panel, child.popover.getTriggerElement())) continue;
            child.popover.closePopover({ restoreFocus: false });
            if (dispose) child.disposeOverlay();
            else child.beginExit(false);
        }
    }

    /**
     * Completes dismissal on the panel's own opacity transition, ignoring events from nested
     * controls. A timer covers browsers that omit `transitionend`.
     */
    protected finishExit(event: TransitionEvent): void {
        if (event.target === this.panelRef()?.nativeElement && event.propertyName === 'opacity' && !this.popover.isOpen()) {
            this.detachOverlay();
        }
    }

    /**
     * Cancels deferred removal on reopen or destruction.
     */
    private cancelExit(): void {
        if (this.exitTimer !== null) {
            clearTimeout(this.exitTimer);
            this.exitTimer = null;
        }
    }

    /**
     * Disposes of the overlay and its logical child portals. Checks anchor ownership before
     * removing the layer to exclude independent windows.
     */
    private disposeOverlay(): void {
        const panel = this.panelRef()?.nativeElement;
        if (panel) this.closeLogicalChildren(panel, true);
        this.cancelExit();
        this.portalContext.disconnect();
        this.unbindPanelEvents();
        this.outsidePointerSubscription?.unsubscribe();
        this.keydownSubscription?.unsubscribe();
        this.positionSubscription?.unsubscribe();
        this.backdropClickSubscription?.unsubscribe();

        this.outsidePointerSubscription = null;
        this.keydownSubscription = null;
        this.positionSubscription = null;
        this.backdropClickSubscription = null;

        this.unregisterPanel();

        this.overlayRef?.dispose();
        this.overlayRef = null;
        this.positionStrategy = null;
        this.viewportShift = { x: 0, y: 0 };
    }

    /**
     * A closed child must let CDK route the next key to its parent before Angular rerenders.
     * Creates one `OverlayRef` for the lifetime of the content. The backdrop starts hidden and
     * toggles independently, preserving the portal, child layer order, and focus.
     */
    private createOverlayRef(): OverlayRef {
        const trigger = this.popover.getTriggerElement();

        if (!trigger) {
            throw new Error('UiPopoverContentComponent: trigger element was not registered.');
        }

        const positionStrategy = this.overlayPositionBuilder
            .flexibleConnectedTo(trigger)
            .withPositions(this.createPositions())
            .withPush(this.avoidCollisions())
            .withFlexibleDimensions(false)
            .withViewportMargin(this.resolveViewportMargin());

        this.positionStrategy = positionStrategy;

        const overlayConfig: OverlayConfig = {
            direction: this.direction(),
            hasBackdrop: true,
            backdropClass: 'ui-popover-backdrop',
            eventPredicate: (event) => event.type !== 'keydown' || this.popover.isOpen(),
            positionStrategy,
            scrollStrategy: this.resolveCdkScrollStrategy(),
        };

        return this.overlay.create(overlayConfig);
    }

    /**
     * Toggles backdrop visibility while retaining the `OverlayRef` and nested panels. A hidden
     * backdrop is excluded from hit testing so the nonmodal popover remains interactive.
     */
    private synchronizeBackdrop(): void {
        const backdrop = this.overlayRef?.backdropElement;
        if (!backdrop) return;
        const visible = this.popover.backdrop();
        backdrop.hidden = !visible;
        backdrop.style.pointerEvents = visible ? '' : 'none';
    }

    /**
     * Updates positions and the viewport margin on the existing strategy.
     */
    private updatePositionStrategy(): void {
        const trigger = this.popover.getTriggerElement();
        if (!this.positionStrategy || !trigger) {
            return;
        }

        this.positionStrategy
            .setOrigin(trigger)
            .withPush(this.avoidCollisions())
            .withPositions(this.createPositions())
            .withViewportMargin(this.resolveViewportMargin());
        this.overlayRef?.setDirection(this.direction());
    }

    /**
     * Subscribes to overlay events with a single owner for outside presses. The backdrop and
     * outside dispatcher use the same top-layer check.
     */
    private bindOverlayEvents(overlayRef: OverlayRef): void {
        this.outsidePointerSubscription?.unsubscribe();
        this.keydownSubscription?.unsubscribe();
        this.positionSubscription?.unsubscribe();
        this.backdropClickSubscription?.unsubscribe();

        this.outsidePointerSubscription = overlayRef
            .outsidePointerEvents()
            .subscribe((event) => {
                this.closeFromOutsidePointer(event);
            });

        this.keydownSubscription = overlayRef
            .keydownEvents()
            .subscribe((event) => {
                this.closeFromKeyboard(event);
            });

        this.positionSubscription = this.positionStrategy
            ?.positionChanges
            .subscribe((event: ConnectedOverlayPositionChange) => {
                this.placedSide.set(getConnectedOverlaySide(
                    event.connectionPair,
                    this.placedSide(),
                    undefined,
                    this.direction(),
                ));
                this.updateTriggerMetrics();
                this.positioned.set(true);
                this.constrainPanelPosition();
            }) ?? null;

        this.backdropClickSubscription = overlayRef
            .backdropClick()
            .subscribe((event) => {
                if (this.popover.backdrop()) this.closeFromOutsidePointer(event);
            });
    }

    /**
     * Stops handling input as soon as the exit animation begins. CDK skips layers without keydown
     * subscriptions, so a closing child panel lets a second Escape reach its parent dialog.
     */
    private unbindInteractionEvents(): void {
        this.keydownSubscription?.unsubscribe();
        this.outsidePointerSubscription?.unsubscribe();
        this.backdropClickSubscription?.unsubscribe();
        this.keydownSubscription = null;
        this.outsidePointerSubscription = null;
        this.backdropClickSubscription = null;
    }

    /**
     * Closes the popover on clicks outside both the trigger and the panel.
     */
    private closeFromOutsidePointer(event: MouseEvent): void {
        if (!uiLayerOwnsEvent(event, this.panelRef()?.nativeElement)) {
            return;
        }
        if (!this.popover.closeOnInteractOutside()) {
            return;
        }

        const target = event.target;

        if (isDomNode(target) && this.popover.containsTrigger(target)) {
            return;
        }

        this.popover.closePopover({
            restoreFocus: false,
        });
    }

    /**
     * Closes the popover on Escape.
     */
    private closeFromKeyboard(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || !this.popover.isOpen()) {
            return;
        }
        if (!uiLayerOwnsEvent(event, this.panelRef()?.nativeElement)) {
            return;
        }
        if (event.key === 'Tab') {
            this.handleTab(event);
            return;
        }
        if (!this.popover.closeOnEscape()) {
            return;
        }

        if (event.key !== 'Escape') {
            return;
        }

        event.preventDefault();

        this.popover.closePopover({
            restoreFocus: this.popover.restoreFocusOnClose(),
        });
    }

    /**
     * Registers the open panel.
     */
    private registerPanel(): void {
        const panel = this.panelRef()?.nativeElement;

        if (!panel) {
            return;
        }

        this.popover.registerContent(panel);
    }

    /**
     * Removes the closed panel from the stack and clears the root component's reference, even if
     * the portal view has already been removed.
     */
    private unregisterPanel(): void {
        this.releaseLayer?.();
        this.releaseLayer = null;
        const panel = this.panelRef()?.nativeElement;

        if (!panel) {
            return;
        }

        this.popover.unregisterContent(panel);
    }

    /**
     * Updates CSS measurements.
     */
    private updateTriggerMetrics(): void {
        const trigger = this.popover.getTriggerElement();
        const view = trigger?.ownerDocument.defaultView ?? null;

        if (!trigger || !view) {
            return;
        }

        const rect = trigger.getBoundingClientRect();
        const padding = Math.max(0, this.collisionPadding());
        const viewport = view.visualViewport;
        const viewportTop = viewport?.offsetTop ?? 0;
        const height = viewport?.height ?? view.innerHeight;
        const width = viewport?.width ?? trigger.ownerDocument.documentElement.clientWidth;
        this.positionStrategy?.withViewportMargin(this.resolveViewportMargin());
        const direction = view.getComputedStyle(trigger).direction || trigger.closest('[dir]')?.getAttribute('dir');
        this.direction.set(direction === 'rtl' ? 'rtl' : 'ltr');
        this.viewportHeight.set(Math.max(0, height - padding * 2));

        this.triggerWidth.set(Math.round(rect.width));
        this.triggerHeight.set(Math.round(rect.height));
        this.availableWidth.set(Math.max(0, Math.floor((width || view.innerWidth) - padding * 2)));

        if (this.placedSide() === 'top') {
            this.availableHeight.set(
                Math.max(0, Math.floor(Math.min(height - padding * 2, rect.top - viewportTop - padding - this.sideOffset()))),
            );
            return;
        }

        if (this.placedSide() === 'bottom') {
            this.availableHeight.set(
                Math.max(0, Math.floor(Math.min(height - padding * 2, viewportTop + height - rect.bottom - padding - this.sideOffset()))),
            );
            return;
        }

        this.availableHeight.set(
            Math.max(0, Math.floor(height - padding * 2)),
        );
    }

    /**
     * Excludes the area covered by the on-screen keyboard when CDK chooses a side. Limiting height
     * after placement could shrink the panel almost to zero instead of opening it above the
     * trigger. Without `visualViewport`, including on the server and in tests, keep the usual
     * symmetric margins.
     */
    private resolveViewportMargin(): ViewportMargin {
        const trigger = this.popover.getTriggerElement();
        const view = trigger?.ownerDocument.defaultView;
        const viewport = view?.visualViewport;
        const padding = Math.max(0, this.collisionPadding());
        if (!trigger || !view || !viewport) {
            return padding;
        }
        return getConnectedOverlayViewportMargin(getConnectedOverlayViewport(trigger.ownerDocument), padding);
    }

    /**
     * Preserves the requested margins after CDK placement and rounding. The independent CSS
     * `translate` property leaves the strategy's `transform` and the child animation intact.
     * Subtract the previous correction from each measurement to prevent drift across resize and
     * scroll events.
     *
     * With a stable `scrollbar-gutter`, locking a nested layer changes `clientWidth` while
     * preserving the width of CDK's containing block. Convert the strategy's right inset to the
     * portal's actual coordinate system first.
     */
    private constrainPanelPosition(): void {
        const pane = this.overlayRef?.overlayElement;
        const view = pane?.ownerDocument.defaultView;
        if (!pane || !view) {
            return;
        }
        const rect = pane.getBoundingClientRect();
        const hostRect = this.overlayRef?.hostElement.getBoundingClientRect();
        const documentWidth = pane.ownerDocument.documentElement.clientWidth;
        let coordinateShift = 0;
        if (hostRect && hostRect.width > 0) {
            if (pane.style.right) {
                coordinateShift = documentWidth - hostRect.right;
            } else if (pane.style.left) {
                coordinateShift = -hostRect.left;
            }
        }
        const viewport = view.visualViewport;
        const correction = this.avoidCollisions() ? constrainPopoverPosition({
            left: rect.left - this.viewportShift.x + coordinateShift,
            top: rect.top - this.viewportShift.y,
            width: rect.width,
            height: rect.height,
        }, {
            left: viewport?.offsetLeft ?? 0,
            top: viewport?.offsetTop ?? 0,
            width: Math.min(viewport?.width ?? view.innerWidth, pane.ownerDocument.documentElement.clientWidth || view.innerWidth),
            height: viewport?.height ?? view.innerHeight,
        }, this.collisionPadding()) : { x: 0, y: 0 };

        const x = coordinateShift + correction.x;
        const y = correction.y;
        if (pane.style.translate && this.viewportShift.x === x && this.viewportShift.y === y) {
            return;
        }
        this.viewportShift = { x, y };
        pane.style.translate = `${this.viewportShift.x}px ${this.viewportShift.y}px`;
    }

    /**
     * Focuses the first available control or the panel itself.
     */
    private focusFirstFocusableOrPanel(): void {
        const panel = this.panelRef()?.nativeElement;

        if (!panel) {
            return;
        }

        const elements = this.getFocusableElements(panel);
        let focusable = elements[0];
        const selector = this.initialFocus();
        if (selector) {
            try {
                // Standard targets have already passed the tab order checks.
                // A custom initialFocus target may be a heading with tabindex=-1.
                // Check separately whether it can receive programmatic focus.
                const explicit = panel.querySelector<HTMLElement>(selector);
                if (explicit && (elements.includes(explicit) || isUiFocusAvailable(explicit))) focusable = explicit;
            } catch {
                // An invalid caller-supplied CSS selector must never leave
                // the open panel without a keyboard focus target.
            }
        }

        if (focusable) {
            focusable.focus({ preventScroll: true });
            return;
        }

        panel.focus({ preventScroll: true });
    }

    /**
     * Uses native tab order, including positive `tabindex` values and editing hosts. Shares
     * visibility, disabled, and inert checks with Dialog, Drawer, and Sheet.
     */
    private getFocusableElements(root: HTMLElement): readonly HTMLElement[] {
        return getUiTabStops(root);
    }

    /**
     * Restores page tab order at the boundaries of a nonmodal panel. Shift+Tab from the first
     * field returns to the trigger. Tab from the last field moves to the next focusable element
     * after the trigger in the main document.
     */
    private handleTab(event: KeyboardEvent): void {
        const panel = this.panelRef()?.nativeElement;
        const trigger = this.popover.getTriggerElement();
        if (!panel || !trigger) {
            return;
        }
        const items = this.getFocusableElements(panel);
        const active = panel.ownerDocument.activeElement;
        const atEdge = items.length === 0 || (event.shiftKey ? active === items[0] : active === items.at(-1));
        if (!atEdge) {
            return;
        }
        const documentItems = this.getFocusableElements(panel.ownerDocument.body).filter((element) => !panel.contains(element));
        const target = event.shiftKey ? trigger : documentItems[documentItems.indexOf(trigger) + 1];
        this.popover.closePopover({ restoreFocus: false });
        if (target) {
            event.preventDefault();
            target.focus({ preventScroll: true });
        }
    }

    /**
     * Attaches listeners while the panel is open and updates trigger observation. An existing
     * layer keeps its stack position so changes to its side, margins, or parent settings cannot
     * cover an open child.
     *
     * Geometry changes, including those from ordinary scroll containers, share one animation
     * frame. The live anchor associates child portal focus with its owner while preserving the top
     * layer's independent event handling. Remove listeners from the original `VisualViewport` even
     * if the document has become inactive and the window no longer exposes it.
     */
    private bindPanelEvents(): void {
        this.unbindPanelEvents();
        const panel = this.panelRef()?.nativeElement;
        const trigger = this.popover.getTriggerElement();
        const view = panel?.ownerDocument.defaultView;
        if (!panel || !trigger || !view) {
            return;
        }
        this.releaseLayer ??= registerUiLayer(
            panel,
            () => this.popover.getTriggerElement(),
            () => this.popover.isOpen(),
        );
        const documentRef = panel.ownerDocument;
        const visual = view.visualViewport;
        const focus = (event: FocusEvent): void => {
            if (this.popover.closeOnInteractOutside() && uiLayerOwnsEvent(event, panel)
                && isDomNode(event.target) && !panel.contains(event.target)
                && !this.popover.containsTrigger(event.target)) {
                this.popover.closePopover({ restoreFocus: false });
            }
        };
        const scroll = (event: Event): void => {
            if (isDomNode(event.target) && uiLayerContainsNode(panel, event.target)) {
                return;
            }
            const strategy = this.scrollStrategy();
            if (strategy === 'close') {
                this.popover.closePopover({ restoreFocus: false });
            } else if (strategy === 'reposition') {
                this.schedulePosition();
            }
        };
        const resize = (): void => this.schedulePosition();
        documentRef.addEventListener('focusin', focus);
        documentRef.addEventListener('scroll', scroll, { capture: true, passive: true });
        view.addEventListener('resize', resize, { passive: true });
        visual?.addEventListener('resize', resize, { passive: true });
        visual?.addEventListener('scroll', resize, { passive: true });
        this.panelCleanups = [
            () => documentRef.removeEventListener('focusin', focus),
            () => documentRef.removeEventListener('scroll', scroll, true),
            () => view.removeEventListener('resize', resize),
            () => visual?.removeEventListener('resize', resize),
            () => visual?.removeEventListener('scroll', resize),
        ];
        if (this.popover.lockOutsideScroll()) {
            this.panelCleanups.push(bindPopoverScrollLock(panel));
        }
        if (view.ResizeObserver) {
            this.resizeObserver = new view.ResizeObserver(resize);
            this.resizeObserver.observe(panel);
            this.resizeObserver.observe(trigger);
        }
    }

    /**
     * Updates the position at most once per frame and skips updates during dismissal.
     */
    private schedulePosition(): void {
        const view = this.popover.getTriggerElement()?.ownerDocument.defaultView;
        if (!view || this.positionFrame !== null || !this.popover.isOpen() || this.destroyRef.destroyed) {
            return;
        }
        this.positionFrame = view.requestAnimationFrame(() => {
            this.positionFrame = null;
            if (!this.popover.isOpen() || this.destroyRef.destroyed) {
                return;
            }
            this.updateTriggerMetrics();
            this.overlayRef?.updatePosition();
        });
    }

    /**
     * Releases the observer and global listeners and cancels pending measurements. Reconfiguring
     * an open panel preserves its layer registration. `unregisterPanel` ends it separately on
     * close or destruction.
     */
    private unbindPanelEvents(): void {
        for (const cleanup of this.panelCleanups) {
            cleanup();
        }
        this.panelCleanups = [];
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;
        if (this.positionFrame !== null) {
            this.panelRef()?.nativeElement.ownerDocument.defaultView?.cancelAnimationFrame(this.positionFrame);
            this.positionFrame = null;
        }
    }

    /**
     * Returns the Angular CDK scroll strategy.
     *
     * Avoid `overlay.scrollStrategies.block()` for `lockOutsideScroll`. Changing document state
     * can disrupt scroll-driven interfaces such as a shrinking toolbar or header.
     */
    private resolveCdkScrollStrategy(): ScrollStrategy {
        // The shared scroll handler also updates positioning for ordinary scroll containers.
        // CDK's close strategy would detach the portal and leave the `open` state out of sync.
        return this.overlay.scrollStrategies.noop();
    }

    /**
     * Configures CDK from one snapshot of the inputs and the active trigger's direction, including
     * changes while the panel is visible.
     */
    private createPositions(): ConnectedPosition[] {
        return popoverPositions({
            side: this.side(),
            align: this.align(),
            direction: this.direction(),
            sideOffset: this.sideOffset(),
            alignOffset: this.alignOffset(),
            avoidCollisions: this.avoidCollisions(),
            allowCrossAxisFallback: this.allowCrossAxisFallback(),
        });
    }
}

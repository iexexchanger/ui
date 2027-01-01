import { uiLabel } from '../../utils/locale';
import { DOCUMENT } from '@angular/common';
import {
    createBodyScrollLockStrategy,
    UiLayerDirective,
    uiLayerContainsNode,
    uiLayerOwnsEvent,
    UiPortalContext,
} from '../../core/overlay';
import {
    afterNextRender,
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    contentChild,
    DestroyRef,
    effect,
    ElementRef,
    inject,
    Injector,
    input,
    output,
    signal,
    viewChild,
} from '@angular/core';

import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { CdkPortal } from '@angular/cdk/portal';

import { UiIconComponent } from '../../utils/icon.component';
import { X } from '@lucide/icons';

import type { Subscription } from 'rxjs';
import { animationFrameScheduler, timer } from 'rxjs';

import { cn, isDomNode } from '../../utils';
import { getUiTabStops, isUiFocusAvailable } from '../../utils/focus';
import { UiAlertDialogComponent } from './alert-dialog.component';
import { UiAlertDialogTitleComponent } from './alert-dialog-title.component';
import { UiAlertDialogDescriptionComponent } from './alert-dialog-description.component';
import type { UiAlertDialogSize } from './alert-dialog.types';

/**
 * Matches the CSS exit duration. With reduced motion, the overlay is released on the next turn
 * without waiting for an animation.
 */
const UI_ALERT_DIALOG_EXIT_DURATION_MS = 100;

/**
 * Duration of the feedback animation for blocked outside clicks.
 */
const UI_ALERT_DIALOG_BLOCKED_ANIMATION_DURATION_MS = 640;

/**
 * Renders the dialog through CDK Overlay and CdkPortal. The CDK overlay container sits outside
 * clipping ancestors, so `overflow: hidden` cannot crop the dialog. A CDK scroll strategy locks
 * page scrolling, and CDK a11y traps focus inside the panel. The portalled alertdialog owns
 * the accessible name, including labels supplied as static attributes.
 */
@Component({
    selector: 'ui-alert-dialog-content',
    imports: [UiLayerDirective, A11yModule, CdkPortal, UiIconComponent],
    template: `
        <ng-template cdkPortal>
            @if (shouldRender()) {
                <div
                    class="ui-alert-dialog-overlay"
                    data-slot="alert-dialog-overlay"
                    [attr.data-state]="animationState()"
                    aria-hidden="true"
                ></div>

                <div
                    class="ui-alert-dialog-positioner"
                    [attr.data-state]="animationState()"
                    (pointerdown)="handleInteractOutside($event)"
                >
                    <div
                        #panel
                        [uiLayer]="dialog.isOpen() && !closing()"
                        [class]="panelClass()"
                        [attr.data-size]="size()"
                        data-slot="alert-dialog-content"
                        [attr.data-state]="animationState()"
                        role="alertdialog"
                        aria-modal="true"
                        [attr.aria-label]="ariaLabel()"
                        [attr.aria-labelledby]="title() ? dialog.getTitleId() : null"
                        [attr.aria-describedby]="description() ? dialog.getDescriptionId() : null"
                        tabindex="-1"
                        [cdkTrapFocus]="dialog.isOpen() && !closing()"
                        [attr.inert]="dialog.isOpen() && !closing() ? null : ''"
                        [attr.aria-hidden]="dialog.isOpen() && !closing() ? null : 'true'"
                        [cdkTrapFocusAutoCapture]="false"
                        (keydown)="handlePanelKeydown($event)"
                    >
                        <div [class]="motionClass()">
                            @if (showCloseButton()) {
                                <button
                                    type="button"
                                    class="ui-alert-dialog-close [&_svg]:size-3!"
                                    [attr.aria-label]="localizedCloseButtonLabel()"
                                    (click)="closeFromCloseButton()"
                                >
                                    <ui-icon [icon]="closeIcon" aria-hidden="true" />
                                </button>
                            }

                            <div class="ui-alert-dialog-scroll-area ui-scroll-thin">
                                <div class="ui-alert-dialog-stack">
                                    <ng-content />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            }
        </ng-template>
    `,
    styles: [
        `
            :host {
                display: contents;
            }

            .ui-alert-dialog-overlay {
                position: fixed;
                inset: 0;
                z-index: var(--z-overlay, 1000);
                background: color-mix(in oklab, black 10%, transparent);
                backdrop-filter: blur(2px);
            }

            .ui-alert-dialog-overlay[data-state='open'] {
                animation: ui-alert-dialog-overlay-in 100ms ease-out both;
            }

            .ui-alert-dialog-overlay[data-state='closed'] {
                pointer-events: none;
                animation: ui-alert-dialog-overlay-out 100ms ease-in both;
            }

            .ui-alert-dialog-positioner {
                position: fixed;
                inset: 0;
                z-index: var(--z-dialog, 1100);
                display: grid;
                place-items: center;
                overflow: hidden;
                padding: 1rem;
                perspective: 1200px;
            }

            .ui-alert-dialog-positioner[data-state='closed'] {
                pointer-events: none;
            }

            .ui-alert-dialog-panel {
                width: 100%;
                max-height: min(42rem, calc(100dvh - 2rem));
                outline: none;
            }

            .ui-alert-dialog-panel[data-state='open'] {
                animation: ui-alert-dialog-panel-in 100ms ease-out both;
            }

            .ui-alert-dialog-panel[data-state='closed'] {
                animation: ui-alert-dialog-panel-out 100ms ease-in both;
            }

            .ui-alert-dialog-motion {
                position: relative;
                display: flex;
                width: 100%;
                max-height: inherit;
                min-height: 0;
                flex-direction: column;
                overflow: hidden;
                transform-origin: center center;
                transform-style: preserve-3d;
            }

            .ui-alert-dialog-scroll-area {
                max-height: inherit;
                min-height: 0;
                overflow-x: hidden;
                overflow-y: auto;
                overscroll-behavior: contain;
                padding: 1rem;
            }

            .ui-alert-dialog-stack {
                display: grid;
                min-width: 0;
                gap: 1rem;
            }

            .ui-alert-dialog-close {
                position: absolute;
                top: 0.875rem;
                inset-inline-end: 0.75rem;
                z-index: 2;
                display: inline-flex;
                width: 2rem;
                height: 2rem;
                align-items: center;
                justify-content: center;
                border: 0;
                border-radius: 9999px;
                color: var(--muted-foreground);
                background: transparent;
                cursor: pointer;
                transition:
                    color 150ms ease,
                    background-color 150ms ease,
                    transform 150ms ease;
            }

            .ui-alert-dialog-close ui-icon {
                display: inline-flex;
                width: 1rem;
                height: 1rem;
                align-items: center;
                justify-content: center;
                font-size: 1rem;
                line-height: 1;
            }

            .ui-alert-dialog-close:hover {
                color: var(--foreground);
                background: color-mix(in oklab, var(--muted) 85%, transparent);
            }

            .ui-alert-dialog-close:active {
                transform: scale(0.96);
            }

            .ui-alert-dialog-close:focus-visible {
                outline: 2px solid var(--ring);
                outline-offset: 2px;
            }

            .ui-alert-dialog-motion--outside-interaction-blocked {
                animation: ui-alert-dialog-outside-blocked 620ms cubic-bezier(0.18, 0.9, 0.22, 1);
            }

            @keyframes ui-alert-dialog-overlay-in {
                0% {
                    opacity: 0;
                    backdrop-filter: blur(0);
                }

                100% {
                    opacity: 1;
                    backdrop-filter: blur(2px);
                }
            }

            @keyframes ui-alert-dialog-overlay-out {
                0% {
                    opacity: 1;
                    backdrop-filter: blur(2px);
                }

                100% {
                    opacity: 0;
                    backdrop-filter: blur(0);
                }
            }

            @keyframes ui-alert-dialog-panel-in {
                from {
                    opacity: 0;
                    transform: scale(0.95);
                }
                to {
                    opacity: 1;
                    transform: scale(1);
                }
            }

            @keyframes ui-alert-dialog-panel-out {
                0% {
                    opacity: 1;
                    transform: translate3d(0, 0, 0) scale(1);
                }

                100% {
                    opacity: 0;
                    transform: scale(0.95);
                }
            }

            @keyframes ui-alert-dialog-outside-blocked {
                0% {
                    transform: translate3d(0, 0, 0) scale(1);
                }

                18% {
                    transform: translate3d(0, -2px, 0) scale(1.026);
                }

                38% {
                    transform: translate3d(0, 1px, 0) scale(0.992);
                }

                58% {
                    transform: translate3d(0, -1px, 0) scale(1.012);
                }

                76% {
                    transform: translate3d(0, 0, 0) scale(0.998);
                }

                100% {
                    transform: translate3d(0, 0, 0) scale(1);
                }
            }

            @media (prefers-reduced-motion: reduce) {
                .ui-alert-dialog-overlay,
                .ui-alert-dialog-panel,
                .ui-alert-dialog-motion--outside-interaction-blocked {
                    animation: none !important;
                }

                .ui-alert-dialog-close {
                    transition: none !important;
                }
            }
        `,
    ],
    host: {
        'data-slot': 'alert-dialog-content-host',
        '[attr.aria-label]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogContentComponent {
    /**
     * Parent alert dialog.
     */
    protected readonly dialog = inject(UiAlertDialogComponent);

    /**
     * Icon for the close button.
     */
    protected readonly closeIcon = X;

    /**
     * CDK service that creates the overlay.
     */
    private readonly overlay = inject(Overlay);
    private readonly documentRef = inject(DOCUMENT);
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    protected readonly title = contentChild(UiAlertDialogTitleComponent, { descendants: true });
    protected readonly description = contentChild(UiAlertDialogDescriptionComponent, { descendants: true });
    private detachSubscription: Subscription | null = null;
    private previousFocus: HTMLElement | null = null;
    private readonly portalContext = new UiPortalContext();

    /**
     * The default panel expands to 384 px on larger screens. Use sm to keep it at 320 px.
     */
    readonly size = input<UiAlertDialogSize>('default');

    /**
     * Accessible name for dialogs without a visible title. Missing labels and descriptions never
     * produce dangling `aria-labelledby` or `aria-describedby` references.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

    /**
     * Injector for scheduling `afterNextRender` outside the injection context.
     */
    private readonly injector = inject(Injector);

    /**
     * Cleans up the overlay and RxJS subscriptions on destruction.
     */
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Template portal for the dialog content.
     */
    private readonly portalRef = viewChild.required(CdkPortal);

    /**
     * Reference to the panel element.
     */
    private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');

    /**
     * Whether to show the close button.
     */
    readonly showCloseButton = input(false, { transform: booleanAttribute });

    /**
     * Whether Escape dismisses the dialog.
     */
    readonly closeOnEscape = input(true, { transform: booleanAttribute });

    /**
     * Whether an outside click or tap dismisses the dialog. Defaults to `false` so the user must
     * explicitly cancel, close, or confirm.
     */
    readonly closeOnInteractOutside = input(false, { transform: booleanAttribute });

    /**
     * Whether to animate the panel when an outside click cannot dismiss it.
     */
    readonly animateOnBlockedOutsideInteract = input(true, { transform: booleanAttribute });

    /**
     * Accessible label for the close button.
     */
    readonly closeButtonLabel = input(
        $localize`:@@components.alert-dialog.alert-dialog-content.text.001:Закрыть`,
    );
    protected readonly localizedCloseButtonLabel = uiLabel(this.closeButtonLabel, 'components.alert-dialog.alert-dialog-content.text.001', 'Close');

    /**
     * Emits when the user interacts outside the dialog.
     */
    readonly interactOutside = output<PointerEvent>();

    /**
     * Emits when the dialog blocks an outside interaction.
     */
    readonly blockedInteractOutside = output<PointerEvent>();

    /**
     * Tracks when the template portal becomes available after the first render. Attaching it
     * earlier is unreliable.
     */
    private readonly portalReady = signal(false);

    /**
     * Whether the overlay currently contains the dialog DOM.
     */
    private readonly rendered = signal(false);

    /**
     * Whether the exit animation is running.
     */
    protected readonly closing = signal(false);

    /**
     * Whether the panel is signaling a blocked dismissal.
     */
    private readonly outsideInteractionBlocked = signal(false);

    /**
     * Current CDK overlay reference.
     */
    private overlayRef: OverlayRef | null = null;

    /**
     * Schedules DOM removal after the exit animation.
     */
    private closeAnimationSubscription: Subscription | null = null;

    /**
     * Schedules the frame that restarts feedback for a blocked dismissal.
     */
    private blockAnimationFrameSubscription: Subscription | null = null;

    /**
     * Clears the blocked dismissal animation once it finishes.
     */
    private blockAnimationSubscription: Subscription | null = null;

    /**
     * Classes supplied on `ui-alert-dialog-content`.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Whether to render the dialog, including during exit.
     */
    protected readonly shouldRender = computed<boolean>(() => {
        return this.rendered();
    });

    /**
     * Current animation state.
     */
    protected readonly animationState = computed<'open' | 'closed'>(() => {
        return this.closing() ? 'closed' : 'open';
    });

    /**
     * Classes for the outer panel.
     */
    protected readonly panelClass = computed<string>(() => {
        return cn(
            'ui-alert-dialog-panel group/alert-dialog-content w-full',
            this.size() === 'sm' ? 'max-w-xs' : 'max-w-xs sm:max-w-sm',
            this.className(),
        );
    });

    /**
     * Classes for the inner presentation layer.
     */
    protected readonly motionClass = computed<string>(() => {
        return cn(
            'ui-alert-dialog-motion rounded-xl bg-popover text-popover-foreground ring-1 ring-foreground/10',
            this.outsideInteractionBlocked() && 'ui-alert-dialog-motion--outside-interaction-blocked',
        );
    });

    /**
     * Keeps the portal in sync with the open signal and coordinates cleanup of all resources.
     */
    public constructor() {
        /**
         * Marks the portal ready after the browser renders it. `afterNextRender` never runs on the
         * server.
         */
        afterNextRender(
            () => {
                this.portalReady.set(true);
            },
            { injector: this.injector },
        );

        /**
         * Synchronizes the dialog's open state with the CDK overlay.
         */
        effect(() => {
            if (!this.portalReady()) {
                return;
            }

            if (this.dialog.isOpen()) {
                this.openOverlay();

                return;
            }

            this.closeOverlayWithAnimation();
        });

        this.destroyRef.onDestroy(() => {
            this.clearCloseAnimationSubscription();
            this.clearBlockAnimationSubscriptions();
            this.disposeOverlay();
        });
    }

    /**
     * Dismisses the dialog from the close button.
     */
    protected closeFromCloseButton(): void {
        if (this.closing()) {
            return;
        }

        this.dialog.closeDialog();
    }

    /**
     * Handles a pointer press outside the panel.
     *
     * @param event Pointer event from the template.
     */
    protected handleInteractOutside(event: Event): void {
        if (!uiLayerOwnsEvent(event, this.panelRef()?.nativeElement)) {
            return;
        }
        if (this.closing()) {
            return;
        }

        if (event.defaultPrevented || !(event instanceof PointerEvent) || event.button !== 0) {
            return;
        }

        const panel = this.panelRef()?.nativeElement;
        const target = event.target;

        if (!panel || !isDomNode(target) || panel.contains(target)) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        this.interactOutside.emit(event);

        if (this.closeOnInteractOutside()) {
            this.dialog.closeDialog();

            return;
        }

        this.blockedInteractOutside.emit(event);
        this.playBlockedOutsideAnimation();
    }

    /**
     * Handles Escape inside the dialog. CDK manages keyboard focus through `cdkTrapFocus`.
     *
     * @param event Keyboard event from the template.
     */
    protected handlePanelKeydown(event: Event): void {
        if (!uiLayerOwnsEvent(event, this.panelRef()?.nativeElement)) {
            return;
        }
        if (this.closing()) {
            return;
        }

        if (!(event instanceof KeyboardEvent)) {
            return;
        }

        if (event.defaultPrevented || event.isComposing || event.key !== 'Escape') {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        if (this.closeOnEscape()) {
            this.dialog.closeDialog();

            return;
        }

        this.playBlockedOutsideAnimation();
    }

    /**
     * Opens the CDK overlay and attaches the portal.
     */
    private openOverlay(): void {
        this.clearCloseAnimationSubscription();

        if (!this.rendered()) {
            const active = this.documentRef.activeElement;
            this.previousFocus = active instanceof HTMLElement ? active : null;
        }
        this.closing.set(false);
        this.rendered.set(true);

        const overlayRef = this.getOrCreateOverlayRef();
        this.synchronizeTheme(overlayRef.overlayElement);

        if (!overlayRef.hasAttached()) {
            overlayRef.attach(this.portalRef());
        }

        afterNextRender(
            () => {
                this.focusPanelFallback();
            },
            { injector: this.injector },
        );
    }

    /**
     * Finishes the exit animation and releases the portal. Checks focus immediately before removal
     * so a move to another window or outside control during the animation takes precedence.
     */
    private closeOverlayWithAnimation(): void {
        this.portalContext.disconnect();
        if (!this.rendered()) {
            return;
        }

        if (this.closing()) {
            return;
        }

        this.closing.set(true);
        const panel = this.panelRef()?.nativeElement;
        if (panel) {
            panel.inert = true;
        }
        this.clearBlockAnimationSubscriptions();
        this.outsideInteractionBlocked.set(false);
        this.clearCloseAnimationSubscription();

        const reducedMotion = this.documentRef.defaultView?.matchMedia?.(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        this.closeAnimationSubscription = timer(
            reducedMotion ? 0 : UI_ALERT_DIALOG_EXIT_DURATION_MS,
        ).subscribe(() => {
            if (this.destroyRef.destroyed) {
                return;
            }

            const active = this.documentRef.activeElement;
            const focusResetToDocument =
                active === this.documentRef.body || active === this.documentRef.documentElement;
            const ownedFocus =
                focusResetToDocument || uiLayerContainsNode(this.panelRef()?.nativeElement, active);
            this.rendered.set(false);
            this.closing.set(false);
            this.detachOverlay();
            if (this.dialog.restoreFocus() && ownedFocus) {
                const target = this.dialog.getTrigger() ?? this.previousFocus;
                if (target?.isConnected && !target.closest('[inert]')) {
                    target.focus({ preventScroll: true });
                }
            }

            this.closeAnimationSubscription = null;
        });
    }

    /**
     * Returns the current CDK overlay or creates one.
     */
    private getOrCreateOverlayRef(): OverlayRef {
        if (this.overlayRef) {
            return this.overlayRef;
        }

        this.overlayRef = this.overlay.create({
            hasBackdrop: false,
            disposeOnNavigation: true,
            width: '100vw',
            height: '100dvh',
            positionStrategy: this.overlay.position().global().top('0').left('0'),
            scrollStrategy: createBodyScrollLockStrategy(this.documentRef),
        });

        const overlayRef = this.overlayRef;
        this.detachSubscription = overlayRef.detachments().subscribe(() => {
            this.portalContext.disconnect();
            this.detachSubscription?.unsubscribe();
            this.detachSubscription = null;
            this.overlayRef = null;
            this.clearCloseAnimationSubscription();
            this.clearBlockAnimationSubscriptions();
            this.rendered.set(false);
            this.closing.set(false);
            this.dialog.closeDialog();
            queueMicrotask(() => overlayRef.dispose());
        });
        return overlayRef;
    }

    /**
     * Detaches the portal from the overlay.
     */
    private detachOverlay(): void {
        this.portalContext.disconnect();
        if (!this.overlayRef?.hasAttached()) {
            return;
        }

        this.overlayRef.detach();
    }

    /**
     * Disposes of the overlay and its resources.
     */
    private disposeOverlay(): void {
        this.portalContext.disconnect();
        this.detachSubscription?.unsubscribe();
        this.detachSubscription = null;
        this.overlayRef?.dispose();
        this.overlayRef = null;
    }

    /**
     * Focuses `cdkFocusInitial` first, then the cancel action, then the panel if no child can take
     * focus. CDK's automatic restoration is disabled so `restoreFocus` applies after exit.
     */
    private focusPanelFallback(): void {
        if (!this.dialog.isOpen() || this.closing()) {
            return;
        }

        const panel = this.panelRef()?.nativeElement;

        if (!panel) {
            return;
        }

        const activeElement = panel.ownerDocument.activeElement;

        if (activeElement instanceof HTMLElement && panel.contains(activeElement)) {
            return;
        }

        // An explicit initial target may be hidden by a condition. Skip it so the cancel action or
        // fallback panel can still receive focus.
        const firstAvailable = (selector: string): HTMLElement | undefined =>
            Array.from(panel.querySelectorAll<HTMLElement>(selector)).find(isUiFocusAvailable);
        const initial = firstAvailable('[cdkFocusInitial]') ??
            firstAvailable('[data-slot="alert-dialog-cancel"]') ?? getUiTabStops(panel)[0];
        (initial ?? panel).focus({ preventScroll: true });
    }

    /**
     * Plays a subtle bounce when an outside click cannot close the dialog.
     */
    private playBlockedOutsideAnimation(): void {
        if (
            !this.animateOnBlockedOutsideInteract() ||
            this.documentRef.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ) {
            return;
        }

        this.clearBlockAnimationSubscriptions();
        this.outsideInteractionBlocked.set(false);

        this.blockAnimationFrameSubscription = timer(0, animationFrameScheduler).subscribe(() => {
            if (this.destroyRef.destroyed) {
                return;
            }

            this.outsideInteractionBlocked.set(true);
            this.blockAnimationFrameSubscription = null;

            this.blockAnimationSubscription = timer(UI_ALERT_DIALOG_BLOCKED_ANIMATION_DURATION_MS).subscribe(
                () => {
                    if (this.destroyRef.destroyed) {
                        return;
                    }

                    this.outsideInteractionBlocked.set(false);
                    this.blockAnimationSubscription = null;
                },
            );
        });
    }

    /**
     * Cancels the pending exit animation subscription.
     */
    private clearCloseAnimationSubscription(): void {
        this.closeAnimationSubscription?.unsubscribe();
        this.closeAnimationSubscription = null;
    }

    /**
     * Cancels the subscriptions that restart and clear blocked dismissal feedback.
     */
    private clearBlockAnimationSubscriptions(): void {
        this.blockAnimationFrameSubscription?.unsubscribe();
        this.blockAnimationFrameSubscription = null;

        this.blockAnimationSubscription?.unsubscribe();
        this.blockAnimationSubscription = null;
    }

    /**
     * Copies the local theme and text direction into the portal, including nested dark sections.
     * Reads them on open so closed dialogs retain no DOM observers.
     */
    private synchronizeTheme(pane: HTMLElement): void {
        const source = this.dialog.getTrigger() ?? this.hostElement;
        this.portalContext.connect(source, pane);
    }
}

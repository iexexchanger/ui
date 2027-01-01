import { UiChanges } from '../../core/behavior/changes';
import { UiLocalizedAriaDirective } from '../../utils/localized-aria.directive';
import { UI_ADAPTIVE_CONTROLS, bindUiHostBack } from '../../core/overlay/adaptive';
import { isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Injector,
    PLATFORM_ID,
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
import type { AfterRenderRef, AfterViewInit, OnDestroy, Signal } from '@angular/core';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Overlay } from '@angular/cdk/overlay';
import type { OverlayRef } from '@angular/cdk/overlay';
import { CdkPortal } from '@angular/cdk/portal';
import { filter, fromEvent, timer } from 'rxjs';
import type { Subscription } from 'rxjs';

import {
    UiPortalContext,
    acquireBodyScrollLock,
    registerUiLayer,
    uiLayerOwnsEvent,
} from '../../core/overlay';
import { isDomNode } from '../../utils/dom';
import { UiDialogComponent } from './dialog.component';
import { UiDialogContext } from './dialog-context';
import { focusDialogOnOpen } from './dialog-focus';
import {
    createDialogLayoutPolicy,
    dialogCloseButtonClass,
    dialogExitDelay,
    dialogPanelClass,
    resolveDialogLayout,
} from './dialog-layout';
import type { UiDialogScrollableComponent } from './dialog-scrollable.component';
import type { UiDialogPresentation, UiDialogPlacement, UiDialogScrollMode, UiDialogSize } from './dialog.types';
import { bindDialogViewport } from './dialog-viewport';

/**
 * Renders the dialog overlay and positions the panel at `center` or `top`. Supports `viewport` and
 * `content` scrolling, dynamic viewport sizing via `100dvh`, page scroll locking, and an Angular
 * CDK focus trap. Handles Escape and outside clicks and keeps content mounted until the exit
 * animation finishes.
 */
@Component({
    selector: 'ui-dialog-content',
    imports: [UiLocalizedAriaDirective, CdkPortal, CdkTrapFocus],
    template: `
        <ng-template cdkPortal>
            @if (isMounted()) {
                <div
                    class="ui-dialog-overlay"
                    [attr.data-state]="animationState()"
                    aria-hidden="true"
                ></div>

                <div
                    #viewport
                    class="ui-dialog-viewport no-scrollbar"
                    [attr.data-state]="animationState()"
                    [attr.data-scroll-mode]="scrollMode()"
                    [attr.data-placement]="placement()"
                    (pointerdown)="closeFromOutsidePointer($event)"
                >
                    <div
                        class="ui-dialog-positioner"
                        [attr.data-placement]="placement()"
                        [style.--ui-dialog-viewport-padding]="resolvedViewportPadding()"
                        [style.--ui-dialog-top-offset]="resolvedTopOffset()"
                    >
                        <div
                            #panel
                            (input)="editScope?.edited()"
                            [cdkTrapFocus]="dialog.isOpen()"
                            [cdkTrapFocusAutoCapture]="false"
                            [id]="dialog.getContentId()"
                            [class]="panelClass()"
                            role="dialog"
                            [attr.data-presentation]="layoutMode()"
                            aria-modal="true"
                            tabindex="-1"
                            [attr.aria-labelledby]="dialog.getRegisteredTitleId()"
                            [attr.aria-describedby]="dialog.getRegisteredDescriptionId()"
                            [attr.data-state]="animationState()"
                            [attr.inert]="dialog.isOpen() ? null : ''"
                            [attr.aria-hidden]="dialog.isOpen() ? null : 'true'"
                            [attr.data-scroll-mode]="scrollMode()"
                            [attr.data-placement]="placement()"
                            [attr.data-content-scroll]="contentScrollEnabled() ? 'true' : 'false'"
                            [attr.data-sticky-header]="stickyHeader() ? 'true' : 'false'"
                            [attr.data-sticky-footer]="stickyFooter() ? 'true' : 'false'"
                            [style.--ui-dialog-width]="layout().width"
                            [style.--ui-dialog-max-width]="layout().maxWidth"
                            [style.--ui-dialog-max-height]="layout().maxHeight"
                            [style.--ui-dialog-close-slot]="
                                showCloseButton() ? 'var(--control-height-sm, 1.75rem)' : '0px'
                            "
                        >
                            <ng-content />
                            @if (editScope?.issue(); as issue) {
                                <p role="alert" class="text-sm text-destructive">{{ issue.message }}</p>
                            }

                            @if (showCloseButton()) {
                                <button
                                    type="button"
                                    [class]="closeButtonClass()"
                                    uiLocalizedAria="Закрыть диалог"
                                    i18n-uiLocalizedAria="@@ui.dialog.close"
                                    [uiAriaMessage]="['ui.dialog.close', 'Close dialog']"
                                    (click)="closeDialog()"
                                >
                                    <span class="ui-dialog-close-glyph" aria-hidden="true"></span>
                                </button>
                            }
                        </div>
                    </div>
                </div>
            }
        </ng-template>
    `,
    styleUrl: './dialog-layout.scss',
    host: {
        'data-slot': 'dialog-content',
        '(document:keydown.escape)': 'closeFromEscape($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogContentComponent implements AfterViewInit, OnDestroy {
    protected readonly editScope = inject(UiChanges, { optional: true });
    /**
     * Shared context for this dialog.
     */
    protected readonly dialog = inject(UiDialogContext);
    private readonly primitive = inject(UiDialogComponent, { optional: true });

    /**
     * Binds `afterNextRender` callbacks to this component's lifetime.
     */
    private readonly injector = inject(Injector);

    /**
     * Root element of the content component.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly overlay = inject(Overlay);
    private readonly portal = viewChild.required(CdkPortal);
    private readonly ready = signal(false);
    private overlayRef: OverlayRef | null = null;
    private renderRef: AfterRenderRef | null = null;
    private detachSubscription: Subscription | null = null;
    private releaseLayer: (() => void) | null = null;
    private registeredPanel: HTMLElement | null = null;

    /**
     * Viewport used to position the dialog.
     */
    private readonly viewportRef = viewChild<ElementRef<HTMLElement>>('viewport');

    /**
     * Visible dialog panel.
     */
    private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');

    /**
     * Registered scrollable region.
     */
    private readonly registeredScrollable = signal<UiDialogScrollableComponent | null>(null);

    /**
     * Shows the corner close button by default. A footer can provide its own close action
     * independently.
     */
    readonly showCloseButton = input(true, { transform: booleanAttribute });

    /**
     * Whether a click outside the panel closes the dialog.
     */
    readonly closeOnOutsideClick = input(true, { transform: booleanAttribute });

    /**
     * Whether Escape closes the dialog.
     */
    readonly closeOnEscape = input(true, { transform: booleanAttribute });

    /**
     * Whether to lock page scrolling while the dialog is open.
     */
    readonly lockBodyScroll = input(true, { transform: booleanAttribute });

    /**
     * Defaults to `viewport`, which scrolls the whole panel. Use `content` with
     * `ui-dialog-scrollable` for an inner scroll region. Below 16 rem of available viewport
     * height the entire panel scrolls so pinned actions cannot cover the content.
     */
    readonly scrollMode = input<UiDialogScrollMode>('viewport');

    /**
     * Dialog placement. Defaults to the center.
     */
    readonly placement = input<UiDialogPlacement>('center');

    /**
     * Maximum width preset. Defaults to `md` (32 rem). Use `sm` for a compact 24 rem form.
     */
    readonly size = input<UiDialogSize>('md');
    private readonly profile = inject(UI_ADAPTIVE_CONTROLS, { optional: true });
    private readonly resolvePresentation = createDialogLayoutPolicy();
    /**
     * Overrides compact layout for this dialog without recreating the form on resize.
     * Defaults to auto with an adaptive profile and centered otherwise.
     */
    readonly presentation = input<UiDialogPresentation>(this.profile?.options.dialogs ?? (this.profile ? 'auto' : 'centered'));
    protected readonly layoutMode = computed(() =>
        this.resolvePresentation(this.presentation(), this.size(), this.placement() === 'top'),
    );

    /**
     * Explicit panel width, such as `520px`, `42rem`, or `min(92vw, 680px)`.
     */
    readonly width = input<string | null>(null);

    /**
     * Maximum panel width. Defaults to the width from `size`.
     */
    readonly maxWidth = input<string | null>(null);

    /**
     * Maximum panel height in `scrollMode="content"`.
     */
    readonly maxHeight = input<string | null>(null);

    /**
     * Space around the dialog. Defaults to the fluid value `clamp(1rem, 3vw, 2rem)`.
     */
    readonly viewportPadding = input<string | null>(null);

    /**
     * Constrains the overlay to the visible viewport above the keyboard and during zoom. The
     * default layout uses `100dvh`.
     */
    readonly fitVisualViewport = input(!!this.profile, { transform: booleanAttribute });

    /**
     * Extra top inset for `placement="top"`.
     */
    readonly topOffset = input<string | null>(null);

    /**
     * Pins the first header inside `ui-dialog-scrollable` in content mode. Defaults to false.
     * A header before the scroll region stays visible during inner scrolling.
     */
    readonly stickyHeader = input(false, { transform: booleanAttribute });

    /**
     * Pins the last footer inside `ui-dialog-scrollable` in content mode. Defaults to false.
     * A footer after the scroll region stays visible during inner scrolling.
     */
    readonly stickyFooter = input(false, { transform: booleanAttribute });

    /**
     * Whether the overlay and panel are mounted in the DOM.
     */
    protected readonly isMounted = signal(false);

    /**
     * Lets callers defer expensive projected content. The signal stays active until the portal
     * unmounts after exit. Reopening during exit preserves the projected view.
     */
    public readonly mounted: Signal<boolean> = this.isMounted.asReadonly();

    /**
     * Current animation state of the panel and overlay.
     */
    protected readonly animationState = signal<'open' | 'closed'>('closed');

    /**
     * Whether the dialog has opened before.
     */
    private wasOpen = false;

    /**
     * Release handle for the page scroll lock.
     */
    private releaseScrollLock: (() => void) | null = null;

    /**
     * Subscription that delays content removal.
     */
    private closeAnimationSubscription: Subscription | null = null;

    /**
     * Subscription to clicks outside the panel.
     */
    private outsidePointerSubscription: Subscription | null = null;

    /**
     * Pending animation frame for opening.
     */
    private openAnimationFrameId: number | null = null;

    /**
     * Whether this component instance has been destroyed.
     */
    private destroyed = false;
    private readonly portalContext = new UiPortalContext();

    /**
     * Classes applied to the panel. Set `--ui-dialog-inset` to change the default 1 rem
     * padding together with the footer and scrollable area.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Whether the dialog actually scrolls its content internally.
     */
    protected readonly contentScrollEnabled = computed<boolean>(() => {
        return this.scrollMode() === 'content' && this.registeredScrollable() !== null;
    });

    /**
     * Resize without recreating the portal, refocusing the panel, or replacing projected content.
     */
    protected readonly layout = computed(() =>
        resolveDialogLayout({
            width: this.width(),
            maxWidth: this.maxWidth(),
            maxHeight: this.maxHeight(),
            size: this.size(),
        }),
    );

    /**
     * Resolved safe viewport insets.
     */
    protected readonly resolvedViewportPadding = computed<string>(() => {
        return this.viewportPadding() ?? 'clamp(1rem, 3vw, 2rem)';
    });

    /**
     * Resolved top inset for top-aligned dialogs.
     */
    protected readonly resolvedTopOffset = computed<string>(() => {
        return this.topOffset() ?? '0px';
    });

    /**
     * Applies shared dialog geometry while preserving the caller's classes.
     */
    protected readonly panelClass = computed(() => dialogPanelClass(this.className()));
    protected readonly closeButtonClass = computed(() => dialogCloseButtonClass());

    /**
     * Ties geometry to the current portal and ties scroll locking and animations to the dialog's
     * open state.
     */
    public constructor() {
        bindUiHostBack(
            () => this.panelRef()?.nativeElement,
            () => {
                if (!(this.dialog.isOpen() && this.closeOnEscape())) return false;
                this.dialog.closeDialog();
                return true;
            },
        );
        bindDialogViewport(this.viewportRef, this.fitVisualViewport);
        effect(() => {
            const open = this.dialog.isOpen();
            const lock = this.lockBodyScroll();
            if (!this.browser || !this.ready()) {
                return;
            }
            untracked(() => {
                if (open) {
                    this.openWithAnimation();
                    if (lock) {
                        this.acquireBodyScrollLock();
                    } else {
                        this.releaseBodyScrollLock();
                    }
                } else {
                    this.closeWithAnimation();
                }
            });
        });
    }

    /**
     * Waits for the portal template before mounting a dialog that starts open.
     */
    public ngAfterViewInit(): void {
        this.ready.set(true);
    }

    /**
     * Disposes the overlay and all pending work even if the owner disappears during exit.
     */
    public ngOnDestroy(): void {
        this.destroyed = true;
        this.renderRef?.destroy();
        this.renderRef = null;
        this.cancelOpenAnimationFrame();
        this.clearCloseAnimation();
        this.teardownOutsidePointerSubscription();
        this.releaseBodyScrollLock();
        this.releaseLayer?.();
        this.releaseLayer = null;
        this.disposeOverlay();
    }

    /**
     * Schedules the entrance animation for the next frame.
     *
     * @param callback Work to run in that frame.
     */
    private scheduleOpenAnimationFrame(callback: () => void): void {
        this.cancelOpenAnimationFrame();

        const view = this.hostElement.ownerDocument.defaultView;

        if (!view) {
            callback();
            return;
        }

        this.openAnimationFrameId = view.requestAnimationFrame(() => {
            this.openAnimationFrameId = null;

            if (this.destroyed || !this.dialog.isOpen()) {
                return;
            }

            callback();
        });
    }

    /**
     * Cancels the pending entrance animation frame.
     */
    private cancelOpenAnimationFrame(): void {
        const frameId = this.openAnimationFrameId;

        if (frameId === null) {
            return;
        }

        const view = this.hostElement.ownerDocument.defaultView;

        if (view) {
            view.cancelAnimationFrame(frameId);
        }

        this.openAnimationFrameId = null;
    }

    /**
     * Registers the internal scroll region.
     *
     * @param scrollable Scrollable component instance.
     */
    public registerScrollable(scrollable: UiDialogScrollableComponent): void {
        this.registeredScrollable.set(scrollable);
    }

    /**
     * Unregisters the internal scroll region.
     *
     * @param scrollable Previously registered component.
     */
    public unregisterScrollable(scrollable: UiDialogScrollableComponent): void {
        if (this.registeredScrollable() === scrollable) {
            this.registeredScrollable.set(null);
        }
    }

    /**
     * Closes the dialog from its built-in button.
     */
    protected closeDialog(): void {
        this.dialog.closeDialog();
    }

    /**
     * Closes the dialog on Escape. Angular filters `document:keydown.escape` and types `$event` as
     * `Event`, so the handler accepts the base event type.
     *
     * @param event Document keydown event.
     */
    protected closeFromEscape(event: Event): void {
        if (event.defaultPrevented || ('isComposing' in event && event.isComposing)) {
            return;
        }
        if (!uiLayerOwnsEvent(event, this.panelRef()?.nativeElement)) {
            return;
        }
        if (!this.dialog.isOpen() || !this.closeOnEscape()) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        this.dialog.closeDialog();
    }

    /**
     * Dismisses the dialog on a primary press in its own viewport. Cancel the browser's
     * follow-up focus change only for a handled dismissal so it cannot blur the trigger
     * immediately after focus has returned.
     *
     * @param event Pointer event from the dialog viewport.
     */
    protected closeFromOutsidePointer(event: PointerEvent): void {
        if (event.defaultPrevented || event.button !== 0) {
            return;
        }
        if (!uiLayerOwnsEvent(event, this.panelRef()?.nativeElement)) {
            return;
        }
        if (!this.dialog.isOpen() || !this.closeOnOutsideClick()) {
            return;
        }

        const target = event.target;

        if (!isDomNode(target)) {
            return;
        }

        const panel = this.panelRef()?.nativeElement;

        if (panel?.contains(target)) {
            return;
        }

        event.preventDefault();
        this.dialog.closeDialog();
    }

    /**
     * Reuses a portal during a reversed exit. Keep the initial focus choice until the next
     * frame so a control focused while the dialog mounts can retain keyboard input.
     */
    private openWithAnimation(): void {
        if (this.wasOpen && this.overlayRef?.hasAttached()) {
            return;
        }
        this.clearCloseAnimation();

        if (!this.wasOpen) {
            this.wasOpen = true;

            if (this.lockBodyScroll()) {
                this.acquireBodyScrollLock();
            }
        }

        if (!this.isMounted()) {
            this.isMounted.set(true);
            this.animationState.set('closed');
        }

        // Move the fixed layer outside transformed, contained, or clipping ancestors while
        // preserving the Angular context of projected content.
        const overlayRef = this.getOrCreateOverlay();
        this.synchronizeTheme(overlayRef.overlayElement);
        if (!overlayRef.hasAttached()) {
            overlayRef.attach(this.portal());
        }

        this.renderRef?.destroy();
        this.renderRef = afterNextRender(
            () => {
                this.renderRef = null;
                if (this.destroyed || !this.dialog.isOpen()) {
                    return;
                }
                const panel = this.panelRef()?.nativeElement;
                if (panel) {
                    panel.inert = false;
                    this.registeredPanel = panel;
                    this.primitive?.registerContent(panel);
                    this.releaseLayer ??= registerUiLayer(panel);
                }
                this.resetScrollPositions();
                this.setupOutsidePointerSubscription();

                const previousFocus = panel?.ownerDocument.activeElement ?? null;
                this.scheduleOpenAnimationFrame(() => {
                    this.animationState.set('open');
                    focusDialogOnOpen(panel, previousFocus);
                });
            },
            { injector: this.injector },
        );
    }

    /**
     * Animates the dialog closed and defers content removal until exit completes.
     */
    private closeWithAnimation(): void {
        this.portalContext.disconnect();
        // Neither a pending render nor an opening frame may revive a closed layer. The parent
        // should receive the next event immediately.
        this.renderRef?.destroy();
        this.renderRef = null;
        this.cancelOpenAnimationFrame();
        this.releaseLayer?.();
        this.releaseLayer = null;
        if (!this.wasOpen && !this.isMounted()) {
            return;
        }

        this.wasOpen = false;
        this.teardownOutsidePointerSubscription();

        if (!this.isMounted()) {
            this.releaseBodyScrollLock();
            return;
        }

        this.animationState.set('closed');
        const panel = this.panelRef()?.nativeElement;
        if (panel) {
            panel.inert = true;
        }
        this.clearCloseAnimation();

        this.closeAnimationSubscription = timer(dialogExitDelay(this.hostElement)).subscribe(() => {
            this.isMounted.set(false);
            this.releaseBodyScrollLock();
            this.closeAnimationSubscription = null;
            this.disposeOverlay();
        });
    }

    /** Give each opening a live `OverlayRef`, including when reopening after navigation. */
    private getOrCreateOverlay(): OverlayRef {
        if (this.overlayRef) {
            return this.overlayRef;
        }
        const overlayRef = this.overlay.create({
            hasBackdrop: false,
            disposeOnNavigation: true,
            width: '100vw',
            height: '100dvh',
            panelClass: 'ui-dialog-cdk-pane',
            positionStrategy: this.overlay.position().global().top('0').left('0'),
            scrollStrategy: this.overlay.scrollStrategies.noop(),
        });
        this.overlayRef = overlayRef;
        this.detachSubscription = overlayRef.detachments().subscribe(() => {
            this.disposeOverlay();
            this.cancelOpenAnimationFrame();
            this.renderRef?.destroy();
            this.renderRef = null;
            this.clearCloseAnimation();
            this.teardownOutsidePointerSubscription();
            this.releaseLayer?.();
            this.releaseLayer = null;
            this.releaseBodyScrollLock();
            this.wasOpen = false;
            this.isMounted.set(false);
            this.dialog.closeDialog({ restoreFocus: false });
        });
        return overlayRef;
    }

    /** Unsubscribe before disposal to prevent `detachments` from closing the dialog twice. */
    private disposeOverlay(): void {
        this.portalContext.disconnect();
        const panel = this.registeredPanel;
        if (panel) {
            this.primitive?.unregisterContent(panel);
        }
        this.registeredPanel = null;
        this.detachSubscription?.unsubscribe();
        this.detachSubscription = null;
        const overlayRef = this.overlayRef;
        this.overlayRef = null;
        overlayRef?.dispose();
    }

    /** Preserve the local theme when moving content into the overlay container. */
    private synchronizeTheme(pane: HTMLElement): void {
        this.portalContext.connect(this.hostElement, pane);
    }

    /**
     * Listens for presses outside the panel. A document listener also catches `pointerdown` outside
     * the Angular host or viewport when another overlay intercepts the press.
     */
    private setupOutsidePointerSubscription(): void {
        this.teardownOutsidePointerSubscription();

        const documentRef = this.hostElement.ownerDocument;

        if (!documentRef) {
            return;
        }

        // Keep the subscription for the full session. Reading the input on every press lets callers
        // enable or disable dismissal without reopening the dialog.
        this.outsidePointerSubscription = fromEvent<PointerEvent>(documentRef, 'pointerdown')
            .pipe(filter(() => this.dialog.isOpen()))
            .subscribe((event) => {
                if (!this.closeOnOutsideClick() || event.defaultPrevented || event.button !== 0) {
                    return;
                }
                if (!uiLayerOwnsEvent(event, this.panelRef()?.nativeElement)) {
                    return;
                }
                const target = event.target;

                if (!isDomNode(target)) {
                    return;
                }

                const panel = this.panelRef()?.nativeElement;

                if (!panel || panel.contains(target)) {
                    return;
                }

                this.dialog.closeDialog();
            });
    }

    /**
     * Stops listening for presses outside the panel.
     */
    private teardownOutsidePointerSubscription(): void {
        this.outsidePointerSubscription?.unsubscribe();
        this.outsidePointerSubscription = null;
    }

    /**
     * Cancels the timer that completes the exit animation.
     */
    private clearCloseAnimation(): void {
        this.closeAnimationSubscription?.unsubscribe();
        this.closeAnimationSubscription = null;
    }

    /**
     * Scrolls to the top on every open.
     */
    private resetScrollPositions(): void {
        this.viewportRef()?.nativeElement.scrollTo({ top: 0, left: 0 });
        this.registeredScrollable()?.scrollToTop();
    }

    /**
     * Locks page scrolling.
     */
    private acquireBodyScrollLock(): void {
        if (this.releaseScrollLock) {
            return;
        }

        this.releaseScrollLock = acquireBodyScrollLock(this.hostElement.ownerDocument);
    }

    /**
     * Releases the page scroll lock.
     */
    private releaseBodyScrollLock(): void {
        this.releaseScrollLock?.();
        this.releaseScrollLock = null;
    }
}

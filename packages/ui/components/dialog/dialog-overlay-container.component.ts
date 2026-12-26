import { UiChanges } from '../../core/behavior/changes';
import { UiLocalizedAriaDirective } from '../../utils/localized-aria.directive';
import { bindUiHostBack } from '../../core/overlay/adaptive';
import {
    ChangeDetectionStrategy,
    Component,
    Injector,
    afterNextRender,
    computed,
    forwardRef,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import type {
    AfterViewInit,
    ComponentRef,
    ElementRef,
    EmbeddedViewRef,
    OnDestroy,
} from '@angular/core';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkPortalOutlet } from '@angular/cdk/portal';
import type { ComponentPortal, TemplatePortal } from '@angular/cdk/portal';
import { timer } from 'rxjs';
import type { Subscription } from 'rxjs';

import { UiLayerDirective, uiLayerContainsNode, uiLayerOwnsEvent } from '../../core/overlay';
import { cn, isDomNode } from '../../utils';
import { UiDialogContext } from './dialog-context';
import { focusDialogOnOpen } from './dialog-focus';
import {
    createDialogLayoutPolicy,
    dialogCloseButtonClass,
    dialogExitDelay,
    dialogPanelClass,
    resolveDialogLayout,
} from './dialog-layout';
import { UI_DIALOG_CONFIG } from './dialog-tokens';
import type { UiDialogResolvedConfig } from './dialog-tokens';
import type { UiDialogCloseOptions } from './dialog.types';
import { bindDialogViewport } from './dialog-viewport';

/**
 * Internal CDK Overlay container for programmatic dialogs. Use `UiDialogService` instead of placing
 * this component directly in templates.
 */
@Component({
    selector: 'ui-dialog-overlay-container',
    imports: [UiLocalizedAriaDirective, UiLayerDirective, CdkPortalOutlet, CdkTrapFocus],
    template: `
        <div [class]="overlayClass()" [attr.data-state]="animationState()" aria-hidden="true"></div>

        <div
            #viewport
            class="ui-dialog-viewport no-scrollbar"
            [attr.data-state]="animationState()"
            [attr.data-scroll-mode]="config.scrollMode"
            [attr.data-placement]="config.placement"
            (pointerdown)="closeFromOutsidePointer($event)"
        >
            <div
                class="ui-dialog-positioner"
                [attr.data-placement]="config.placement"
                [style.--ui-dialog-viewport-padding]="config.viewportPadding"
                [style.--ui-dialog-top-offset]="config.topOffset"
            >
                <div
                    #panel
                    [uiLayer]="isOpen()"
                    (input)="editScope?.edited()"
                    [cdkTrapFocus]="isOpen()"
                    [cdkTrapFocusAutoCapture]="false"
                    [id]="getContentId()"
                    [class]="panelClass()"
                    role="dialog"
                    [attr.data-presentation]="layoutMode()"
                    aria-modal="true"
                    tabindex="-1"
                    [attr.aria-label]="config.ariaLabel"
                    [attr.aria-labelledby]="computedAriaLabelledBy()"
                    [attr.aria-describedby]="computedAriaDescribedBy()"
                    [attr.data-state]="animationState()"
                    [attr.inert]="isOpen() ? null : ''"
                    [attr.aria-hidden]="isOpen() ? null : 'true'"
                    [attr.data-scroll-mode]="config.scrollMode"
                    [attr.data-placement]="config.placement"
                    [attr.data-content-scroll]="contentScrollEnabled() ? 'true' : 'false'"
                    [attr.data-sticky-header]="config.stickyHeader ? 'true' : 'false'"
                    [attr.data-sticky-footer]="config.stickyFooter ? 'true' : 'false'"
                    [style.--ui-dialog-width]="layout().width"
                    [style.--ui-dialog-max-width]="layout().maxWidth"
                    [style.--ui-dialog-max-height]="layout().maxHeight"
                    [style.--ui-dialog-close-slot]="
                        config.showCloseButton ? 'var(--control-height-sm, 1.75rem)' : '0px'
                    "
                >
                    <ng-template cdkPortalOutlet />
                    @if (editScope?.issue(); as issue) {
                        <p role="alert" class="text-sm text-destructive">{{ issue.message }}</p>
                    }

                    @if (config.showCloseButton) {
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
    `,
    styleUrl: './dialog-layout.scss',
    providers: [
        {
            provide: UiDialogContext,
            useExisting: forwardRef(() => UiDialogOverlayContainerComponent),
        },
    ],
    host: {
        'data-slot': 'dialog-overlay-container',
        '(document:keydown.escape)': 'closeFromEscape($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogOverlayContainerComponent<TResult = unknown, TData = unknown>
    extends UiDialogContext
    implements AfterViewInit, OnDestroy
{
    protected readonly editScope = inject(UiChanges, { optional: true });
    /**
     * CDK portal outlet for the caller's component or template.
     */
    private readonly portalOutlet = viewChild.required(CdkPortalOutlet);
    private readonly resolvePresentation = createDialogLayoutPolicy();
    protected readonly layoutMode = computed(() =>
        this.resolvePresentation(this.config.presentation ?? 'centered', this.config.size, this.config.placement === 'top'),
    );

    /**
     * Viewport used to position the dialog.
     */
    private readonly viewportRef = viewChild<ElementRef<HTMLElement>>('viewport');

    /**
     * Visible dialog panel.
     */
    private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');

    /**
     * Injector for `afterNextRender` callbacks.
     */
    private readonly injector = inject(Injector);

    /**
     * Normalized settings for this service dialog.
     */
    protected readonly config = inject(UI_DIALOG_CONFIG) as UiDialogResolvedConfig<TResult, TData>;

    /**
     * Title ID registered by `ui-dialog-title`.
     */
    private readonly titleId = signal<string | null>(null);

    /**
     * Description ID registered by `ui-dialog-description`.
     */
    private readonly descriptionId = signal<string | null>(null);

    /**
     * Current animation state.
     */
    protected readonly animationState = signal<'open' | 'closed'>('closed');

    /**
     * Whether closing has started.
     */
    private closing = false;

    /**
     * Subscription to dialog close requests.
     */
    private closeRequestSubscription: Subscription | null = null;

    /**
     * Subscription for deferred dismissal.
     */
    private closeAnimationSubscription: Subscription | null = null;

    /**
     * Pending animation frame for opening.
     */
    private openAnimationFrameId: number | null = null;

    /**
     * Whether this component instance has been destroyed.
     */
    private destroyed = false;

    /**
     * Enable internal scrolling only in `content` mode. The service cannot inspect a dynamic portal
     * for `ui-dialog-scrollable` in advance. When selecting `content`, wrap the long section in
     * `ui-dialog-scrollable`.
     */
    protected readonly contentScrollEnabled = computed<boolean>(() => {
        return this.config.scrollMode === 'content';
    });

    /**
     * Resolves `aria-labelledby` from explicit settings and registered titles.
     */
    protected readonly computedAriaLabelledBy = computed<string | null>(() => {
        return this.config.ariaLabelledBy ?? this.titleId();
    });

    /**
     * Resolves `aria-describedby` from explicit settings and registered descriptions.
     */
    protected readonly computedAriaDescribedBy = computed<string | null>(() => {
        return this.config.ariaDescribedBy ?? this.descriptionId();
    });

    /**
     * Configuration for this opening stays fixed throughout the portal's lifetime.
     */
    protected readonly layout = computed(() => resolveDialogLayout(this.config));

    /**
     * Classes for the backdrop overlay.
     */
    protected readonly overlayClass = computed<string>(() => {
        return cn('ui-dialog-overlay', this.config.overlayClass ?? '');
    });

    /**
     * Merges settings for this opening with shared dialog classes.
     */
    protected readonly panelClass = computed(() => dialogPanelClass(this.config.panelClass));
    protected readonly closeButtonClass = computed(() =>
        dialogCloseButtonClass(this.config.closeButtonClass),
    );

    /**
     * Starts observing the portal and subscribes early enough to handle close requests from a
     * content constructor.
     */
    constructor() {
        super();
        bindUiHostBack(
            () => this.panelRef()?.nativeElement,
            () => {
                if (!(this.isOpen() && this.config.closeOnEscape && !this.closing)) return false;
                this.config.dialogRef.close();
                return true;
            },
        );
        bindDialogViewport(this.viewportRef, () => this.config.fitVisualViewport);
        // Subscribe before the container's `ngAfterViewInit`. User content already exists by then
        // and may request dismissal in its constructor.
        this.closeRequestSubscription = this.config.dialogRef.closeRequested$.subscribe((result) =>
            this.closeWithAnimation(result),
        );
    }

    /**
     * Opens the panel in the frame after attaching the portal. With `autoFocus` enabled,
     * use native tab order unless a control has already received focus.
     */
    public ngAfterViewInit(): void {
        afterNextRender(
            () => {
                if (this.closing || this.destroyed) {
                    return;
                }
                this.resetScrollPositions();

                const panel = this.panelRef()?.nativeElement;
                const previousFocus = panel?.ownerDocument.activeElement ?? null;
                this.scheduleOpenAnimationFrame(() => {
                    this.animationState.set('open');

                    if (this.config.autoFocus) {
                        focusDialogOnOpen(panel, previousFocus);
                    }
                });
            },
            { injector: this.injector },
        );
    }

    /**
     * Removes window listeners and interrupts any entrance or exit when the layer is removed.
     */
    public ngOnDestroy(): void {
        this.destroyed = true;
        this.cancelOpenAnimationFrame();
        this.closeRequestSubscription?.unsubscribe();
        this.closeAnimationSubscription?.unsubscribe();
        this.closeRequestSubscription = null;
        this.closeAnimationSubscription = null;
    }

    /**
     * Schedules the entrance animation for the next frame.
     *
     * @param callback Work to run in that frame.
     */
    private scheduleOpenAnimationFrame(callback: () => void): void {
        this.cancelOpenAnimationFrame();

        const view = this.viewportRef()?.nativeElement.ownerDocument.defaultView;

        if (!view) {
            callback();
            return;
        }

        this.openAnimationFrameId = view.requestAnimationFrame(() => {
            this.openAnimationFrameId = null;

            if (this.destroyed || this.closing) {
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

        const view = this.viewportRef()?.nativeElement.ownerDocument.defaultView;

        if (view) {
            view.cancelAnimationFrame(frameId);
        }

        this.openAnimationFrameId = null;
    }

    /**
     * Attaches component content to the dialog.
     *
     * @param portal Component portal to mount.
     */
    public attachComponentPortal<TComponent>(
        portal: ComponentPortal<TComponent>,
    ): ComponentRef<TComponent> {
        return this.portalOutlet().attachComponentPortal(portal);
    }

    /**
     * Attaches template content to the dialog.
     *
     * @param portal Template portal to mount.
     */
    public attachTemplatePortal<TContext>(
        portal: TemplatePortal<TContext>,
    ): EmbeddedViewRef<TContext> {
        return this.portalOutlet().attachTemplatePortal(portal);
    }

    /**
     * Checks focus ownership for this panel and its anchored child portals. A separate top-level
     * dialog owns its own focus even when nested physically inside this one.
     *
     * @param node Current focus target in the document.
     * @returns Whether the panel owns the target directly or through a chain of anchored overlays.
     */
    public ownsFocus(node: Node | null): boolean {
        return uiLayerContainsNode(this.panelRef()?.nativeElement, node);
    }

    /**
     * Returns the content element's ID.
     */
    public override getContentId(): string {
        return `${this.config.id}-content`;
    }

    /**
     * Returns the default ID for the dialog title.
     */
    public override getFallbackTitleId(): string {
        return `${this.config.id}-title`;
    }

    /**
     * Returns the default ID for the dialog description.
     */
    public override getFallbackDescriptionId(): string {
        return `${this.config.id}-description`;
    }

    /**
     * Returns the currently registered title ID.
     */
    public override getRegisteredTitleId(): string | null {
        return this.titleId();
    }

    /**
     * Returns the currently registered description ID.
     */
    public override getRegisteredDescriptionId(): string | null {
        return this.descriptionId();
    }

    /**
     * Registers the title element's ID.
     */
    public override registerTitle(id: string): void {
        this.titleId.set(id);
    }

    /**
     * Clears the registered title ID.
     */
    public override unregisterTitle(id: string): void {
        if (this.titleId() === id) {
            this.titleId.set(null);
        }
    }

    /**
     * Registers the description element's ID.
     */
    public override registerDescription(id: string): void {
        this.descriptionId.set(id);
    }

    /**
     * Clears the registered description ID.
     */
    public override unregisterDescription(id: string): void {
        if (this.descriptionId() === id) {
            this.descriptionId.set(null);
        }
    }

    /**
     * A service dialog remains open for the lifetime of its container.
     */
    public override isOpen(): boolean {
        return !this.closing && !this.config.dialogRef.isClosed();
    }

    /**
     * Closes the dialog.
     */
    public override closeDialog(options: UiDialogCloseOptions = {}): void {
        void options;

        this.config.dialogRef.close();
    }

    /**
     * Handles Escape dismissal. Angular filters `document:keydown.escape` and types `$event` as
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
        if (!this.config.closeOnEscape || this.closing) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        this.config.dialogRef.close();
    }

    /**
     * Handles dismissal from outside the panel.
     *
     * @param event Pointer press to check.
     */
    protected closeFromOutsidePointer(event: PointerEvent): void {
        if (event.defaultPrevented || event.button !== 0) {
            return;
        }
        if (!uiLayerOwnsEvent(event, this.panelRef()?.nativeElement)) {
            return;
        }
        if (!this.config.closeOnOutsideClick || this.closing) {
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

        this.config.dialogRef.close();
    }

    /**
     * Closes the dialog with an exit animation.
     *
     * @param result Value to return on close.
     */
    private closeWithAnimation(result?: TResult): void {
        if (this.closing) {
            return;
        }

        this.closing = true;
        const panel = this.panelRef()?.nativeElement;
        if (panel) {
            panel.inert = true;
        }
        this.cancelOpenAnimationFrame();
        this.animationState.set('closed');
        this.closeAnimationSubscription?.unsubscribe();
        this.closeAnimationSubscription = timer(dialogExitDelay(panel)).subscribe(() => {
            this.config.dialogRef.finishClose(result);
        });
    }

    /**
     * Resets the scroll position on open.
     */
    private resetScrollPositions(): void {
        this.viewportRef()?.nativeElement.scrollTo({ top: 0, left: 0 });
    }
}

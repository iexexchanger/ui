import { UiChanges } from '../../core/behavior/changes';
import { UiLocalizedAriaDirective } from '../../utils/localized-aria.directive';
import type { TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    ViewEncapsulation,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    linkedSignal,
    untracked,
    viewChild,
} from '@angular/core';
import { Overlay } from '@angular/cdk/overlay';
import type { OverlayRef } from '@angular/cdk/overlay';
import { CdkPortal, DomPortalOutlet } from '@angular/cdk/portal';
import { UiIconComponent } from '../../utils/icon.component';
import { X } from '@lucide/icons';
import { UiButtonComponent } from '../button';
import { cn } from '../../utils';
import { UI_HOST } from '../../core/behavior/host';
import { bindUiHostBack } from '../../core/overlay/adaptive';
import { UiPortalContext } from '../../core/overlay';
import { UiDrawerComponent } from './drawer.component';
import { UiDrawerController } from './drawer-controller';
import { acquireDrawerDocumentBackdrop } from './drawer-dom';
import type { UiDrawerControllerOptions } from './drawer-controller';
import { UiDrawerPortalComponent } from './drawer-portal.component';
import { UiDrawerOverlayComponent } from './drawer-overlay.component';
import { UiDrawerSwipeHandleComponent } from './drawer-swipe-handle.component';
import type { UiDrawerFocusTarget } from './drawer.types';

/**
 * Creates a client-side portal and connects Angular inputs to the drawer controller.
 *
 * Content stays mounted through the exit transition. High-frequency gesture events run outside
 * signals so Angular updates only the public state and template. `afterRenderEffect` creates no
 * portal on the server. While open, the portal follows changes to the local theme, tokens,
 * font, direction, and language. The dialog inside the portal owns the accessible name.
 */
@Component({
    selector: 'ui-drawer-content',
    imports: [
        UiLocalizedAriaDirective,
        NgTemplateOutlet,
        CdkPortal,
        UiButtonComponent,
        UiIconComponent,
        UiDrawerOverlayComponent,
        UiDrawerSwipeHandleComponent,
    ],
    template: `
        <ng-template cdkPortal #backdropPortal>
            <div uiDrawerOverlay [class]="overlayClass()" hidden></div>
        </ng-template>
        <ng-template cdkPortal #popupPortal>
            <div class="ui-drawer-viewport" hidden>
                <div
                    [id]="drawer.getContentId()"
                    [class]="panelClass()"
                    (input)="editScope?.edited()"
                    data-slot="drawer-popup"
                    [attr.data-variant]="drawer.variant()"
                    [attr.data-state]="drawer.isOpen() ? 'open' : 'closed'"
                    [attr.data-sticky-header]="stickyHeader() ? '' : null"
                    [attr.data-sticky-footer]="stickyFooter() ? '' : null"
                    [attr.data-close-button]="showCloseButton() ? '' : null"
                    [attr.aria-label]="ariaLabel()"
                    [attr.aria-labelledby]="drawer.getRegisteredTitleId()"
                    [attr.aria-describedby]="drawer.getRegisteredDescriptionId()"
                    [attr.aria-modal]="drawer.modal() === true ? 'true' : null"
                    [style.--drawer-content-max-height]="panelMaxHeight()"
                    [style.--drawer-content-width]="panelWidth()"
                    [style.--drawer-content-height]="panelHeight()"
                    role="dialog"
                    tabindex="-1"
                >
                    @if (showHandle() ?? drawer.showSwipeHandle()) {
                        <div uiDrawerSwipeHandle></div>
                    }
                    <div
                        class="ui-drawer-body flex min-h-0 min-w-0 flex-1 flex-col"
                        data-slot="drawer-content"
                        data-base-ui-drawer-content
                        [attr.data-scrollable]="scrollable() ? '' : null"
                    >
                        <ng-content />
                        @if (editScope?.issue(); as issue) {
                            <p role="alert" class="text-sm text-destructive">{{ issue.message }}</p>
                        }
                        @if (bodyTemplate(); as body) {
                            <ng-container
                                [ngTemplateOutlet]="body"
                                ngTemplateOutletInjector="outlet"
                            />
                        }
                    </div>
                    @if (showCloseButton()) {
                        <button
                            uiButton
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            class="absolute end-2 top-2"
                            uiLocalizedAria="Закрыть панель"
                            i18n-uiLocalizedAria="@@ui.drawer.close"
                            [uiAriaMessage]="['ui.drawer.close', 'Close panel']"
                            (click)="closeFromButton($event)"
                        >
                            <ui-icon [icon]="closeIcon" aria-hidden="true" />
                        </button>
                    }
                </div>
            </div>
        </ng-template>
    `,
    styleUrls: ['./drawer.component.scss', './drawer-scroll-fade.scss'],
    encapsulation: ViewEncapsulation.None,
    host: {
        style: 'display: contents',
        '[attr.aria-label]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerContentComponent {
    protected readonly editScope = inject(UiChanges, { optional: true });
    protected readonly drawer = inject(UiDrawerComponent);
    private readonly overlay = inject(Overlay);
    private readonly portalSettings = inject(UiDrawerPortalComponent, { optional: true });
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly portal = viewChild.required('popupPortal', { read: CdkPortal });
    private readonly backdropPortal = viewChild.required('backdropPortal', { read: CdkPortal });
    private overlayRef: OverlayRef | null = null;
    private backdropOutlet: DomPortalOutlet | null = null;
    private documentBackdropHost: HTMLElement | null = null;
    private readonly portalContext = new UiPortalContext();
    private readonly documentBackdropContext = new UiPortalContext();
    private releaseDocumentBackdrop: (() => void) | null = null;
    private readonly nativeHost = inject(UI_HOST, { optional: true });
    private controller: UiDrawerController | null = null;
    protected readonly closeIcon = X;

    /**
     * Appends lazy content after projected content. On open, Angular instantiates it in the
     * portal injector. The view is destroyed after the exit transition unless `keepMounted`
     * retains it with the drawer.
     */
    readonly bodyTemplate = input<TemplateRef<void> | null>(null);

    /**
     * Drawer and backdrop classes target their respective portal nodes. Size and spacing
     * utilities override the base component styles.
     */
    readonly className = input<string>('', { alias: 'class' });
    readonly overlayClass = input<string>('');
    /**
     * Names the dialog when no Drawer title is registered. Omitted by default.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly showCloseButton = input(false, { transform: booleanAttribute });
    readonly showHandle = input<boolean | null, unknown>(null, {
        transform: (value) => (value == null ? null : booleanAttribute(value)),
    });
    readonly closeOnOutsideClick = input(true, { transform: booleanAttribute });
    readonly closeOnEscape = input(true, { transform: booleanAttribute });
    readonly lockBodyScroll = input(true, { transform: booleanAttribute });

    /**
     * Enable scrolling for the entire panel. By default, a separate scroll region
     * keeps the header and footer fixed without measuring heights in JavaScript.
     */
    readonly scrollable = input(false, { transform: booleanAttribute });
    readonly stickyHeader = input(false, { transform: booleanAttribute });
    readonly stickyFooter = input(false, { transform: booleanAttribute });
    readonly swipeToClose = input(true, { transform: booleanAttribute });
    readonly swipeCloseThreshold = input<number>(0.5);
    readonly panelMaxHeight = input<string | null>(null);
    readonly panelWidth = input<string | null>(null);
    readonly panelHeight = input<string | null>(null);

    /**
     * By default, opening focuses the drawer itself to avoid showing the mobile keyboard. Pass
     * an element, a lookup function, `true` for the first field, or `false` to disable
     * autofocus.
     */
    readonly initialFocus = input<UiDrawerFocusTarget | undefined>(undefined);
    readonly finalFocus = input<UiDrawerFocusTarget | undefined>(undefined);
    readonly keepMounted = input(false, { transform: booleanAttribute });
    /**
     * Shared Tailwind utilities handle sizing and colors. Component CSS controls direction,
     * nesting, and animations so base layout classes cannot override them.
     */
    protected readonly panelClass = computed(() =>
        cn(
            'ui-drawer-popup group/drawer-popup fixed z-50 flex min-h-0 min-w-0',
            'bg-popover text-popover-foreground text-sm outline-none',
            'pointer-events-auto select-none will-change-transform',
            this.className(),
        ),
    );
    private readonly shouldRetain = computed(
        () =>
            this.keepMounted() ||
            this.portalSettings?.keepMounted() ||
            this.drawer.retainedOnClose(),
    );
    private readonly mounted = linkedSignal<{ open: boolean; retain: boolean }, boolean>({
        source: () => ({ open: this.drawer.isOpen(), retain: Boolean(this.shouldRetain()) }),
        computation: (state, previous) => state.open || state.retain || previous?.value || false,
    });

    /**
     * Synchronizes portal presence after Angular renders. Read all inputs before `untracked` to
     * keep incidental controller reads out of the effect. Destruction releases the entire
     * portal. Closing stops context observation but preserves styles through the exit
     * animation.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => this.disposePortal());
        afterRenderEffect(() => {
            const mounted = this.mounted();
            const options = this.readOptions();
            const container = this.portalSettings?.container() ?? null;
            untracked(() => {
                if (!mounted) {
                    this.disposePortal();
                    return;
                }
                if (!this.controller) {
                    this.mountPortal(options, container);
                } else {
                    this.synchronizePortalContext(options.open);
                    this.controller.update(options);
                }
            });
        });
        bindUiHostBack(
            () =>
                this.drawer.isOpen()
                    ? this.overlayRef?.overlayElement.querySelector<HTMLElement>('.ui-drawer-popup')
                    : null,
            (event) => {
                if (!this.closeOnEscape()) return false;
                this.drawer.requestOpenChange(false, 'escape-key', event);
                return true;
            },
        );
    }

    /**
     * Routes the built-in close button through the root's cancelable event. UiButton handles
     * native Enter and Space activation once.
     *
     * @param event Original pointer or keyboard activation.
     */
    protected closeFromButton(event: MouseEvent): void {
        this.drawer.requestOpenChange(false, 'close-press', event);
    }

    /**
     * Creates a typed settings snapshot for a single DOM update. An invalid swipe threshold
     * defaults to half the drawer size.
     *
     * @returns Settings independent of mutable Angular inputs.
     */
    private readOptions(): UiDrawerControllerOptions {
        const threshold = this.swipeCloseThreshold();
        return {
            open: this.drawer.isOpen(),
            hostState: this.drawer.isOpen() ? this.nativeHost?.state() : undefined,
            direction: this.drawer.resolvedSwipeDirection(),
            variant: this.drawer.variant(),
            modal: this.drawer.modal(),
            pointerDismissal: this.closeOnOutsideClick() && !this.drawer.disablePointerDismissal(),
            escapeDismissal: this.closeOnEscape(),
            lockScroll: this.lockBodyScroll(),
            swipe: this.swipeToClose(),
            closeThreshold: Number.isFinite(threshold) ? Math.min(1, Math.max(0, threshold)) : 0.5,
            snapPoints: this.drawer.snapPoints(),
            snapPoint: this.drawer.resolvedSnapPoint(),
            sequential: this.drawer.snapToSequentialPoints(),
            initialFocus: this.initialFocus(),
            finalFocus: this.finalFocus(),
            trigger: this.drawer.getTriggerElement(),
            restoreFocus: this.drawer.restoreFocus(),
            keepMounted: Boolean(this.shouldRetain()),
        };
    }

    /**
     * Attaches the Angular template to CDK Overlay and creates a single controller. Validate
     * node references up front to avoid DOM queries during movement. Apply the local context
     * before the controller first measures the drawer.
     *
     * @param options Initial display settings.
     * @param container Optional portal container. Defaults to the CDK container.
     */
    private mountPortal(options: UiDrawerControllerOptions, container: HTMLElement | null): void {
        const overlayRef = this.overlay.create({
            positionStrategy: this.overlay.position().global(),
            scrollStrategy: this.overlay.scrollStrategies.noop(),
        });
        this.overlayRef = overlayRef;
        if (container) {
            container.appendChild(overlayRef.hostElement);
        }
        overlayRef.attach(this.portal());
        const backdrop = this.mountBackdrop(overlayRef);
        this.synchronizePortalContext(options.open);
        this.controller = new UiDrawerController(
            {
                host: overlayRef.hostElement,
                popup: requireDrawerElement(overlayRef.overlayElement, '.ui-drawer-popup'),
                viewport: requireDrawerElement(overlayRef.overlayElement, '.ui-drawer-viewport'),
                backdrop,
                content: requireDrawerElement(overlayRef.overlayElement, '.ui-drawer-body'),
            },
            options,
            {
                close: (reason, event) => this.drawer.requestOpenChange(false, reason, event),
                prepareSnap: (value, event) => this.drawer.prepareSnapChange(value, event),
                complete: (open) => this.drawer.openChangeComplete.emit(open),
                shouldKeepMounted: () => Boolean(this.shouldRetain()),
                ancestorClosed: () => this.drawer.open.set(false),
                unmount: () => {
                    this.drawer.retainedOnClose.set(false);
                    this.mounted.set(false);
                },
            },
            this.drawer.parent?.getController() ?? null,
        );
        this.drawer.setController(this.controller);
    }

    /**
     * Creates the root drawer's single backdrop and preserves its Angular template bindings.
     *
     * Nested drawers share the parent's backdrop, as in Base UI's Drawer.Backdrop. On iOS, a
     * `display: contents` wrapper moves the backdrop to `body` so fixed CDK ancestors cannot
     * clip the dimming under Safari 26 controls. The drawer stays in the top CDK layer
     * alongside menus and dialogs. The separate backdrop wrapper keeps its local context in
     * sync.
     *
     * @param overlayRef Attached drawer portal that establishes the default stacking order.
     * @returns Backdrop node, or `null` for a nested drawer.
     */
    private mountBackdrop(overlayRef: OverlayRef): HTMLElement | null {
        if (this.drawer.parent) {
            return null;
        }
        const documentRef = this.hostElement.ownerDocument;
        const useDocumentBackdrop =
            documentRef.defaultView?.CSS?.supports('-webkit-touch-callout', 'none') === true;
        const host = documentRef.createElement('div');
        host.style.display = 'contents';
        host.setAttribute('data-slot', 'drawer-backdrop-portal');
        if (useDocumentBackdrop) {
            this.releaseDocumentBackdrop = acquireDrawerDocumentBackdrop(documentRef);
            this.documentBackdropHost = host;
            documentRef.body.appendChild(host);
        } else {
            overlayRef.overlayElement.prepend(host);
        }
        this.backdropOutlet = new DomPortalOutlet(host);
        this.backdropOutlet.attachTemplatePortal(this.backdropPortal());
        const backdrop = requireDrawerElement(host, '.ui-drawer-overlay');
        backdrop.toggleAttribute('data-document-backdrop', useDocumentBackdrop);
        return backdrop;
    }

    /**
     * Connects the open portal to the source content's local styles.
     *
     * The standard backdrop inherits the drawer wrapper's context. Safari's separate backdrop
     * under `body` gets its own binding. A closed `keepMounted` portal releases its observers.
     * Reopening updates both wrappers in place.
     *
     * @param open Whether to observe the open drawer's context.
     */
    private synchronizePortalContext(open: boolean): void {
        const portalHost = this.overlayRef?.hostElement;
        if (!open || !portalHost) {
            this.portalContext.disconnect();
            this.documentBackdropContext.disconnect();
            return;
        }
        this.portalContext.connect(this.hostElement, portalHost);
        if (this.documentBackdropHost) {
            this.documentBackdropContext.connect(this.hostElement, this.documentBackdropHost);
        }
    }

    /**
     * Release the controller before removing DOM nodes to undo modal locks. Stop tracking the
     * local theme before destroying both portal wrappers. Safe to repeat on close, route
     * teardown, or application shutdown.
     */
    private disposePortal(): void {
        this.portalContext.disconnect();
        this.documentBackdropContext.disconnect();
        this.controller?.destroy();
        this.controller = null;
        this.drawer.setController(null);
        this.backdropOutlet?.dispose();
        this.backdropOutlet = null;
        this.documentBackdropHost = null;
        this.releaseDocumentBackdrop?.();
        this.releaseDocumentBackdrop = null;
        this.overlayRef?.dispose();
        this.overlayRef = null;
    }
}

/**
 * Checks the template contract when creating the portal. Reports the missing selector before
 * registering global listeners.
 *
 * @param container Node of the attached Angular portal.
 * @param selector Selector for a required drawer element.
 * @returns Matching HTML element.
 */
function requireDrawerElement(container: HTMLElement, selector: string): HTMLElement {
    const element = container.querySelector(selector);
    const view = container.ownerDocument.defaultView;
    if (!view || !(element instanceof view.HTMLElement)) {
        throw new Error(`Required drawer element not found: ${selector}`);
    }
    return element;
}

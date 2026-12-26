import { UiChanges, type UiSaveChanges } from '../../core/behavior/changes';
import { UI_ADAPTIVE_CONTROLS } from '../../core/overlay/adaptive';
import { DOCUMENT } from '@angular/common';
import {
    Injectable,
    Injector,
    type StaticProvider,
    type DestroyableInjector,
    TemplateRef,
    ViewContainerRef,
    inject,
    DestroyRef,
} from '@angular/core';
import {Overlay, OverlayConfig, OverlayRef} from '@angular/cdk/overlay';
import {
    ComponentPortal,
    type ComponentType,
    TemplatePortal,
} from '@angular/cdk/portal';
import {take} from 'rxjs';

import { UiIdGenerator } from '../../utils';

import { createBodyScrollLockStrategy, UiPortalContext } from '../../core/overlay';

import {UiDialogOverlayContainerComponent} from './dialog-overlay-container.component';
import {UiDialogRef, type UiDialogHandle} from './dialog-ref';
import {
    UI_DIALOG_CONFIG,
    UI_DIALOG_DATA,
    type UiDialogResolvedConfig,
} from './dialog-tokens';
import type {
    UiDialogPlacement,
    UiDialogPresentation,
    UiDialogScrollMode,
    UiDialogSize,
} from './dialog.types';

/**
 * Context supplied to a dialog template.
 */
export interface UiDialogTemplateContext<TResult = unknown, TData = unknown> {
    /**
     * Dialog reference exposed as the template's implicit value.
     */
    readonly $implicit: UiDialogRef<TResult, TData>;

    /**
     * Dialog reference exposed as a named context property.
     */
    readonly dialogRef: UiDialogRef<TResult, TData>;

    /**
     * Data supplied to the dialog.
     */
    readonly data: TData | undefined;
}

/**
 * Service dialog options. `TData` describes the caller's input only. The close result type,
 * `TResult`, belongs to `UiDialogRef`.
 */
export interface UiDialogServiceConfig<TData = unknown> {
    /**
     * Read a live dirty signal when the service receives a close request.
     */
    readonly unsavedChanges?: () => boolean;
    /**
     * Read the current edit counter to reject stale approvals after a model change.
     */
    readonly editRevision?: () => unknown;
    /**
     * Optional persistence callback offered alongside discard and cancel.
     */
    readonly saveChanges?: UiSaveChanges;
    /**
     * Stable dialog ID.
     */
    readonly id?: string;

    /**
     * Data passed to the component or template. Optional only in the input configuration. The
     * resolved property has type `TData | undefined`.
     */
    readonly data?: TData;

    /**
     * Dialog placement. Defaults to `center`.
     */
    readonly placement?: UiDialogPlacement;
    /**
     * Responsive geometry for the existing modal. Auto follows the profile breakpoint.
     */
    readonly presentation?: UiDialogPresentation;

    /**
     * Scroll mode. Defaults to `viewport`.
     */
    readonly scrollMode?: UiDialogScrollMode;

    /**
     * Size preset. Defaults to `md`.
     */
    readonly size?: UiDialogSize;

    /**
     * Shows the built-in close button.
     */
    readonly showCloseButton?: boolean;

    /**
     * Dismisses the dialog on an outside click.
     */
    readonly closeOnOutsideClick?: boolean;

    /**
     * Dismisses the dialog on Escape.
     */
    readonly closeOnEscape?: boolean;

    /**
     * Locks page scrolling through the CDK.
     */
    readonly lockBodyScroll?: boolean;

    /**
     * Restores focus after dismissal.
     */
    readonly restoreFocus?: boolean;

    /**
     * Moves focus inside the dialog on open.
     */
    readonly autoFocus?: boolean;

    /**
     * Pins the header inside `ui-dialog-scrollable`.
     */
    readonly stickyHeader?: boolean;

    /**
     * Pins the footer inside `ui-dialog-scrollable`.
     */
    readonly stickyFooter?: boolean;

    /**
     * Explicit width of the panel.
     */
    readonly width?: string | null;

    /**
     * Explicit maximum panel width.
     */
    readonly maxWidth?: string | null;

    /**
     * Maximum panel height in `scrollMode="content"`.
     */
    readonly maxHeight?: string | null;

    /**
     * Safe insets around the dialog.
     */
    readonly viewportPadding?: string | null;

    /**
     * Constrains the dialog to the visual viewport when a keyboard opens or the user zooms.
     * Defaults to the layout viewport.
     */
    readonly fitVisualViewport?: boolean;

    /**
     * Additional top offset for `placement="top"`.
     */
    readonly topOffset?: string | null;

    /**
     * Supplies an `aria-label` when the dialog has no title.
     */
    readonly ariaLabel?: string | null;

    /**
     * Caller-provided `aria-labelledby` reference.
     */
    readonly ariaLabelledBy?: string | null;

    /**
     * Caller-provided `aria-describedby` reference.
     */
    readonly ariaDescribedBy?: string | null;

    /**
     * Additional panel classes.
     */
    readonly panelClass?: string | null;

    /**
     * Additional classes for the close button.
     */
    readonly closeButtonClass?: string | null;

    /**
     * Additional overlay classes.
     */
    readonly overlayClass?: string | null;

    /**
     * Explicit parent injector for the component or template. Takes precedence over the
     * `ViewContainerRef` scope and remains owned by the caller.
     */
    readonly injector?: Injector;

    /**
     * Portal `ViewContainerRef`. Required for `TemplateRef` and supplies a component dialog's local
     * injector unless one is provided explicitly. Closing preserves the owner's scope. Destroying
     * the owning container closes the dialog without waiting for animation.
     */
    readonly viewContainerRef?: ViewContainerRef;

    /**
     * Additional dependency providers for the hosted component.
     */
    readonly providers?: readonly StaticProvider[];
}

/**
 * Opens dialogs programmatically through CDK Overlay. Prefer a declarative dialog for ordinary
 * templates. Use this service for edit forms, confirmations, global dialogs, or lazy components
 * opened from TypeScript.
 *
 * The dialog creates its own provider scope. Its parent is the explicit injector, the
 * `ViewContainerRef` injector, or the service injector, in that order. Cleanup releases only the
 * dialog's scope. Destroying the owning view container finalizes the dialog reference and releases
 * the overlay even during an exit animation.
 */
@Injectable({providedIn: 'root'})
export class UiDialogService {
    /**
     * Generates fallback IDs within the current application or SSR request.
     */
    private readonly ids = inject(UiIdGenerator);

    /**
     * CDK service for creating overlays.
     */
    private readonly overlay = inject(Overlay);
    private readonly documentRef = inject(DOCUMENT);

    /**
     * Root injector.
     */
    private readonly injector = inject(Injector);

    /**
     * Active dialogs opened by this service.
     */
    private readonly openDialogs = new Set<UiDialogHandle>();

    /**
     * Releases open dialogs when the service is destroyed. Close the top layer first so its trigger
     * can regain focus while the underlying dialog still exists.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => {
            // Animation completion is unreliable during injector teardown. Immediate disposal also
            // completes all `afterClosed` streams.
            const errors: unknown[] = [];
            for (const dialog of [...this.openDialogs].reverse()) {
                try {
                    dialog.dispose();
                } catch (error) {
                    errors.push(error);
                }
            }
            if (errors.length > 0) {
                throw new AggregateError(errors, 'Failed to dispose of one or more dialogs.');
            }
        });
    }

    /**
     * Opens a component or template as a dialog.
     *
     * @param content Component class or `TemplateRef` to render.
     * @param config Options for this dialog.
     * @returns A reference for controlling the open dialog.
     */
    public open<TComponent, TResult = unknown, TData = unknown>(
        content: ComponentType<TComponent> | TemplateRef<UiDialogTemplateContext<TResult, TData>>,
        config: UiDialogServiceConfig<TData> = {},
    ): UiDialogRef<TResult, TData> {
        const templateViewContainerRef = config.viewContainerRef;
        const portalViewContainerRef = config.viewContainerRef ?? null;

        if (content instanceof TemplateRef && !templateViewContainerRef) {
            throw new Error(
                'UiDialogService.open(TemplateRef) requires config.viewContainerRef. ' +
                'Pass the ViewContainerRef of the component that owns the template.',
            );
        }

        const id = config.id ?? this.ids.getId('ui-dialog-service-');
        const contextSource = this.getPortalContextSource(config);
        const overlayRef = this.createOverlay(config);
        const portalContext = new UiPortalContext();
        portalContext.connect(contextSource, overlayRef.overlayElement);
        let containerInjector: DestroyableInjector | null = null;
        let ownsDialogFocus: ((node: Node | null) => boolean) | null = null;
        const dialogRef = new UiDialogRef<TResult, TData>(
            overlayRef,
            id,
            config.data,
            config.restoreFocus ?? true,
            () => {
                portalContext.disconnect();
                ownsDialogFocus = null;
                const injector = containerInjector;
                containerInjector = null;
                injector?.destroy();
            },
            (node) => ownsDialogFocus?.(node) ?? overlayRef.overlayElement?.contains(node) ?? false,
            (close) => containerInjector?.get(UiChanges).defer(close) ?? false,
        );
        dialogRef.closeRequested$.pipe(take(1)).subscribe(() => portalContext.disconnect());
        // Register before creating content. Its constructor can close the dialog immediately, and a
        // closed dialog must never remain in the active list.
        this.openDialogs.add(dialogRef);
        dialogRef.afterClosed().pipe(take(1)).subscribe(() => {
            this.openDialogs.delete(dialogRef);
        });

        try {
            const resolvedConfig = this.resolveConfig(id, dialogRef, config);
            containerInjector = this.createContainerInjector(resolvedConfig, config);
            if (config.unsavedChanges) {
                containerInjector.get(UiChanges).register({
                    dirty: config.unsavedChanges, save: () => config.saveChanges,
                    revision: () => config.editRevision?.(), checkOnUnload: true,
                }, containerInjector.get(DestroyRef));
            }
            const containerPortal = new ComponentPortal(
                UiDialogOverlayContainerComponent<TResult, TData>,
                portalViewContainerRef,
                containerInjector,
            );
            const containerRef = overlayRef.attach(containerPortal);
            ownsDialogFocus = (node) => containerRef.instance.ownsFocus(node);
            // The caller may destroy its `ViewContainerRef` before calling `close()`. Angular
            // removes the view, but the CDK leaves the dialog reference open. Release the overlay
            // and local injector and complete `afterClosed`. Repeated disposal on normal close is
            // safe.
            containerRef.onDestroy(() => dialogRef.dispose());
            // The container injector already provides `UiDialogContext` and inherits dialog data
            // and providers. Another `Injector.create` would duplicate dependencies and leave their
            // `ngOnDestroy` hooks without an owner.
            const contentInjector = containerRef.injector;

            if (content instanceof TemplateRef) {
                const viewContainerRef = templateViewContainerRef;

                if (!viewContainerRef) {
                    throw new Error(
                        'UiDialogService.open(TemplateRef) requires config.viewContainerRef. ' +
                        'Pass the ViewContainerRef of the component that owns the template.',
                    );
                }

                const templatePortal = new TemplatePortal(
                    content,
                    viewContainerRef,
                    {
                        $implicit: dialogRef,
                        dialogRef,
                        data: config.data,
                    },
                    contentInjector,
                );

                containerRef.instance.attachTemplatePortal(templatePortal);
            } else {
                const componentPortal = new ComponentPortal(
                    content,
                    portalViewContainerRef,
                    contentInjector,
                );

                containerRef.instance.attachComponentPortal(componentPortal);
            }
        } catch (error) {
            try {
                dialogRef.dispose();
            } catch (cleanupError) {
                throw new AggregateError([error, cleanupError], 'Dialog creation and cleanup both failed.');
            }
            throw error;
        }

        return dialogRef;
    }

    /**
     * Requests dismissal from top to bottom so focus returns through the trigger chain to the
     * original button as animations finish.
     */
    public closeAll(): void {
        for (const dialogRef of [...this.openDialogs].reverse()) {
            dialogRef.close();
        }
    }

    /**
     * Returns references to active programmatic dialogs.
     */
    public getOpenDialogs(): readonly UiDialogHandle[] {
        return Array.from(this.openDialogs);
    }

    /**
     * Use the `ViewContainerRef` for local UI context. An `ng-container` has a comment node, so
     * read inherited values from its parent. Without an explicit container, fall back to the focus
     * initiator and then the document.
     */
    private getPortalContextSource<TData>(config: UiDialogServiceConfig<TData>): HTMLElement {
        const node = config.viewContainerRef?.element.nativeElement as Node | undefined;
        const source = node?.nodeType === 1 ? node as HTMLElement : node?.parentElement;
        return source ?? (this.documentRef.activeElement as HTMLElement | null) ?? this.documentRef.documentElement;
    }

    /**
     * Creates the CDK overlay.
     *
     * @param config Caller-supplied settings.
     * @returns Handle to the new overlay.
     */
    private createOverlay<TData>(config: UiDialogServiceConfig<TData>): OverlayRef {
        const overlayConfig = new OverlayConfig({
            hasBackdrop: false,
            width: '100vw',
            height: '100dvh',
            panelClass: 'ui-dialog-cdk-pane',
            disposeOnNavigation: true,
            scrollStrategy: config.lockBodyScroll === false
                ? this.overlay.scrollStrategies.noop()
                : createBodyScrollLockStrategy(this.documentRef),
            positionStrategy: this.overlay
                .position()
                .global()
                .top('0')
                .left('0'),
        });

        return this.overlay.create(overlayConfig);
    }

    /**
     * Resolves all dialog settings.
     *
     * @param id Dialog identifier.
     * @param dialogRef Handle for controlling the dialog.
     * @param config Caller-supplied settings.
     * @returns Complete configuration with defaults applied.
     */
    private resolveConfig<TResult, TData>(
        id: string,
        dialogRef: UiDialogRef<TResult, TData>,
        config: UiDialogServiceConfig<TData>,
    ): UiDialogResolvedConfig<TResult, TData> {
        const owner = config.injector ?? config.viewContainerRef?.injector ?? this.injector;
        const profile = owner.get(UI_ADAPTIVE_CONTROLS, null);
        return {
            id,
            data: config.data,
            placement: config.placement ?? 'center',
            presentation: config.presentation ?? profile?.options.dialogs ?? (profile ? 'auto' : 'centered'),
            scrollMode: config.scrollMode ?? 'viewport',
            size: config.size ?? 'md',
            showCloseButton: config.showCloseButton ?? true,
            closeOnOutsideClick: config.closeOnOutsideClick ?? true,
            closeOnEscape: config.closeOnEscape ?? true,
            restoreFocus: config.restoreFocus ?? true,
            autoFocus: config.autoFocus ?? true,
            stickyHeader: config.stickyHeader ?? false,
            stickyFooter: config.stickyFooter ?? false,
            width: config.width ?? null,
            maxWidth: config.maxWidth ?? null,
            maxHeight: config.maxHeight ?? null,
            viewportPadding: config.viewportPadding ?? 'clamp(1rem, 3vw, 2rem)',
            fitVisualViewport: config.fitVisualViewport ?? !!profile,
            topOffset: config.topOffset ?? '0px',
            ariaLabel: config.ariaLabel ?? null,
            ariaLabelledBy: config.ariaLabelledBy ?? null,
            ariaDescribedBy: config.ariaDescribedBy ?? null,
            panelClass: config.panelClass ?? null,
            closeButtonClass: config.closeButtonClass ?? null,
            overlayClass: config.overlayClass ?? null,
            dialogRef,
        };
    }

    /**
     * Creates the container's dependency scope under the caller's injector. An explicit injector
     * takes precedence over `ViewContainerRef`. Destroying the child injector leaves its parent
     * intact.
     *
     * @param resolvedConfig Fully resolved settings.
     * @param config Original caller settings.
     * @returns Injector for the container component.
     */
    private createContainerInjector<TResult, TData>(
        resolvedConfig: UiDialogResolvedConfig<TResult, TData>,
        config: UiDialogServiceConfig<TData>,
    ): DestroyableInjector {
        return Injector.create({
            parent: config.injector ?? config.viewContainerRef?.injector ?? this.injector,
            providers: [
                UiChanges,
                {
                    provide: UI_DIALOG_CONFIG,
                    useValue: resolvedConfig,
                },
                {
                    provide: UI_DIALOG_DATA,
                    useValue: resolvedConfig.data,
                },
                {
                    provide: UiDialogRef,
                    useValue: resolvedConfig.dialogRef,
                },
                ...(config.providers ?? []),
            ],
        });
    }

}

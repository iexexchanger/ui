import {InjectionToken} from '@angular/core';

import type {UiDialogRef} from './dialog-ref';
import type {
    UiDialogPlacement,
    UiDialogPresentation,
    UiDialogScrollMode,
    UiDialogSize,
} from './dialog.types';

/**
 * Fully resolved service dialog configuration. The container gets concrete values so its template
 * needs no extra null checks. With `exactOptionalPropertyTypes: true`, callers may omit optional
 * settings, but the resolved object keeps a fixed shape. Its `data` property is always present and
 * defaults to `undefined`.
 */
export interface UiDialogResolvedConfig<TResult = unknown, TData = unknown> {
    /**
     * Stable dialog ID.
     */
    readonly id: string;

    /**
     * Data for the hosted component or template. This required property holds `undefined` when
     * callers omit data.
     */
    readonly data: TData | undefined;

    /**
     * Dialog placement within the viewport.
     */
    readonly placement: UiDialogPlacement;
    /**
     * Responsive geometry for the existing modal. Auto follows the profile breakpoint.
     */
    readonly presentation?: UiDialogPresentation;

    /**
     * Dialog scroll mode.
     */
    readonly scrollMode: UiDialogScrollMode;

    /**
     * Dialog size preset.
     */
    readonly size: UiDialogSize;

    /**
     * Whether to show the built-in close button.
     */
    readonly showCloseButton: boolean;

    /**
     * Whether clicking outside the panel dismisses it.
     */
    readonly closeOnOutsideClick: boolean;

    /**
     * Whether Escape dismisses the dialog.
     */
    readonly closeOnEscape: boolean;

    /**
     * Whether to restore focus after closing.
     */
    readonly restoreFocus: boolean;

    /**
     * Whether to move focus inside the dialog when it opens.
     */
    readonly autoFocus: boolean;

    /**
     * Keeps the header visible inside `ui-dialog-scrollable`.
     */
    readonly stickyHeader: boolean;

    /**
     * Keeps the footer visible inside `ui-dialog-scrollable`.
     */
    readonly stickyFooter: boolean;

    /**
     * Explicit width of the panel.
     */
    readonly width: string | null;

    /**
     * Explicit maximum panel width.
     */
    readonly maxWidth: string | null;

    /**
     * Maximum panel height when the content scrolls internally.
     */
    readonly maxHeight: string | null;

    /**
     * Safe padding around the dialog.
     */
    readonly viewportPadding: string;

    /**
     * Account for the visual viewport when the keyboard appears or the user zooms.
     */
    readonly fitVisualViewport: boolean;

    /**
     * Additional top offset for `placement="top"`.
     */
    readonly topOffset: string;

    /**
     * Accessible name via `aria-label` when no title is present.
     */
    readonly ariaLabel: string | null;

    /**
     * Caller-provided `aria-labelledby` reference.
     */
    readonly ariaLabelledBy: string | null;

    /**
     * Caller-provided `aria-describedby` reference.
     */
    readonly ariaDescribedBy: string | null;

    /**
     * Additional panel classes.
     */
    readonly panelClass: string | null;

    /**
     * Additional classes for the close button.
     */
    readonly closeButtonClass: string | null;

    /**
     * Additional overlay classes.
     */
    readonly overlayClass: string | null;

    /**
     * Handle to the active dialog.
     */
    readonly dialogRef: UiDialogRef<TResult, TData>;
}

/**
 * Injection token for data passed to a service dialog. Read it inside the hosted component.
 *
 * ```ts
 * readonly data = inject(UI_DIALOG_DATA) as MyData;
 * ```
 */
export const UI_DIALOG_DATA = new InjectionToken<unknown>('UI_DIALOG_DATA');

/**
 * Injection token for the resolved service dialog configuration.
 */
export const UI_DIALOG_CONFIG = new InjectionToken<UiDialogResolvedConfig>('UI_DIALOG_CONFIG');

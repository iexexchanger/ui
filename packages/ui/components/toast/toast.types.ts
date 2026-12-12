import type { TemplateRef } from '@angular/core';
import type { UiIcon } from '../../utils/icon';

/**
 * Unique toast ID.
 */
export type UiToastId = number;

/**
 * Type of notification.
 */
export type UiToastType =
    | 'default'
    | 'success'
    | 'info'
    | 'warning'
    | 'error'
    | 'loading';

/**
 * Placement of the toast stack.
 */
export type UiToastPosition =
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right';

/**
 * Reason for dismissing a toast.
 */
export type UiToastDismissReason =
    | 'dismiss'
    | 'auto'
    | 'programmatic'
    | 'action'
    | 'cancel';

/**
 * Toaster offsets from the screen edges.
 */
export type UiToastOffset =
    | number
    | string
    | {
        top?: number | string;
        right?: number | string;
        bottom?: number | string;
        left?: number | string;
    };

/**
 * Context passed to action and cancel buttons.
 */
export interface UiToastActionContext {
    /**
     * Current toast.
     */
    toast: Readonly<UiToastRecord>;

    /**
     * Dismisses this toast.
     */
    dismiss: (reason?: UiToastDismissReason) => void;

    /**
     * Applies a partial update to this toast.
     */
    update: (patch: UiToastUpdate) => void;
}

/**
 * Configuration for an action or cancel button.
 */
export interface UiToastAction {
    /**
     * Button label.
     */
    label: string;

    /**
     * Click handler. Call `event.preventDefault()` to keep the toast open after the click.
     */
    onClick?: (context: UiToastActionContext, event: MouseEvent) => void;
}

/**
 * Callback for a toast lifecycle event.
 */
export type UiToastLifecycleHandler = (toast: Readonly<UiToastRecord>) => void;

/**
 * Context exposed to a custom Angular template.
 */
export interface UiToastTemplateContext {
    /**
     * Alias for `toast`.
     */
    $implicit: UiToastRecord;

    /**
     * Complete model of the current toast.
     */
    toast: UiToastRecord;

    /**
     * Dismisses this toast.
     */
    dismiss: (reason?: UiToastDismissReason) => void;

    /**
     * Applies a partial update to this toast.
     */
    update: (patch: UiToastUpdate) => void;
}

/**
 * Public style hooks for card parts without relying on internal selectors. Define classes in the
 * application's global CSS because the portal renders outside the original component tree.
 */
export interface UiToastClassNames {
    toast?: string;
    content?: string;
    title?: string;
    description?: string;
    icon?: string;
    actionButton?: string;
    cancelButton?: string;
    closeButton?: string;
}

/**
 * Per-card channel, manual dismissal, and styling options. Omitting the channel targets the
 * original global `ui-toaster`. The `unstyled` option removes decoration while preserving layout,
 * timers, and accessibility.
 */
export interface UiToastPresentation {
    toasterId?: string;
    dismissible?: boolean;
    unstyled?: boolean;
    classNames?: UiToastClassNames | null;
}

/**
 * Public options for creating a toast.
 */
export interface UiToastOptions extends UiToastPresentation {
    /**
     * Explicit ID. Reusing an existing ID updates the toast in place.
     */
    id?: UiToastId;

    /**
     * Toast title.
     */
    title?: string | null;

    /**
     * Toast description.
     */
    description?: string | null;

    /**
     * Display duration in milliseconds. Use `Number.POSITIVE_INFINITY` for a persistent toast.
     */
    duration?: number;

    /**
     * Placement of this toast. Defaults to the global toaster position.
     */
    position?: UiToastPosition;

    /**
     * Whether to show a close button.
     */
    closeButton?: boolean;

    /**
     * Enables the more saturated color palette.
     */
    richColors?: boolean;

    /**
     * Custom icon. Set to `null` to hide it or `undefined` to use the default for the toast type.
     */
    icon?: UiIcon | null;

    /**
     * Primary action button.
     */
    action?: UiToastAction | null;

    /**
     * Secondary cancel button.
     */
    cancel?: UiToastAction | null;

    /**
     * Custom Angular template.
     */
    template?: TemplateRef<UiToastTemplateContext> | null;

    /**
     * Arbitrary application data.
     */
    data?: unknown;

    /**
     * Called on manual dismissal.
     */
    onDismiss?: UiToastLifecycleHandler | null;

    /**
     * Called when the dismissal timer expires.
     */
    onAutoClose?: UiToastLifecycleHandler | null;
}

/**
 * Fully resolved internal toast model. Fields avoid `undefined` to support strict type checking
 * and `exactOptionalPropertyTypes`.
 */
export interface UiToastRecord extends UiToastPresentation {
    /**
     * Unique identifier.
     */
    id: UiToastId;

    /**
     * Type of notification.
     */
    type: UiToastType;

    /**
     * Display title.
     */
    title: string | null;

    /**
     * Description text.
     */
    description: string | null;

    /**
     * Effective display duration.
     */
    duration: number;

    /**
     * Stack position.
     */
    position: UiToastPosition;

    /**
     * Whether to render a close button.
     */
    closeButton: boolean;

    /**
     * Whether the saturated color palette is active.
     */
    richColors: boolean;

    /**
     * Icon to display. An explicit `null` hides the icon.
     */
    icon: UiIcon | null;

    /**
     * Records whether the caller supplied `icon`. Distinguishes an explicit `null` that hides the
     * icon from an omitted property.
     */
    hasCustomIcon: boolean;

    /**
     * Primary action button.
     */
    action: UiToastAction | null;

    /**
     * Secondary action button.
     */
    cancel: UiToastAction | null;

    /**
     * Template supplied by the caller.
     */
    template: TemplateRef<UiToastTemplateContext> | null;

    /**
     * Additional data attached to the toast.
     */
    data: unknown | null;

    /**
     * Manual dismissal callback.
     */
    onDismiss: UiToastLifecycleHandler | null;

    /**
     * Automatic dismissal callback.
     */
    onAutoClose: UiToastLifecycleHandler | null;

    /**
     * Creation timestamp.
     */
    createdAt: number;

    /**
     * Last published time remaining before dismissal, in milliseconds.
     *
     * Persistent and loading toasts use `null`. The shared timer publishes progress only for
     * visible cards. Hidden cards refresh when shown or paused. Their dismissal deadlines continue
     * to advance between updates.
     */
    remainingMs: number | null;

    /**
     * Whether the countdown is paused.
     */
    isPaused: boolean;
}

/**
 * Partial update for an existing toast.
 */
export interface UiToastUpdate extends UiToastPresentation {
    /**
     * New toast type.
     */
    type?: UiToastType;

    /**
     * Updated title.
     */
    title?: string | null;

    /**
     * Updated description.
     */
    description?: string | null;

    /**
     * New display duration.
     */
    duration?: number;

    /**
     * New stack position.
     */
    position?: UiToastPosition;

    /**
     * Updated close button visibility.
     */
    closeButton?: boolean;

    /**
     * Updated rich color setting.
     */
    richColors?: boolean;

    /**
     * Replacement icon. Set to `null` to hide it.
     */
    icon?: UiIcon | null;

    /**
     * Replacement primary action.
     */
    action?: UiToastAction | null;

    /**
     * Replacement cancel action.
     */
    cancel?: UiToastAction | null;

    /**
     * Replacement template.
     */
    template?: TemplateRef<UiToastTemplateContext> | null;

    /**
     * Updated application data.
     */
    data?: unknown;

    /**
     * Replacement manual dismissal callback.
     */
    onDismiss?: UiToastLifecycleHandler | null;

    /**
     * Replacement automatic dismissal callback.
     */
    onAutoClose?: UiToastLifecycleHandler | null;
}

/**
 * Formats text for a promise-backed toast.
 */
export type UiToastPromiseRenderer<TValue> =
    | string
    | ((value: TValue) => string);

/**
 * Messages for each stage of `toast.promise()`.
 */
export interface UiToastPromiseMessages<TValue> {
    /**
     * Title while the operation is pending.
     */
    loading: string;

    /**
     * Title on success.
     */
    success: UiToastPromiseRenderer<TValue>;

    /**
     * Title on failure.
     */
    error: UiToastPromiseRenderer<unknown>;

    /**
     * Description while the operation is pending.
     */
    loadingDescription?: string | null;

    /**
     * Description on success.
     */
    successDescription?: UiToastPromiseRenderer<TValue> | null;

    /**
     * Description on failure.
     */
    errorDescription?: UiToastPromiseRenderer<unknown> | null;
}

/**
 * Complete global toaster configuration.
 */
export interface UiToasterConfig {
    /**
     * Default position for new toasts.
     */
    position: UiToastPosition;

    /**
     * Default display duration.
     */
    duration: number;

    /**
     * Maximum number of toasts visible at once in a stack.
     */
    visibleToasts: number;

    /**
     * Gap between cards in an expanded stack.
     */
    gap: number;

    /**
     * Keeps the stack expanded when enabled.
     */
    expand: boolean;

    /**
     * Shows a close button by default on all toasts.
     */
    closeButton: boolean;

    /**
     * Enables rich colors globally.
     */
    richColors: boolean;

    /**
     * Inset from the viewport edges.
     */
    offset: UiToastOffset;

    /**
     * Amount of each rear card visible in a collapsed stack.
     */
    collapsedOffset: number;

    /**
     * Base `z-index` for the toaster.
     */
    zIndex: number;

    /**
     * Shows progress for visible toasts with finite durations at each position. The shared timer
     * skips hidden cards without changing their dismissal deadlines.
     */
    progressBar: boolean;
}

/**
 * Color palette for a toast card.
 */
export interface UiToastPalette {
    /**
     * Card background.
     */
    background: string;

    /**
     * Border color.
     */
    border: string;

    /**
     * Primary text color.
     */
    text: string;

    /**
     * Description text color.
     */
    description: string;

    /**
     * Icon color.
     */
    icon: string;

    /**
     * Action button background.
     */
    actionBackground: string;

    /**
     * Action button text color.
     */
    actionText: string;

    /**
     * Cancel button background.
     */
    cancelBackground: string;

    /**
     * Cancel button text color.
     */
    cancelText: string;

    /**
     * Close button background.
     */
    closeBackground: string;

    /**
     * Close button border.
     */
    closeBorder: string;

    /**
     * Close icon color.
     */
    closeText: string;

    /**
     * Progress bar color.
     */
    progress: string;
}

/**
 * Stack position resolved into two axes.
 */
export interface UiToastAxisPosition {
    /**
     * Horizontal alignment.
     */
    x: 'left' | 'center' | 'right';

    /**
     * Vertical alignment.
     */
    y: 'top' | 'bottom';
}

/**
 * All supported stack positions.
 */
export const UI_TOAST_POSITIONS = [
    'top-left',
    'top-center',
    'top-right',
    'bottom-left',
    'bottom-center',
    'bottom-right',
] as const satisfies readonly UiToastPosition[];

/**
 * Default toaster configuration.
 */
export const UI_TOASTER_DEFAULT_CONFIG: Readonly<UiToasterConfig> = Object.freeze({
    position: 'bottom-right',
    duration: 5000,
    visibleToasts: 3,
    gap: 12,
    expand: false,
    closeButton: true,
    richColors: false,
    offset: 16,
    collapsedOffset: 12,
    zIndex: 9999,
    progressBar: false,
});

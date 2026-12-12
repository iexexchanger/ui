import { cn } from '../../utils';
import { UI_DIALOG_SIZE_MAX_WIDTH } from './dialog.types';
import type { UiDialogSize } from './dialog.types';

/**
 * Shared dimensions for declarative and programmatic dialogs. The same sizing rules apply
 * regardless of how the portal was created.
 */
interface DialogDimensions {
    readonly width: string | null;
    readonly maxWidth: string | null;
    readonly maxHeight: string | null;
    readonly size: UiDialogSize;
}

/**
 * CSS variable values after resolving size presets and explicit constraints.
 */
export interface DialogLayout {
    readonly width: string;
    readonly maxWidth: string;
    readonly maxHeight: string;
}

/**
 * Resolves panel limits for both APIs. An explicit `maxWidth` overrides the preset, and CSS
 * constrains the result to the available space.
 *
 * @param dimensions Dialog dimensions before defaults.
 * @returns CSS dimensions ready to bind to the panel.
 */
export function resolveDialogLayout(dimensions: DialogDimensions): DialogLayout {
    return {
        width: dimensions.width ?? '100%',
        maxWidth: dimensions.maxWidth ?? UI_DIALOG_SIZE_MAX_WIDTH[dimensions.size],
        maxHeight: dimensions.maxHeight ?? '100dvh',
    };
}

/**
 * Merges shared panel styles with the caller's classes taking precedence.
 *
 * @param extra Additional classes for this dialog's content.
 */
export function dialogPanelClass(extra: string | null): string {
    return cn(
        'ui-dialog-panel relative flex flex-col gap-4 rounded-lg border border-border bg-background p-6 shadow-2xl',
        extra,
    );
}

/**
 * Keeps close button sizing, contrast, and focus rings consistent.
 *
 * @param extra Optional button classes for a programmatic dialog.
 */
export function dialogCloseButtonClass(extra?: string | null): string {
    return cn(
        'absolute top-4 right-4 z-10 grid size-8 place-items-center rounded-sm bg-background/80 text-muted-foreground opacity-70 leading-none backdrop-blur-sm transition-all duration-200',
        'hover:bg-accent hover:text-accent-foreground hover:opacity-100',
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'disabled:pointer-events-none',
        extra,
    );
}

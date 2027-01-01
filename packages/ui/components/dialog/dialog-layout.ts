import { inject } from '@angular/core';
import { UI_ADAPTIVE_CONTROLS } from '../../core/overlay/adaptive';
import { UiViewportService } from '../../core/viewport';
import type { UiDialogPresentation } from './dialog.types';
import { cn } from '../../utils/cn';
import { nativeButtonClasses } from '../button/button.variants';
import { UI_DIALOG_SIZE_MAX_WIDTH } from './dialog.types';
import type { UiDialogSize } from './dialog.types';

/**
 * Matches the fade in dialog-layout.scss without depending on a transitionend event.
 * Read the portal's own motion preference on each dismissal, including after a theme change.
 *
 * @param element Panel or host in the document that owns the overlay.
 * @returns Milliseconds before disposal, or zero when the user requests reduced motion.
 */
export function dialogExitDelay(element: HTMLElement | undefined): number {
    const view = element?.ownerDocument.defaultView;
    return view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 100;
}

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
 * Gives both portals a single, thin outline outside the panel. The footer shares the panel
 * inset so it can reach the edges without clipping focus rings or adding another border.
 *
 * @param extra Additional classes for this dialog's content.
 */
export function dialogPanelClass(extra: string | null): string {
    return cn(
        'ui-dialog-panel relative flex min-w-0 flex-col gap-4 rounded-xl bg-popover',
        'p-[var(--ui-dialog-inset,1rem)] text-sm text-popover-foreground ring-1 ring-foreground/10 outline-none',
        extra,
    );
}

/**
 * Uses the compact ghost button at the inline end of the panel, including in RTL portals.
 *
 * @param extra Optional button classes for a programmatic dialog.
 */
export function dialogCloseButtonClass(extra?: string | null): string {
    return cn(
        nativeButtonClasses({ variant: 'ghost', size: 'icon-sm' }),
        'absolute top-2 end-2 z-10',
        extra,
    );
}

/**
 * Resolves geometry independently of portal lifetime, keeping both dialog APIs in sync.
 * A top placement stays explicit. Large editors use the full screen on compact layouts.
 */
export function createDialogLayoutPolicy(): (
    presentation: UiDialogPresentation, size: UiDialogSize, top: boolean,
) => Exclude<UiDialogPresentation, 'auto'> {
    const breakpoint = inject(UI_ADAPTIVE_CONTROLS, { optional: true })?.options.breakpoint ?? 768;
    const viewport = inject(UiViewportService);
    return (presentation, size, top) => {
        if (presentation !== 'auto') return presentation;
        const width = viewport.width();
        if (top || width <= 0 || width >= breakpoint) return 'centered';
        return size === 'sm' || size === 'md' ? 'bottom' : 'fullscreen';
    };
}

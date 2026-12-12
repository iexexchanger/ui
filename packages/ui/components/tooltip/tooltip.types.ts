import type { UiAnchoredSide } from '../../core/overlay/anchored-overlay';

/**
 * Physical or logical tooltip side. Resolve inline-start and inline-end from the active button's
 * text direction, including inside a portal.
 */
export type UiTooltipSide = UiAnchoredSide;

/**
 * Alignment along the chosen side relative to the trigger's start, center, or end.
 */
export type UiTooltipAlign = 'start' | 'center' | 'end';

/**
 * The default hover mode supports mouse and keyboard interaction like Base UI. The click and both
 * modes preserve existing iEX UI integrations.
 */
export type UiTooltipTriggerMode = 'hover' | 'click' | 'both';

/**
 * Per-trigger delays. Omitted values inherit from the root or provider. An explicit zero allows
 * immediate action.
 */
export interface UiTooltipTriggerOptions {
    readonly delay?: number | null;
    readonly closeDelay?: number | null;
}

import type { Signal } from '@angular/core';

/**
 * Applies the initial position once messages first appear. `last-anchor` shows a long final
 * exchange from the start and a short one from the end.
 */
export type UiMessageScrollerDefaultScrollPosition = 'start' | 'end' | 'last-anchor';

/**
 * Directions for jumping to the edges of actual content.
 */
export type UiMessageScrollerDirection = 'start' | 'end';

/**
 * Alignment of the selected message within the viewport.
 */
export type UiMessageScrollerAlign = 'start' | 'center' | 'end' | 'nearest';

/**
 * Jump options. A local `scrollMargin` overrides the provider setting.
 */
export interface UiMessageScrollerScrollOptions {
    readonly align?: UiMessageScrollerAlign;
    readonly behavior?: ScrollBehavior;
    readonly scrollMargin?: number;
}

/**
 * Availability of jumps to either edge, excluding trailing spacer space.
 */
export interface UiMessageScrollerScrollable {
    readonly start: boolean;
    readonly end: boolean;
}

/**
 * Visible messages in document order and the exchange at the reading line. Rows without a
 * `messageId` are omitted from `visibleMessageIds`.
 */
export interface UiMessageScrollerVisibility {
    readonly visibleMessageIds: readonly string[];
    readonly currentAnchorId: string | null;
}

/**
 * Public commands for one conversation. True indicates a completed or queued jump. A nonempty ID
 * can be queued before the initial load.
 */
export interface UiMessageScrollerApi {
    readonly scrollable: Signal<UiMessageScrollerScrollable>;
    scrollToStart(options?: Pick<UiMessageScrollerScrollOptions, 'behavior'>): boolean;
    scrollToEnd(options?: Pick<UiMessageScrollerScrollOptions, 'behavior'>): boolean;
    scrollToMessage(messageId: string, options?: UiMessageScrollerScrollOptions): boolean;
}

/**
 * Complete controller settings. Numeric dimensions use CSS pixels.
 */
export interface UiMessageScrollerOptions {
    readonly autoScroll: boolean;
    readonly defaultScrollPosition: UiMessageScrollerDefaultScrollPosition;
    readonly scrollEdgeThreshold: number;
    readonly scrollPreviousItemPeek: number;
    readonly scrollMargin: number;
}

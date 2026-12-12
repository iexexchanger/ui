import type { UiMessageScrollerAlign, UiMessageScrollerVisibility } from './message-scroller.types';

/**
 * Row bounds in scrollable content coordinates. Updates on layout changes rather than every scroll
 * event.
 */
export interface MessageRowGeometry {
    readonly element: HTMLElement;
    readonly messageId: string | null;
    readonly scrollAnchor: boolean;
    readonly top: number;
    readonly bottom: number;
}

/**
 * Viewport geometry excluding the spacer used to anchor a new exchange.
 */
export interface MessageViewportGeometry {
    readonly height: number;
    readonly paddingStart: number;
    readonly paddingEnd: number;
    readonly contentBottom: number;
    readonly gap: number;
}

/**
 * Normalizes dimensions to finite, nonnegative values so NaN and infinity never reach CSS or
 * browser commands.
 */
export function nonNegativePixels(value: number): number {
    return Number.isFinite(value) ? Math.max(0, value) : 0;
}

/**
 * Positions a row within the content padding. `nearest` preserves the current offset for a fully
 * visible row.
 *
 * @param row Message geometry in content coordinates.
 * @param viewport Scroll viewport dimensions and padding.
 * @param scrollTop Current vertical offset.
 * @param align Row alignment.
 * @param margin Extra space before or after the row.
 */
export function messageScrollTop(
    row: Pick<MessageRowGeometry, 'top' | 'bottom'>,
    viewport: MessageViewportGeometry,
    scrollTop: number,
    align: UiMessageScrollerAlign,
    margin: number,
): number {
    const start = row.top - viewport.paddingStart - margin;
    const end = row.bottom - viewport.height + viewport.paddingEnd + margin;
    let target: number;

    switch (align) {
        case 'center':
            target =
                row.top -
                viewport.paddingStart -
                (viewport.height - viewport.paddingStart - viewport.paddingEnd - (row.bottom - row.top)) / 2 -
                margin;
            break;
        case 'end':
            target = end;
            break;
        case 'nearest':
            if (
                row.top >= scrollTop + viewport.paddingStart &&
                row.bottom <= scrollTop + viewport.height - viewport.paddingEnd
            ) {
                return scrollTop;
            }
            target = row.top < scrollTop + viewport.paddingStart ? start : end;
            break;
        default:
            target = start;
    }

    return Math.max(0, target);
}

/**
 * Finds the first row intersecting a horizontal line. Binary search avoids a linear scan in normal
 * vertical flow and requires no DOM reads during scrolling.
 */
export function firstVisibleRow(rows: readonly MessageRowGeometry[], top: number): number {
    let low = 0;
    let high = rows.length;

    while (low < high) {
        const middle = (low + high) >>> 1;
        const row = rows[middle];
        if (row && row.bottom <= top) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }

    return low;
}

/**
 * Identifies messages visible below the reading line and the current exchange. Finds both starting
 * positions by binary search over measured data. An empty viewport returns no rows, even for a
 * message taller than the screen. Anchor position is independent of whether its own text is
 * visible.
 *
 * @param rows Rows with layout boxes in document order.
 * @param anchors Rows that start an exchange.
 * @param readingLine Top of the usable region including padding, in CSS pixels.
 * @param viewportBottom Bottom edge in the same coordinate system.
 * @returns Snapshot for the visibility signal with no additional DOM reads.
 */
export function visibleMessageRange(
    rows: readonly MessageRowGeometry[],
    anchors: readonly MessageRowGeometry[],
    readingLine: number,
    viewportBottom: number,
): UiMessageScrollerVisibility {
    const visibleMessageIds: string[] = [];
    if (readingLine < viewportBottom) {
        for (let index = firstVisibleRow(rows, readingLine); index < rows.length; index += 1) {
            const row = rows[index];
            if (!row || row.top >= viewportBottom) break;
            if (row.messageId) visibleMessageIds.push(row.messageId);
        }
    }
    let low = 0;
    let high = anchors.length;
    while (low < high) {
        const middle = (low + high) >>> 1;
        const anchor = anchors[middle];
        if (anchor && anchor.top <= readingLine + 0.5) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return {
        visibleMessageIds,
        currentAnchorId: anchors[low - 1]?.messageId ?? null,
    };
}

import type { UiPaginationGeneratedItem } from './pagination.types';

export { clampNumber as clamp, normalizePositiveInteger } from '../../utils/number';

/**
 * Keeps the visible action label in the accessible name without repeating it when the context
 * already includes it.
 *
 * @param text Visible localized action label.
 * @param context Additional context for assistive technologies.
 * @returns Accessible name combining the label and context.
 */
export function buildPaginationAriaLabel(text: string, context: string): string {
    const visibleText = text.trim();
    const actionContext = context.trim();

    if (!visibleText || actionContext.toLowerCase().includes(visibleText.toLowerCase())) {
        return actionContext;
    }

    return actionContext ? `${visibleText}, ${actionContext}` : visibleText;
}

/**
 * Builds an inclusive range of numbers.
 *
 * @param start First number in the range.
 * @param end Last number in the range.
 * @returns Numbers in ascending order, or an empty array if the end precedes the start.
 */
export function range(start: number, end: number): number[] {
    if (end < start) {
        return [];
    }

    const length = end - start + 1;

    return Array.from({ length }, (_, index) => start + index);
}

/**
 * Builds the list of pagination controls.
 *
 * With `showEdges=false`, only the window around the current page appears. With `showEdges=true`,
 * the list keeps the first and last pages in view and inserts ellipses for gaps.
 *
 * @param page Current page.
 * @param pageCount Total number of pages.
 * @param siblingCount Number of neighboring pages on each side.
 * @param showEdges Whether to include the first and last pages.
 * @returns Page numbers and ellipses in display order.
 */
export function buildPaginationItems(
    page: number,
    pageCount: number,
    siblingCount: number,
    showEdges: boolean,
): UiPaginationGeneratedItem[] {
    if (pageCount <= 0) {
        return [];
    }

    const normalizedSiblingCount = Math.max(0, siblingCount);

    if (!showEdges) {
        const start = Math.max(1, page - normalizedSiblingCount);
        const end = Math.min(pageCount, page + normalizedSiblingCount);

        return range(start, end).map((value) => ({
            type: 'page',
            value,
        }));
    }

    const totalNumbers = normalizedSiblingCount * 2 + 5;

    if (pageCount <= totalNumbers) {
        return range(1, pageCount).map((value) => ({
            type: 'page',
            value,
        }));
    }

    const leftSiblingIndex = Math.max(page - normalizedSiblingCount, 1);
    const rightSiblingIndex = Math.min(page + normalizedSiblingCount, pageCount);

    const showLeftEllipsis = leftSiblingIndex > 2;
    const showRightEllipsis = rightSiblingIndex < pageCount - 1;

    /**
     * Only the trailing gap needs an ellipsis.
     */
    if (!showLeftEllipsis && showRightEllipsis) {
        const leftItemCount = 3 + normalizedSiblingCount * 2;
        const leftRange = range(1, leftItemCount).map((value) => ({
            type: 'page' as const,
            value,
        }));

        return [
            ...leftRange,
            {
                type: 'ellipsis',
                id: 'ellipsis-right',
            },
            {
                type: 'page',
                value: pageCount,
            },
        ];
    }

    /**
     * Only the leading gap needs an ellipsis.
     */
    if (showLeftEllipsis && !showRightEllipsis) {
        const rightItemCount = 3 + normalizedSiblingCount * 2;
        const rightRangeStart = pageCount - rightItemCount + 1;
        const rightRange = range(rightRangeStart, pageCount).map((value) => ({
            type: 'page' as const,
            value,
        }));

        return [
            {
                type: 'page',
                value: 1,
            },
            {
                type: 'ellipsis',
                id: 'ellipsis-left',
            },
            ...rightRange,
        ];
    }

    /**
     * Both gaps need ellipses.
     */
    const middleRange = range(leftSiblingIndex, rightSiblingIndex).map((value) => ({
        type: 'page' as const,
        value,
    }));

    return [
        {
            type: 'page',
            value: 1,
        },
        {
            type: 'ellipsis',
            id: 'ellipsis-left',
        },
        ...middleRange,
        {
            type: 'ellipsis',
            id: 'ellipsis-right',
        },
        {
            type: 'page',
            value: pageCount,
        },
    ];
}

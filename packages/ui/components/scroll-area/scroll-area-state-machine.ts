import type {
    UiScrollAreaType,
    UiScrollAreaVisibilityState,
} from './scroll-area.types';

/**
 * Inputs for computing scrollbar and thumb visibility.
 */
export interface UiScrollAreaVisibilityStateInput {
    readonly type: UiScrollAreaType;
    readonly hasOverflow: boolean;
    readonly hovered: boolean;
    readonly scrolling: boolean;
    readonly interacting: boolean;
}

/**
 * Returns the visibility state of the scrollbar and thumb.
 *
 * @param input Current input state.
 * @returns visible | hidden.
 */
export function getScrollAreaVisibilityState(
    input: UiScrollAreaVisibilityStateInput,
): UiScrollAreaVisibilityState {
    if (!input.hasOverflow) {
        return 'hidden';
    }

    switch (input.type) {
        case 'always':
        case 'auto':
            return 'visible';

        case 'scroll':
            return input.scrolling || input.interacting ? 'visible' : 'hidden';

        case 'hover':
        default:
            return input.hovered || input.scrolling || input.interacting ? 'visible' : 'hidden';
    }
}

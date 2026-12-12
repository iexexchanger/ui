import { isComposing, nearestInDirection, type SpatialRect } from '@ui-sdk/core';

/**
 * Arrow keys indicate physical directions. RTL layout already accounts for reading order, so
 * reversing the axis again would select the wrong neighbor.
 */
const directions = new Map<string, readonly [number, number]>([
    ['ArrowLeft', [-1, 0]],
    ['ArrowRight', [1, 0]],
    ['ArrowUp', [0, -1]],
    ['ArrowDown', [0, 1]],
]);

/**
 * A region in the same coordinate system as the current cell. Virtualized lists can supply bounds
 * without querying the DOM.
 */
export interface UiSdkSpatialItem {
    readonly key: string;
    readonly rect: SpatialRect;
    readonly disabled?: boolean;
}

/**
 * Finds the target of an arrow key without moving focus or canceling the event.
 * @param event Key event from the current control.
 * @param origin Current cell bounds.
 * @param items Other regions at the same scale.
 * @returns The next enabled key, or undefined to leave the event to the page.
 */
export function uiSdkSpatialTarget(
    event: KeyboardEvent,
    origin: SpatialRect,
    items: readonly UiSdkSpatialItem[],
): string | undefined {
    const direction = directions.get(event.key);
    if (
        !direction ||
        event.defaultPrevented ||
        isComposing(event) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
    ) {
        return undefined;
    }
    return nearestInDirection(
        origin,
        items.filter((item) => !item.disabled),
        direction,
    );
}

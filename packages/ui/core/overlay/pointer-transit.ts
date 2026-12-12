/**
 * Pointer location in viewport coordinates.
 */
interface PointerPoint {
    readonly x: number;
    readonly y: number;
}

/**
 * Checks the triangle from the pointer's exit point to the nearest edge of the destination panel.
 * This lets users cross the gap diagonally without holding the panel open when they move away.
 * @param origin Point where the pointer left the origin.
 * @param point Current pointer position.
 * @param target Destination panel bounds.
 */
export function isPointerInTransit(origin: PointerPoint, point: PointerPoint, target: DOMRect): boolean {
    const padding = 4;
    if (
        point.x >= target.left - padding &&
        point.x <= target.right + padding &&
        point.y >= target.top - padding &&
        point.y <= target.bottom + padding
    ) {
        return true;
    }
    let first: PointerPoint;
    let second: PointerPoint;
    if (origin.x <= target.left || origin.x >= target.right) {
        const x = origin.x <= target.left ? target.left - padding : target.right + padding;
        first = { x, y: target.top - padding };
        second = { x, y: target.bottom + padding };
    } else {
        const y = origin.y <= target.top ? target.top - padding : target.bottom + padding;
        first = { x: target.left - padding, y };
        second = { x: target.right + padding, y };
    }
    const a = cross(origin, first, point);
    const b = cross(first, second, point);
    const c = cross(second, origin, point);
    return !((a < 0 || b < 0 || c < 0) && (a > 0 || b > 0 || c > 0));
}

/**
 * Computes signed area for the point-in-triangle test.
 */
function cross(a: PointerPoint, b: PointerPoint, point: PointerPoint): number {
    return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
}

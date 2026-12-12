import type { UiDrawerResolvedSnapPoint, UiDrawerSnapPoint, UiDrawerSwipeDirection } from './drawer.types';

/**
 * Clamps a number to the range, using the lower bound for nonnumeric input.
 *
 * Protects coordinate calculations and CSS from `NaN` and infinity.
 *
 * @param value Number to check.
 * @param minimum Inclusive lower bound.
 * @param maximum Inclusive upper bound.
 * @returns Finite number within the given range.
 */
export function clampDrawerValue(value: number, minimum: number, maximum: number): number {
    return Number.isFinite(value) ? Math.min(maximum, Math.max(minimum, value)) : minimum;
}

/**
 * Returns the sign of movement from the open position toward the dismissal edge.
 *
 * Positive normalized movement always means dismissal, regardless of the side.
 *
 * @param direction Direction of the dismissal gesture.
 * @returns -1 for top and left, 1 for bottom and right.
 */
export function drawerDirectionSign(direction: UiDrawerSwipeDirection): 1 | -1 {
    return direction === 'up' || direction === 'left' ? -1 : 1;
}

/**
 * Determines the gesture axis without querying the DOM.
 *
 * The result selects height over width and enables vertical snap points.
 *
 * @param direction Dismissal direction.
 * @returns `true` for up or down and `false` for left or right.
 */
export function isVerticalDrawer(direction: UiDrawerSwipeDirection): boolean {
    return direction === 'up' || direction === 'down';
}

/**
 * Converts supported units to pixels without passing `NaN` to CSS for malformed strings.
 *
 * Numbers up to 1 represent a fraction of the viewport. Larger numbers represent pixels.
 * Resolve `rem` against the root font size and apply the drawer height limit separately.
 *
 * @param point Public snap point value.
 * @param viewport Available viewport height in pixels.
 * @param rootFontSize Root font size in pixels.
 * @returns Snap point height, or `null` for an unsupported value.
 */
export function drawerSnapHeight(
    point: UiDrawerSnapPoint,
    viewport: number,
    rootFontSize: number,
): number | null {
    if (!Number.isFinite(viewport) || viewport <= 0) {
        return null;
    }
    if (typeof point === 'number') {
        if (!Number.isFinite(point)) {
            return null;
        }
        return point <= 1 ? clampDrawerValue(point, 0, 1) * viewport : point;
    }
    const match = /^\s*(-?(?:\d+(?:\.\d*)?|\.\d+))(px|rem)\s*$/.exec(point);
    if (!match) {
        return null;
    }
    const length = Number(match[1]);
    const pixels = match[2] === 'rem' ? length * rootFontSize : length;
    return Number.isFinite(pixels) ? pixels : null;
}

/**
 * Normalizes snap points to the measured drawer height and merges matching positions. When
 * different units produce the same height, the last declaration wins.
 *
 * Returns positions in order from open to closed without mutating the input array.
 *
 * @param points Snap points in caller-specified order.
 * @param viewport Available viewport height in pixels.
 * @param panelHeight Intrinsic height of the open drawer.
 * @param rootFontSize Root font size used to resolve `rem`.
 * @returns Unique positions with their original values and calculated offsets.
 */
export function resolveDrawerSnapPoints(
    points: readonly UiDrawerSnapPoint[],
    viewport: number,
    panelHeight: number,
    rootFontSize: number,
): readonly UiDrawerResolvedSnapPoint[] {
    if (panelHeight <= 0) {
        return [];
    }
    const result: UiDrawerResolvedSnapPoint[] = [];
    for (const value of [...points].reverse()) {
        const resolved = drawerSnapHeight(value, viewport, rootFontSize);
        if (resolved === null) {
            continue;
        }
        const height = clampDrawerValue(resolved, 0, Math.min(viewport, panelHeight));
        if (!result.some((point) => Math.abs(point.height - height) <= 1)) {
            result.push({ value, height, offset: Math.max(0, panelHeight - height) });
        }
    }
    return result.sort((first, second) => first.offset - second.offset);
}

/**
 * Finds the closest point, breaking ties in array order.
 *
 * Returns `undefined` for an empty list so the caller can choose dismissal.
 *
 * @param points Normalized snap points.
 * @param offset Target offset from the open position.
 * @returns Snap point closest to the target offset.
 */
export function nearestDrawerSnapPoint(
    points: readonly UiDrawerResolvedSnapPoint[],
    offset: number,
): UiDrawerResolvedSnapPoint | undefined {
    return points.reduce<UiDrawerResolvedSnapPoint | undefined>(
        (nearest, point) =>
            !nearest || Math.abs(point.offset - offset) < Math.abs(nearest.offset - offset) ? point : nearest,
        undefined,
    );
}

/**
 * Resistance beyond the fully open edge keeps finger movement continuous.
 *
 * Beyond the open edge, displacement grows with the square root of distance. The formula is
 * continuous at zero, preventing jumps when the finger reverses direction.
 *
 * @param baseOffset Selected snap point offset before the gesture.
 * @param movement Current movement toward dismissal.
 * @returns Gesture offset with resistance beyond the open edge.
 */
export function dampDrawerMovement(baseOffset: number, movement: number): number {
    const nextOffset = baseOffset + movement;
    return nextOffset < 0 ? -Math.sqrt(-nextOffset) - baseOffset : movement;
}

/**
 * Selects a snap point by distance and velocity. `null` means dismissal. Sequential mode
 * prevents momentum from skipping points while allowing long gestures.
 *
 * The closed position is the maximum offset, equal to the drawer height. If the finger briefly
 * reverses at release, use the average velocity to preserve the direction of a long gesture.
 *
 * @param points Snap points in ascending offset order.
 * @param currentOffset Offset of the starting snap point.
 * @param movement Final displacement in pixels, positive toward dismissal.
 * @param velocity Velocity in pixels per millisecond using the same sign convention.
 * @param panelHeight Intrinsic height of the fully open drawer.
 * @param sequential Whether to prevent momentum from skipping adjacent snap points.
 * @param averageVelocity Average velocity over the gesture. Without it, a reversal adds no
 *     momentum.
 * @returns Selected snap point, or `null` to dismiss.
 */
export function chooseDrawerSnapPoint(
    points: readonly UiDrawerResolvedSnapPoint[],
    currentOffset: number,
    movement: number,
    velocity: number,
    panelHeight: number,
    sequential: boolean,
    averageVelocity: number = 0,
): UiDrawerResolvedSnapPoint | null {
    const reversedAtRelease =
        Math.abs(movement) >= 10 && Math.sign(velocity) !== 0 && Math.sign(velocity) !== Math.sign(movement);
    const resolvedVelocity = reversedAtRelease ? averageVelocity : velocity;
    const dragTarget = clampDrawerValue(currentOffset + movement, 0, panelHeight);
    const velocityOffset =
        Math.abs(resolvedVelocity) >= 0.5 ? clampDrawerValue(resolvedVelocity, -4, 4) * 300 : 0;
    let target = sequential ? dragTarget : clampDrawerValue(dragTarget + velocityOffset, 0, panelHeight);
    let nearest = nearestDrawerSnapPoint(points, target);
    if (!nearest) {
        return null;
    }
    if (!sequential && resolvedVelocity >= 0.5 && movement > 10) {
        return null;
    }
    if (
        sequential &&
        Math.abs(resolvedVelocity) >= 0.5 &&
        Math.sign(resolvedVelocity) === Math.sign(movement)
    ) {
        const current = nearestDrawerSnapPoint(points, currentOffset);
        const index = current ? points.indexOf(current) : 0;
        const adjacent = points[index + Math.sign(movement)];
        if (!adjacent && movement > 0) {
            return null;
        }
        if (adjacent && (movement > 0 ? target < adjacent.offset : target > adjacent.offset)) {
            nearest = adjacent;
            target = adjacent.offset;
        }
    }
    return Math.abs(target - panelHeight) < Math.abs(target - nearest.offset) ? null : nearest;
}

/**
 * Shortens the transition for fast swipes and retains the 400 ms baseline for a slow release.
 *
 * The computed factor applies only to the CSS exit transition.
 *
 * @param remaining Remaining distance to the closed edge in pixels.
 * @param velocity Velocity toward dismissal in pixels per millisecond.
 * @returns Duration multiplier between 0.1 and 1.
 */
export function drawerReleaseStrength(remaining: number, velocity: number): number {
    if (velocity <= 0.2) {
        return 1;
    }
    const duration = clampDrawerValue(remaining / clampDrawerValue(velocity, 0.2, 4), 80, 360);
    return 0.1 + ((duration - 80) / 280) * 0.9;
}

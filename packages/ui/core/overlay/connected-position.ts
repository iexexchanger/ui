import type {ConnectedPosition, ConnectionPositionPair} from '@angular/cdk/overlay';

export type UiConnectedOverlaySide = 'top' | 'right' | 'bottom' | 'left';
export type UiConnectedOverlayAlign = 'start' | 'center' | 'end';

const fallbackSides: Record<UiConnectedOverlaySide, readonly UiConnectedOverlaySide[]> = {
    top: ['top', 'bottom', 'right', 'left'],
    right: ['right', 'left', 'bottom', 'top'],
    bottom: ['bottom', 'top', 'right', 'left'],
    left: ['left', 'right', 'bottom', 'top'],
};

const allSides: readonly UiConnectedOverlaySide[] = ['top', 'right', 'bottom', 'left'];

/**
 * Maps a panel side to a physical edge. Inline start and end switch in RTL.
 * @param side Physical edge or logical inline side.
 * @param direction Trigger text direction.
 * @returns Resolved physical edge.
 */
export function resolvePhysicalOverlaySide(
    side: UiConnectedOverlaySide | 'inline-start' | 'inline-end',
    direction: 'ltr' | 'rtl',
): UiConnectedOverlaySide {
    if (side === 'inline-start') {
        return direction === 'rtl' ? 'right' : 'left';
    }
    if (side === 'inline-end') {
        return direction === 'rtl' ? 'left' : 'right';
    }
    return side;
}

/**
 * Builds fallback positions for a connected overlay.
 * @param preferredSide Preferred placement.
 * @param align Alignment with the origin.
 * @param sideOffset Nonnegative gap from the origin.
 * @param supportedSides Sides this primitive supports.
 * @returns CDK positions in priority order.
 */
export function buildConnectedOverlayPositions<TSide extends UiConnectedOverlaySide>(
    preferredSide: TSide,
    align: UiConnectedOverlayAlign,
    sideOffset: number,
    supportedSides: readonly TSide[] = allSides as readonly TSide[],
): ConnectedPosition[] {
    const supported = new Set<UiConnectedOverlaySide>(supportedSides);

    return fallbackSides[preferredSide]
        .filter((side) => supported.has(side))
        .map((side) => createConnectedPosition(side, align, sideOffset));
}

/**
 * Resolves the side CDK actually used from its connection pair.
 * @param position Applied CDK position.
 * @param fallback Physical side for a pair with no clear direction.
 * @param supportedSides Sides supported by the primitive.
 * @param direction Text direction CDK used to resolve start and end.
 * @returns Resolved placement, or the fallback for an absent or unsupported pair.
 */
export function getConnectedOverlaySide<TSide extends UiConnectedOverlaySide>(
    position: ConnectionPositionPair | null | undefined,
    fallback: TSide,
    supportedSides: readonly TSide[] = allSides as readonly TSide[],
    direction: 'ltr' | 'rtl' = 'ltr',
): TSide {
    const side = resolveConnectedOverlaySide(position, direction);

    return side && supportedSides.includes(side as TSide) ? side as TSide : fallback;
}

function createConnectedPosition(
    side: UiConnectedOverlaySide,
    align: UiConnectedOverlayAlign,
    sideOffset: number,
): ConnectedPosition {
    const offset = Math.max(0, sideOffset);
    const verticalAlign = align === 'start' ? 'top' : align === 'end' ? 'bottom' : 'center';

    switch (side) {
        case 'top':
            return {
                originX: align,
                originY: 'top',
                overlayX: align,
                overlayY: 'bottom',
                offsetX: 0,
                offsetY: -offset,
            };

        case 'right':
            return {
                originX: 'end',
                originY: verticalAlign,
                overlayX: 'start',
                overlayY: verticalAlign,
                offsetX: offset,
                offsetY: 0,
            };

        case 'left':
            return {
                originX: 'start',
                originY: verticalAlign,
                overlayX: 'end',
                overlayY: verticalAlign,
                offsetX: -offset,
                offsetY: 0,
            };

        case 'bottom':
        default:
            return {
                originX: align,
                originY: 'bottom',
                overlayX: align,
                overlayY: 'top',
                offsetX: 0,
                offsetY: offset,
            };
    }
}

/**
 * Infers the physical side from CDK coordinates. Coincident points have no direction, so the
 * caller chooses the fallback.
 */
function resolveConnectedOverlaySide(
    position: ConnectionPositionPair | null | undefined,
    direction: 'ltr' | 'rtl',
): UiConnectedOverlaySide | null {
    if (!position) {
        return null;
    }

    if (position.originY === 'bottom' && position.overlayY === 'top') {
        return 'bottom';
    }

    if (position.originY === 'top' && position.overlayY === 'bottom') {
        return 'top';
    }

    if (position.originX === 'end' && position.overlayX === 'start') {
        return resolvePhysicalOverlaySide('inline-end', direction);
    }

    if (position.originX === 'start' && position.overlayX === 'end') {
        return resolvePhysicalOverlaySide('inline-start', direction);
    }

    return null;
}

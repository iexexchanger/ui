import type { ConnectedPosition, ConnectionPositionPair } from '@angular/cdk/overlay';
import {
    buildConnectedOverlayPositions,
    getConnectedOverlaySide,
    resolvePhysicalOverlaySide,
} from '../../core/overlay/connected-position';
import type { UiConnectedOverlaySide } from '../../core/overlay/connected-position';
import type { UiTooltipAlign, UiTooltipSide } from './tooltip.types';

/**
 * Preserves the public fallback-position helper. Optional direction adds support for logical sides
 * without requiring changes to existing calls.
 */
export function buildTooltipPositions(
    side: UiTooltipSide,
    align: UiTooltipAlign,
    sideOffset: number,
    direction: 'ltr' | 'rtl' = 'ltr',
): ConnectedPosition[] {
    const offset = Number.isFinite(sideOffset) ? Math.max(0, sideOffset) : 4;
    const physical = resolvePhysicalOverlaySide(side, direction);
    return buildConnectedOverlayPositions(physical, align, offset).map((position) => {
        if (direction !== 'rtl' || position.originY !== position.overlayY) {
            return position;
        }
        return {
            ...position,
            originX: position.originX === 'start' ? 'end' : 'start',
            overlayX: position.overlayX === 'start' ? 'end' : 'start',
        };
    });
}

/**
 * Resolves the physical side from the connection pair, using the fallback until the first layout
 * calculation. Existing calls with a physical side remain supported.
 */
export function getTooltipSideFromPosition(
    position: ConnectionPositionPair | null | undefined,
    fallback: UiTooltipSide,
    direction: 'ltr' | 'rtl' = 'ltr',
): UiConnectedOverlaySide {
    const physicalFallback = resolvePhysicalOverlaySide(fallback, direction);
    return getConnectedOverlaySide(position, physicalFallback, undefined, direction);
}

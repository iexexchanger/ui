import type { ConnectedPosition, ConnectionPositionPair } from '@angular/cdk/overlay';
import {
    buildConnectedOverlayPositions,
    getConnectedOverlaySide,
    resolvePhysicalOverlaySide,
} from '../../core/overlay/connected-position';
import type { UiSelectAlign, UiSelectSide, UiSelectPhysicalSide } from './select.types';

const supportedSides = ['top', 'bottom', 'left', 'right'] as const;

/**
 * Builds fallback list positions using logical sides and text direction. SelectContent handles
 * alignment with the selected text separately.
 */
export function buildSelectPositions(
    side: UiSelectSide,
    align: UiSelectAlign,
    sideOffset: number,
    direction: 'ltr' | 'rtl' = 'ltr',
): ConnectedPosition[] {
    const physical = resolvePhysicalOverlaySide(side, direction);
    return buildConnectedOverlayPositions(physical, align, sideOffset, supportedSides).map((position) => {
        // CDK resolves start and end relative to text direction. Mirror each side fallback while
        // keeping the logical alignment, including center, for placements above and below.
        if (direction !== 'rtl' || position.originX === position.overlayX) {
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
 * Reads the actual side after CDK applies a fallback position.
 */
export function getSelectSideFromPosition(
    position: ConnectionPositionPair | null | undefined,
    fallback: UiSelectSide,
    direction: 'ltr' | 'rtl' = 'ltr',
): UiSelectPhysicalSide {
    const physicalFallback = resolvePhysicalOverlaySide(fallback, direction);
    return getConnectedOverlaySide(position, physicalFallback, supportedSides, direction);
}

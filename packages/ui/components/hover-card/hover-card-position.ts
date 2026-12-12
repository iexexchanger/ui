import type { ConnectedPosition, ConnectionPositionPair } from '@angular/cdk/overlay';

import {
    buildConnectedOverlayPositions,
    getConnectedOverlaySide,
} from '../../core/overlay/connected-position';
import type { UiHoverCardAlign, UiHoverCardSide } from './hover-card.types';

/**
 * Builds fallback positions for external LTR integrations. The main panel also follows the active
 * trigger's direction.
 */
export function buildHoverCardPositions(
    side: UiHoverCardSide,
    align: UiHoverCardAlign,
    sideOffset: number,
): ConnectedPosition[] {
    return buildConnectedOverlayPositions(
        side === 'inline-start' ? 'left' : side === 'inline-end' ? 'right' : side,
        align,
        sideOffset,
    );
}

/**
 * Determines the physical side from the CDK connection, retaining the configured fallback.
 */
export function getHoverCardSideFromPosition(
    position: ConnectionPositionPair | null | undefined,
    fallback: UiHoverCardSide,
): UiHoverCardSide {
    return getConnectedOverlaySide(
        position,
        fallback === 'inline-start' ? 'left' : fallback === 'inline-end' ? 'right' : fallback,
    );
}

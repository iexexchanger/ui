import type { ConnectedPosition, ConnectionPositionPair } from '@angular/cdk/overlay';

import {
    buildConnectedOverlayPositions,
    getConnectedOverlaySide,
} from '../../core/overlay/connected-position';
import type { UiDropdownMenuAlign, UiDropdownMenuSide } from './dropdown-menu.types';

/**
 * Builds LTR fallback positions for external integrations. The main panel also accounts for the
 * active trigger's direction.
 */
export function buildDropdownMenuPositions(
    side: UiDropdownMenuSide,
    align: UiDropdownMenuAlign,
    sideOffset: number,
): ConnectedPosition[] {
    return buildConnectedOverlayPositions(
        side === 'inline-start' ? 'left' : side === 'inline-end' ? 'right' : side,
        align,
        sideOffset,
    );
}

/**
 * Resolves the physical side from the CDK connection, retaining the fallback side when needed.
 */
export function getDropdownMenuSideFromPosition(
    position: ConnectionPositionPair | null | undefined,
    fallback: UiDropdownMenuSide,
): UiDropdownMenuSide {
    return getConnectedOverlaySide(
        position,
        fallback === 'inline-start' ? 'left' : fallback === 'inline-end' ? 'right' : fallback,
    );
}

import type { ConnectedPosition, ConnectionPositionPair } from '@angular/cdk/overlay';

import {
    buildConnectedOverlayPositions,
    getConnectedOverlaySide,
} from '../../core/overlay/connected-position';
import type { UiComboboxAlign, UiComboboxSide } from './combobox.types';

export function buildComboboxPositions(
    side: UiComboboxSide,
    align: UiComboboxAlign,
    sideOffset: number,
): ConnectedPosition[] {
    return buildConnectedOverlayPositions(side, align, sideOffset);
}

export function getComboboxSideFromPosition(
    position: ConnectionPositionPair | null | undefined,
    fallback: UiComboboxSide,
): UiComboboxSide {
    return getConnectedOverlaySide(position, fallback);
}

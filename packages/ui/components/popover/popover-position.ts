import type { ConnectedPosition } from '@angular/cdk/overlay';
import { buildConnectedOverlayPositions, resolvePhysicalOverlaySide } from '../../core/overlay/connected-position';
import type { UiPopoverAlign, UiPopoverPhysicalSide, UiPopoverSide } from './popover.types';
import { constrainConnectedOverlayPosition } from '../../core/overlay/connected-viewport';

/**
 * Visible viewport geometry, including offsets from the on-screen keyboard or zoom. Coordinates
 * are physical because the positioning strategy already accounts for text direction.
 */
export interface UiPopoverViewportRect {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
}

/**
 * Computes an extra offset to keep the panel within the visible screen.
 *
 * Runs after CDK chooses a side and preserves its anchor calculation. If the panel exceeds the
 * available area, the starting edge takes priority. CSS constrains content size separately. This
 * preserves the requested margin after coordinate rounding and when the on-screen keyboard is
 * open.
 *
 * @param panel Panel rectangle in viewport coordinates.
 * @param viewport Visible area including screen offsets and dimensions.
 * @param padding Minimum margin in pixels. Invalid values fall back to zero.
 * @returns Offset along each axis.
 */
export function constrainPopoverPosition(
    panel: UiPopoverViewportRect,
    viewport: UiPopoverViewportRect,
    padding: number,
): { readonly x: number; readonly y: number } {
    const inset = Number.isFinite(padding) ? Math.max(0, padding) : 0;
    return constrainConnectedOverlayPosition(panel, viewport, inset);
}

/**
 * Inputs for a single position calculation in CSS pixels. Logical edges and offsets along the
 * alignment axis follow the active trigger's text direction.
 */
interface PopoverPlacement {
    readonly side: UiPopoverSide;
    readonly align: UiPopoverAlign;
    readonly direction: 'ltr' | 'rtl';
    readonly sideOffset: number;
    readonly alignOffset: number;
    readonly avoidCollisions: boolean;
    readonly allowCrossAxisFallback: boolean;
}

/**
 * Uses the shared connected overlay strategy to order fallback sides. Popover supports positive
 * and negative offsets and mirrored horizontal CDK alignment, including physical `left` and
 * `right` placements in RTL.
 * @returns Requested position followed by the permitted fallbacks.
 */
export function popoverPositions(options: PopoverPlacement): ConnectedPosition[] {
    const { side, align, direction, sideOffset, alignOffset } = options;
    const physicalSide = resolvePhysicalOverlaySide(side, direction);
    const positions = buildConnectedOverlayPositions(physicalSide, align, 0);
    const rtl = direction === 'rtl';
    let limit = 1;
    if (options.avoidCollisions) {
        limit = options.allowCrossAxisFallback ? 4 : 2;
    }

    return positions.slice(0, limit).map((position) => {
        if (position.originX === position.overlayX) {
            return {
                ...position,
                offsetX: rtl ? -alignOffset : alignOffset,
                offsetY: position.originY === 'bottom' ? sideOffset : -sideOffset,
            };
        }
        const right = position.originX === 'end';
        return {
            ...position,
            originX: rtl ? position.overlayX : position.originX,
            overlayX: rtl ? position.originX : position.overlayX,
            offsetX: right ? sideOffset : -sideOffset,
            offsetY: alignOffset,
        };
    });
}

/**
 * Returns the physical animation origin on the edge closest to the trigger. For side panels,
 * `start` and `end` still mean top and bottom.
 * @param side Side chosen by CDK after checking viewport bounds.
 */
export function popoverTransformOrigin(
    side: UiPopoverPhysicalSide,
    align: UiPopoverAlign,
    direction: 'ltr' | 'rtl',
): string {
    if (side === 'left' || side === 'right') {
        const y = { start: 'top', center: 'center', end: 'bottom' }[align];
        return (side === 'left' ? 'right ' : 'left ') + y;
    }
    const x = direction === 'rtl'
        ? { start: 'right', center: 'center', end: 'left' }[align]
        : { start: 'left', center: 'center', end: 'right' }[align];
    return x + (side === 'top' ? ' bottom' : ' top');
}

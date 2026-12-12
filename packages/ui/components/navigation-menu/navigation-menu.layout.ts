import type { UiNavigationMenuOrientation } from './navigation-menu.types';

/**
 * Viewport-relative rectangle in CSS pixels, already adjusted for scrolling and ancestor
 * transforms.
 */
export interface UiNavigationMenuRect {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
}

/**
 * Geometry snapshot before positioning. The scale belongs to the positioning ancestor. List bounds
 * allow the panel to clear every trigger in a sidebar.
 */
export interface UiNavigationMenuLayoutInput {
    readonly anchor: UiNavigationMenuRect;
    readonly parent: UiNavigationMenuRect;
    readonly viewport: UiNavigationMenuRect;
    readonly list?: UiNavigationMenuRect;
    readonly orientation?: UiNavigationMenuOrientation;
    readonly panelWidth: number;
    readonly panelHeight: number;
    readonly scaleX: number;
    readonly scaleY: number;
    readonly sideOffset: number;
    readonly origin: 'start' | 'center' | 'end';
    readonly rtl: boolean;
    /** Use zero outer spacing when the DOM bounds already account for safe margins. */
    readonly collisionPadding?: number;
}

/**
 * Panel position in local CSS pixels. The side selects the edge for the arrow, whose offsets are
 * relative to the panel's top-left corner.
 */
export interface UiNavigationMenuLayout {
    readonly left: number;
    readonly top: number;
    readonly maxWidth: number;
    readonly maxHeight: number;
    readonly arrowLeft: number;
    readonly arrowTop: number;
    readonly side: 'top' | 'bottom' | 'left' | 'right';
}

/**
 * Aligns the panel along the trigger edge, accounting for text direction before collision checks.
 *
 * @param start Starting coordinate of the trigger.
 * @param size Trigger length along the alignment axis.
 * @param extent Panel length along the same axis.
 * @param origin Preferred alignment relative to the trigger.
 * @param reverse Swap the horizontal start and end in RTL.
 * @returns Panel coordinate before checking viewport bounds.
 */
function alignPanel(
    start: number,
    size: number,
    extent: number,
    origin: UiNavigationMenuLayoutInput['origin'],
    reverse: boolean,
): number {
    if (origin === 'center') {
        return start + (size - extent) / 2;
    }
    const alignEnd = (origin === 'end') !== reverse;
    return alignEnd ? start + size - extent : start;
}

/**
 * Points the arrow toward the center of the trigger without crossing the rounded corners.
 *
 * @param offset Position of the trigger center relative to the panel.
 * @param extent Available length of the panel edge.
 * @returns Offset from the start of the edge in local CSS pixels.
 */
function arrowPosition(offset: number, extent: number): number {
    const inset = Math.min(18, extent / 2);
    return Math.max(inset, Math.min(offset, extent - inset));
}

/**
 * Places the panel above or below a horizontal menu. For a sidebar, tries the preferred logical
 * side first, then the opposite side. On narrow screens, uses space above or below the entire list
 * to keep neighboring buttons accessible. Converts to local scale once.
 *
 * @param input Measurements of the trigger, panel, list, and visible area.
 * @returns Panel position, size constraints, and arrow coordinates.
 */
export function calculateNavigationMenuLayout(
    input: UiNavigationMenuLayoutInput,
): UiNavigationMenuLayout {
    const { anchor, parent, viewport } = input;
    const scaleX = input.scaleX > 0 ? input.scaleX : 1;
    const scaleY = input.scaleY > 0 ? input.scaleY : 1;
    const margin = Math.max(0, Math.min(input.collisionPadding ?? 16, viewport.width / 2));
    const maxWidth = Math.max(0, viewport.width - margin * 2);
    const maxHeight = Math.max(0, viewport.height - margin * 2);
    const width = Math.min(Math.max(0, input.panelWidth), maxWidth);
    const gap = Number.isFinite(input.sideOffset) ? Math.max(0, input.sideOffset) : 18;
    const minX = viewport.left + margin;
    const minY = viewport.top + margin;
    const vertical = input.orientation === 'vertical';
    const list = vertical && input.list ? input.list : anchor;

    if (vertical) {
        const rightEdge = list.left + list.width + gap * scaleX;
        const leftEdge = list.left - gap * scaleX;
        const fitsRight = rightEdge + width <= minX + maxWidth;
        const fitsLeft = leftEdge - width >= minX;

        if (fitsRight || fitsLeft) {
            const openLeft = fitsLeft && (input.rtl || !fitsRight);
            const left = openLeft ? leftEdge - width : rightEdge;
            const height = Math.min(Math.max(0, input.panelHeight), maxHeight);
            // The origin controls horizontal alignment. Side panels start level
            // with the row and move up only near the bottom edge.
            const top = Math.max(minY, Math.min(anchor.top, minY + maxHeight - height));
            return {
                left: (left - parent.left) / scaleX,
                top: (top - parent.top) / scaleY,
                maxWidth: maxWidth / scaleX,
                maxHeight: maxHeight / scaleY,
                arrowLeft: 0,
                arrowTop: arrowPosition(
                    (anchor.top + anchor.height / 2 - top) / scaleY,
                    height / scaleY,
                ),
                side: openLeft ? 'left' : 'right',
            };
        }
    }

    const bottomEdge = list.top + list.height + gap * scaleY;
    const topEdge = list.top - gap * scaleY;
    const below = Math.max(0, minY + maxHeight - bottomEdge);
    const above = Math.max(0, topEdge - minY);
    const openAbove = input.panelHeight > below && above > below;
    const availableHeight = openAbove ? above : below;
    const height = Math.min(Math.max(0, input.panelHeight), availableHeight);
    const preferred = alignPanel(anchor.left, anchor.width, width, input.origin, input.rtl);
    const left = Math.max(minX, Math.min(preferred, minX + maxWidth - width));
    const top = openAbove ? topEdge - height : bottomEdge;

    return {
        left: (left - parent.left) / scaleX,
        top: (top - parent.top) / scaleY,
        maxWidth: maxWidth / scaleX,
        maxHeight: availableHeight / scaleY,
        arrowLeft: arrowPosition((anchor.left + anchor.width / 2 - left) / scaleX, width / scaleX),
        arrowTop: 0,
        side: openAbove ? 'top' : 'bottom',
    };
}

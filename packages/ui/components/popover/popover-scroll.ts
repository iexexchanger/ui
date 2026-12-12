import { uiLayerOwnsEvent } from '../../core/overlay';
import { isDomNode } from '../../utils';

/**
 * Checks whether a container between the target and panel can scroll along the gesture's dominant
 * axis. RTL scrolling uses negative `scrollLeft` values, so normalize the origin to the physical
 * left edge.
 * @param panel Boundary that must contain scrolling.
 * @param target Original event target, including nested text or SVG nodes.
 * @param deltaX Signed horizontal movement.
 * @param deltaY Signed vertical movement.
 */
function canScrollInside(
    panel: HTMLElement,
    target: EventTarget | null,
    deltaX: number,
    deltaY: number,
): boolean {
    if (!isDomNode(target) || !panel.contains(target)) {
        return false;
    }
    const horizontal = Math.abs(deltaX) > Math.abs(deltaY);
    const delta = horizontal ? deltaX : deltaY;
    if (delta === 0) {
        return true;
    }
    const view = panel.ownerDocument.defaultView;
    if (!view) return false;
    let element = target instanceof view.HTMLElement ? target : target.parentElement;
    while (element && panel.contains(element)) {
        const style = view.getComputedStyle(element);
        const overflow = horizontal ? style.overflowX : style.overflowY;
        if (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') {
            const maximum = horizontal
                ? element.scrollWidth - element.clientWidth
                : element.scrollHeight - element.clientHeight;
            let offset = horizontal ? element.scrollLeft : element.scrollTop;
            if (horizontal && style.direction === 'rtl') {
                offset += maximum;
            }
            if (maximum > 0 && (delta > 0 ? offset < maximum - 1 : offset > 0)) {
                return true;
            }
        }
        element = element.parentElement;
    }
    return false;
}

/**
 * Keeps scrolling and zooming inside the topmost popover. Prevents the gesture from scrolling the
 * page without changing document styles or position. Each opening has independent touch
 * coordinates and handlers.
 * @param panel Panel registered in the overlay stack.
 * @returns Cleanup function that removes all three handlers on close or mode change.
 */
export function bindPopoverScrollLock(panel: HTMLElement): () => void {
    const documentRef = panel.ownerDocument;
    let lastTouch: Touch | undefined;

    /**
     * Let zoom gestures and events from higher layers pass through.
     */
    function wheel(event: WheelEvent): void {
        if (event.ctrlKey || !uiLayerOwnsEvent(event, panel)) return;
        if (!canScrollInside(panel, event.target, event.deltaX, event.deltaY)) {
            event.preventDefault();
        }
    }

    /**
     * Records the start of a gesture without blocking native taps.
     */
    function start(event: TouchEvent): void {
        lastTouch = event.touches[0];
    }

    /**
     * Determines direction from consecutive events and leaves multitouch gestures alone.
     */
    function move(event: TouchEvent): void {
        if (event.touches.length !== 1 || !uiLayerOwnsEvent(event, panel)) return;
        const current = event.touches[0];
        if (!current || !lastTouch) {
            event.preventDefault();
            return;
        }
        const deltaX = lastTouch.clientX - current.clientX;
        const deltaY = lastTouch.clientY - current.clientY;
        lastTouch = current;
        if (!canScrollInside(panel, event.target, deltaX, deltaY)) {
            event.preventDefault();
        }
    }

    documentRef.addEventListener('wheel', wheel, { capture: true, passive: false });
    documentRef.addEventListener('touchstart', start, { capture: true, passive: true });
    documentRef.addEventListener('touchmove', move, { capture: true, passive: false });
    return () => {
        documentRef.removeEventListener('wheel', wheel, true);
        documentRef.removeEventListener('touchstart', start, true);
        documentRef.removeEventListener('touchmove', move, true);
    };
}

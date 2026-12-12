import { cn } from '../../utils';

/**
 * Positions the arrow and points it along Embla's active axis. Vertical buttons keep their
 * top-to-bottom order in either text direction.
 *
 * @param action Navigation action in slide order.
 * @param vertical Whether the carousel scrolls vertically.
 * @param direction Effective direction at the active breakpoint.
 * @param className Classes that override the defaults.
 * @returns Button classes for the space reserved by the carousel.
 */
export function carouselControlClass(
    action: 'previous' | 'next',
    vertical: boolean,
    direction: 'ltr' | 'rtl',
    className: string,
): string {
    const previous = action === 'previous';
    const base = 'absolute size-8 rounded-full';
    if (vertical) {
        return cn(
            base,
            'left-1/2 -translate-x-1/2 rotate-90',
            previous ? 'top-0' : 'bottom-0',
            className,
        );
    }
    const reversed = direction === 'rtl';
    return cn(
        base,
        'top-1/2 -translate-y-1/2',
        previous !== reversed ? 'left-0' : 'right-0',
        reversed && 'rotate-180',
        className,
    );
}

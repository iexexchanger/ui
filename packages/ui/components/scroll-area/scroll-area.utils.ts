import type {
    UiScrollAreaDirection,
    UiScrollAreaMetrics,
} from './scroll-area.types';
import { clampNumber } from '../../utils/number';

export {clampNumber as clamp} from '../../utils/number';

/**
 * Initial measurements for an empty scroll area.
 */
export const EMPTY_SCROLL_AREA_METRICS: UiScrollAreaMetrics = {
    clientWidth: 0,
    clientHeight: 0,
    scrollWidth: 0,
    scrollHeight: 0,
    scrollLeft: 0,
    scrollTop: 0,
};

/**
 * Browser model for `scrollLeft` in RTL.
 */
type RtlScrollType = 'negative' | 'positive-descending' | 'positive-ascending';

const rtlScrollTypes = new WeakMap<Document, RtlScrollType>();

/**
 * Normalizes the input to a positive number.
 *
 * @param value New value.
 * @param fallback Fallback for an invalid number.
 * @returns A positive number.
 */
export function normalizePositiveNumber(value: number, fallback: number): number {
    if (!Number.isFinite(value) || value <= 0) {
        return fallback;
    }

    return value;
}

/**
 * Detects the current browser's RTL scrolling model.
 *
 * @param documentRef Document containing the scroll area being measured.
 * @returns The horizontal coordinate model used by this document.
 */
function getRtlScrollType(documentRef: Document): RtlScrollType {
    const cached = rtlScrollTypes.get(documentRef);
    if (cached) {
        return cached;
    }

    const outer = documentRef.createElement('div');
    const inner = documentRef.createElement('div');

    outer.dir = 'rtl';
    outer.style.width = '4px';
    outer.style.height = '1px';
    outer.style.position = 'absolute';
    outer.style.top = '-9999px';
    outer.style.overflow = 'scroll';

    inner.style.width = '8px';
    inner.style.height = '1px';

    outer.appendChild(inner);
    documentRef.body.appendChild(outer);

    let type: RtlScrollType = 'positive-descending';
    if (outer.scrollLeft === 0) {
        outer.scrollLeft = 1;
        type = outer.scrollLeft === 0 ? 'negative' : 'positive-ascending';
    }
    outer.remove();
    rtlScrollTypes.set(documentRef, type);
    return type;
}

/**
 * Returns the normalized `scrollLeft` value.
 *
 * In LTR, 0 is the left edge and the maximum is the right edge.
 *
 * In RTL, 0 is the right edge and the maximum is the left edge.
 *
 * @param element Native scrollable element.
 * @param direction Explicit text direction. A `null` value inherits the parent direction.
 * @returns Normalized `scrollLeft` value.
 */
export function getNormalizedScrollLeft(
    element: HTMLElement,
    direction: UiScrollAreaDirection,
): number {
    const maxScrollLeft = Math.max(0, element.scrollWidth - element.clientWidth);
    if (direction === 'ltr') {
        return clampNumber(element.scrollLeft, 0, maxScrollLeft);
    }
    const type = getRtlScrollType(element.ownerDocument);

    switch (type) {
        case 'negative':
            return clampNumber(-element.scrollLeft, 0, maxScrollLeft);

        case 'positive-descending':
            return clampNumber(maxScrollLeft - element.scrollLeft, 0, maxScrollLeft);

        case 'positive-ascending':
        default:
            return clampNumber(element.scrollLeft, 0, maxScrollLeft);
    }
}

/**
 * Sets the normalized `scrollLeft` value.
 *
 * @param element Native scrollable element.
 * @param direction Explicit text direction. A `null` value inherits the parent direction.
 * @param value Normalized value.
 */
export function setNormalizedScrollLeft(
    element: HTMLElement,
    direction: UiScrollAreaDirection,
    value: number,
): void {
    if (!Number.isFinite(value)) {
        return;
    }
    const maxScrollLeft = Math.max(0, element.scrollWidth - element.clientWidth);
    const nextValue = clampNumber(value, 0, maxScrollLeft);
    if (direction === 'ltr') {
        element.scrollLeft = nextValue;
        return;
    }
    const type = getRtlScrollType(element.ownerDocument);

    switch (type) {
        case 'negative':
            element.scrollLeft = -nextValue;
            return;

        case 'positive-descending':
            element.scrollLeft = maxScrollLeft - nextValue;
            return;

        case 'positive-ascending':
        default:
            element.scrollLeft = nextValue;
            return;
    }
}

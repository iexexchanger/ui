import { constrainConnectedOverlayPosition, getConnectedOverlayCssZoom, getConnectedOverlayViewport, getConnectedOverlayViewportMargin } from './connected-viewport';

describe('Anchored overlay visual viewport', () => {
    let previousViewport: PropertyDescriptor | undefined;

    beforeEach(() => {
        previousViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport');
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800);
    });

    afterEach(() => {
        if (previousViewport) {
            Object.defineProperty(window, 'visualViewport', previousViewport);
        } else {
            Reflect.deleteProperty(window, 'visualViewport');
        }
        vi.restoreAllMocks();
    });

    it('constrains the panel to the area above the keyboard before CDK chooses a side', () => {
        Object.defineProperty(window, 'visualViewport', {
            configurable: true, value: { offsetLeft: 10, offsetTop: 100, width: 390, height: 400, scale: 1 },
        });
        const viewport = getConnectedOverlayViewport(document);
        expect(getConnectedOverlayViewportMargin(viewport, 8)).toEqual({ start: 18, end: 608, top: 108, bottom: 308 });
        expect(constrainConnectedOverlayPosition(
            { left: 240, top: 420, width: 288, height: 200 }, viewport, 8,
        )).toEqual({ x: -136, y: -128 });
    });

    it('preserves pinch-zoom CSS coordinates and the visual viewport offset', () => {
        Object.defineProperty(window, 'visualViewport', {
            configurable: true, value: { offsetLeft: 110, offsetTop: 220, width: 200, height: 300, scale: 2 },
        });
        const viewport = getConnectedOverlayViewport(document);
        expect(viewport).toMatchObject({ left: 110, top: 220, width: 200, height: 300 });
        expect(constrainConnectedOverlayPosition(
            { left: 80, top: 180, width: 160, height: 200 }, viewport, 8,
        )).toEqual({ x: 38, y: 48 });
    });

    it('keeps layout viewport constraints when visualViewport is unavailable', () => {
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined });
        const viewport = getConnectedOverlayViewport(document);
        expect(viewport).toEqual({ left: 0, top: 0, width: 1000, height: 800, layoutWidth: 1000, layoutHeight: 800 });
        expect(getConnectedOverlayViewportMargin(viewport, 8)).toEqual({ start: 8, end: 8, top: 8, bottom: 8 });
        expect(constrainConnectedOverlayPosition(
            { left: 1, top: 100, width: 288, height: 200 }, viewport, 8,
        )).toEqual({ x: 7, y: 0 });
    });

    it('keeps NaN and infinite dimensions out of CDK and CSS', () => {
        Object.defineProperty(window, 'visualViewport', {
            configurable: true, value: { offsetLeft: NaN, offsetTop: -10, width: Infinity, height: NaN },
        });
        expect(getConnectedOverlayViewport(document)).toEqual({
            left: 0, top: 0, width: 1000, height: 800, layoutWidth: 1000, layoutHeight: 800,
        });
    });

    it('uses native CSS zoom without rereading ancestor styles', () => {
        const element = document.createElement('div');
        Object.defineProperty(element, 'currentCSSZoom', { value: 1.25 });
        const styles = vi.spyOn(window, 'getComputedStyle');

        expect(getConnectedOverlayCssZoom(element)).toBe(1.25);
        expect(styles).not.toHaveBeenCalled();
    });

    it.each([undefined, NaN, 0])('multiplies ancestor zoom factors when currentCSSZoom=%s', (nativeZoom) => {
        const parent = document.createElement('div');
        const element = document.createElement('div');
        parent.style.zoom = '0.8';
        element.style.zoom = '125%';
        parent.append(element);
        Object.defineProperty(element, 'currentCSSZoom', { value: nativeZoom });

        expect(getConnectedOverlayCssZoom(element)).toBeCloseTo(1, 8);
    });

    it('keeps invalid CSS zoom values out of dimensions and translation offsets', () => {
        const parent = document.createElement('div');
        const element = document.createElement('div');
        parent.style.zoom = '0';
        element.style.zoom = 'Infinity';
        parent.append(element);
        Object.defineProperty(element, 'currentCSSZoom', { value: NaN });

        expect(getConnectedOverlayCssZoom(element)).toBe(1);
    });
});

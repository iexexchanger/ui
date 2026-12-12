import {buildConnectedOverlayPositions, getConnectedOverlaySide} from './connected-position';

describe('connected overlay position helpers', () => {
    it('builds ordered fallbacks and clamps a negative offset', () => {
        const positions = buildConnectedOverlayPositions('right', 'end', -8);

        expect(positions).toHaveLength(4);
        expect(positions[0]).toMatchObject({
            originX: 'end',
            originY: 'bottom',
            overlayX: 'start',
            overlayY: 'bottom',
            offsetX: 0,
        });
    });

    it('limits fallbacks and detected sides to supported sides', () => {
        const supportedSides = ['top', 'bottom'] as const;
        const positions = buildConnectedOverlayPositions('top', 'start', 4, supportedSides);

        expect(positions).toHaveLength(2);
        expect(getConnectedOverlaySide({
            originX: 'end',
            originY: 'center',
            overlayX: 'start',
            overlayY: 'center',
        }, 'top', supportedSides)).toBe('top');
    });
});

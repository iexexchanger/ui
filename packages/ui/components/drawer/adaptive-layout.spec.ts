import type { PanelSpace } from './adaptive-layout';
import { pickerSnapPoints, resolvePanelLayout } from './adaptive-layout';

const space: PanelSpace = {
    task: 'select',
    width: 768,
    height: 800,
    available: 160,
    search: false,
};

describe('Adaptive control layout', () => {
    it('keeps the default stops when a complete row fits under the header', () => {
        expect(pickerSnapPoints(0)).toEqual([0.3, 0.6, 0.95]);
        expect(pickerSnapPoints(0.3)).toEqual([0.3, 0.6, 0.95]);
    });

    it('raises the lower stops for large text without merging the three positions', () => {
        for (const minimum of [0.42, 0.55, 0.68, 0.8, 0.91, 1.2]) {
            const [collapsed, initial, expanded] = pickerSnapPoints(minimum);
            expect(collapsed).toBeGreaterThanOrEqual(Math.min(minimum, 0.91));
            expect(initial).toBeGreaterThan(collapsed);
            expect(initial).toBeGreaterThanOrEqual(0.6);
            expect(expanded).toBeGreaterThan(initial);
            expect(expanded).toBe(0.95);
        }
    });

    it('keeps a connected panel at both inclusive boundaries', () => {
        expect(resolvePanelLayout(space, {})).toBe('anchored');
        expect(resolvePanelLayout({ ...space, width: 767 }, {})).toBe('drawer');
        expect(resolvePanelLayout({ ...space, available: 159 }, {})).toBe('drawer');
        expect(resolvePanelLayout({ ...space, width: 320 }, { breakpoint: 0 })).toBe('anchored');
    });

    it('allows for the editor and for a complete calendar month', () => {
        expect(resolvePanelLayout({ ...space, search: true, available: 211 }, {})).toBe('drawer');
        expect(resolvePanelLayout({ ...space, search: true, available: 212 }, {})).toBe('anchored');
        expect(resolvePanelLayout({ ...space, task: 'calendar', available: 347 }, {})).toBe(
            'drawer',
        );
        expect(resolvePanelLayout({ ...space, task: 'calendar', available: 348 }, {})).toBe(
            'anchored',
        );
    });

    it('uses the full height for compact search and constrained landscape windows', () => {
        expect(
            resolvePanelLayout({ ...space, task: 'combobox', search: true, width: 390 }, {}),
        ).toBe('fullscreen');
        expect(resolvePanelLayout({ ...space, available: 140, height: 390 }, {})).toBe(
            'fullscreen',
        );
        expect(resolvePanelLayout({ ...space, available: 140, height: 480 }, {})).toBe('drawer');
    });

    it('respects local overrides, then family preferences, then application defaults', () => {
        expect(resolvePanelLayout(space, { presentation: 'fullscreen' })).toBe('fullscreen');
        expect(
            resolvePanelLayout(space, {
                presentation: 'fullscreen',
                families: { select: 'drawer' },
            }),
        ).toBe('drawer');
        expect(
            resolvePanelLayout(
                { ...space, presentation: 'auto' },
                { families: { select: 'drawer' } },
            ),
        ).toBe('anchored');
        expect(
            resolvePanelLayout(
                { ...space, width: 320, presentation: 'anchored' },
                { presentation: 'drawer' },
            ),
        ).toBe('anchored');
    });
});

import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDialogService } from '@ui/components/dialog';

/**
 * Provide programmatic dialog content with an input that opens the onscreen keyboard.
 */
@Component({ template: '<input type="search" aria-label="Поиск" />' })
class SearchDialogContent {}

/**
 * Allow the visual viewport height to change independently of the layout viewport, as in mobile
 * browsers.
 */
class VisualViewportProbe extends EventTarget {
    width = 390;
    height = 844;
    offsetLeft = 0;
    offsetTop = 0;
}

describe('UiDialogService visual viewport', () => {
    let viewport: VisualViewportProbe;
    let previousViewport: PropertyDescriptor | undefined;

    beforeEach(() => {
        previousViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport');
        viewport = new VisualViewportProbe();
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(390);
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(844);
    });

    afterEach(() => {
        if (previousViewport) {
            Object.defineProperty(window, 'visualViewport', previousViewport);
        } else {
            Reflect.deleteProperty(window, 'visualViewport');
        }
        vi.restoreAllMocks();
    });

    it('resizes and offsets the overlay for the keyboard while preserving the search field and its focus', async () => {
        const fixture = TestBed.createComponent(SearchDialogContent);
        await fixture.whenStable();
        const service = TestBed.inject(UiDialogService);
        const config = { id: 'search-dialog', scrollMode: 'content', fitVisualViewport: true, autoFocus: false } as const;
        const ref = service.open(SearchDialogContent, config);
        await fixture.whenStable();

        const panel = document.getElementById('search-dialog-content');
        const layer = panel?.closest<HTMLElement>('.ui-dialog-viewport');
        const search = panel?.querySelector<HTMLInputElement>('input[type="search"]');
        if (!layer || !search) {
            throw new Error('Expected the open dialog overlay and its field in the document.');
        }
        search.focus();
        viewport.height = 312;
        viewport.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        expect(layer.style.getPropertyValue('--ui-dialog-visual-height')).toBe('312px');

        viewport.offsetTop = 92;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        expect(layer.style.getPropertyValue('--ui-dialog-visual-top')).toBe('92px');
        expect(document.activeElement).toBe(search);

        viewport.height = 844;
        viewport.offsetTop = 0;
        viewport.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        expect(layer.style.getPropertyValue('--ui-dialog-visual-height')).toBe('');
        expect(layer.style.getPropertyValue('--ui-dialog-visual-top')).toBe('');

        // Closing between an event and the next render should cancel the queued measurement and
        // ignore subsequent events from the closed dialog.
        viewport.height = 280;
        viewport.dispatchEvent(new Event('resize'));
        ref.dispose();
        viewport.height = 260;
        viewport.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        expect(layer.style.getPropertyValue('--ui-dialog-visual-height')).toBe('');
    });
});

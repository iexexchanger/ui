import { ViewportRuler } from '@angular/cdk/scrolling';
import { computed, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { UiViewportService } from '@ui/core/viewport';

describe('Viewport dimensions', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('notifies subscribers only when viewport dimensions change', () => {
        const changes = new Subject<Event>();
        let width = 1024;
        const ruler = { getViewportSize: () => ({ width, height: 768 }), change: () => changes };
        TestBed.configureTestingModule({ providers: [{ provide: ViewportRuler, useValue: ruler }] });
        const viewport = TestBed.inject(UiViewportService);
        const read = vi.fn(() => viewport.size());
        const layout = computed(read);
        expect(layout()).toEqual({ width: 1024, height: 768 });
        viewport.measure();
        changes.next(new Event('resize'));
        expect(layout()).toEqual({ width: 1024, height: 768 });
        expect(read).toHaveBeenCalledTimes(1);
        width = 640;
        changes.next(new Event('resize'));
        expect(layout()).toEqual({ width: 640, height: 768 });
        expect(read).toHaveBeenCalledTimes(2);
    });

    it('returns zero dimensions on the server without measuring or subscribing to window events', () => {
        const ruler = { getViewportSize: vi.fn(), change: vi.fn() };
        TestBed.configureTestingModule({ providers: [
            { provide: PLATFORM_ID, useValue: 'server' },
            { provide: ViewportRuler, useValue: ruler },
        ] });
        const viewport = TestBed.inject(UiViewportService);
        viewport.measure();
        expect(viewport.size()).toEqual({ width: 0, height: 0 });
        expect(ruler.getViewportSize).not.toHaveBeenCalled();
        expect(ruler.change).not.toHaveBeenCalled();
    });
});

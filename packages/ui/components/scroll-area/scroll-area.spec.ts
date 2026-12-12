import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiScrollAreaComponent,
    UiScrollAreaCornerComponent,
    UiScrollAreaScrollbarComponent,
    UiScrollAreaThumbComponent,
    UiScrollAreaViewportComponent,
    getNormalizedScrollLeft,
    setNormalizedScrollLeft,
} from '@ui/components/scroll-area';
import type { UiScrollAreaDirection, UiScrollAreaType } from '@ui/components/scroll-area';
import { ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Render a scroll area with a conditional horizontal scrollbar. Supply dimensions separately
 * because jsdom does not calculate layout.
 */
@Component({
    imports: [UiScrollAreaComponent, UiScrollAreaCornerComponent, UiScrollAreaScrollbarComponent, UiScrollAreaThumbComponent, UiScrollAreaViewportComponent],
    template: `
        <ui-scroll-area [dir]="direction()" [disabled]="disabled()" [type]="type()" [scrollHideDelay]="hideDelay()">
            <ui-scroll-area-viewport aria-label="История операций"><div>Содержимое</div></ui-scroll-area-viewport>
            <ui-scroll-area-scrollbar><ui-scroll-area-thumb /></ui-scroll-area-scrollbar>
            @if (horizontal()) {
                <ui-scroll-area-scrollbar orientation="horizontal"><ui-scroll-area-thumb /></ui-scroll-area-scrollbar>
            }
            <ui-scroll-area-corner />
        </ui-scroll-area>
    `,
})
class ScrollAreaHost {
    readonly direction = signal<UiScrollAreaDirection>('ltr');
    readonly disabled = signal(false);
    readonly horizontal = signal(true);
    readonly hideDelay = signal(600);
    readonly type = signal<UiScrollAreaType>('auto');
}

/**
 * Set native element geometry while preserving normal events and scrollTop updates.
 */
function dimensions(element: HTMLElement, values: Partial<Record<'clientWidth' | 'clientHeight' | 'scrollWidth' | 'scrollHeight', number>>): void {
    for (const [key, value] of Object.entries(values)) {
        Object.defineProperty(element, key, { configurable: true, value });
    }
}

/**
 * Dispatch a primary pointer event using coordinates for a 100 px scrollbar.
 */
function pointer(target: HTMLElement, type: string, x: number, y: number, button = 0): void {
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, button, clientX: x, clientY: y }));
}

/**
 * Mount both scrollbars with deterministic overflow on each axis.
 */
async function mountScrollArea() {
    const fixture = TestBed.createComponent(ScrollAreaHost);
    await fixture.whenStable();
    const root = fixture.debugElement.query(By.directive(UiScrollAreaComponent)).injector.get(UiScrollAreaComponent);
    const viewport = root.getViewportElement();
    if (!viewport) {
        throw new Error('The scroll area is not registered.');
    }
    dimensions(viewport, { clientWidth: 100, clientHeight: 100, scrollWidth: 1000, scrollHeight: 1000 });
    root.measureNow();
    await fixture.whenStable();
    const bars = fixture.debugElement.queryAll(By.directive(UiScrollAreaScrollbarComponent));
    for (const bar of bars) {
        const element = bar.nativeElement as HTMLElement;
        element.style.padding = '1px';
        element.style.borderWidth = '0';
        vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100));
    }
    return { fixture, root, viewport, bars };
}

beforeEach(() => {
    ResizeObserverProbe.instances.length = 0;
    vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
});

afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('Scroll Area accessibility, coordinates, and cleanup', () => {
    it('gives the scrollable element native focus and an accessible name', async () => {
        const { viewport } = await mountScrollArea();
        viewport.focus();
        expect(document.activeElement).toBe(viewport);
        expect(viewport.getAttribute('data-slot')).toBe('scroll-area-viewport');
        expect(viewport.getAttribute('tabindex')).toBe('0');
        expect(viewport.getAttribute('aria-label')).toBe('История операций');
        expect(viewport.getAttribute('role')).toBe('region');
    });

    it('shows scrollbars on overflow by default without requiring hover', async () => {
        const { root, bars } = await mountScrollArea();
        expect(root.type()).toBe('auto');
        for (const bar of bars) {
            expect((bar.nativeElement as HTMLElement).getAttribute('data-state')).toBe('visible');
        }
    });

    it('shows the corner and gap only when both scrollbars exist', async () => {
        const { fixture, root, bars } = await mountScrollArea();
        expect(root.shouldMountCorner(false)).toBe(true);
        fixture.componentInstance.horizontal.set(false);
        await fixture.whenStable();
        expect(root.hasOverflow('horizontal')).toBe(true);
        expect(root.shouldMountCorner(false)).toBe(false);
        expect((bars[0]!.nativeElement as HTMLElement).style.bottom).toBe('0px');
    });

    it('leaves room for the vertical scrollbar on the left in RTL', async () => {
        const { fixture, bars } = await mountScrollArea();
        fixture.componentInstance.direction.set('rtl');
        await fixture.whenStable();
        const horizontal = bars[1]!.nativeElement as HTMLElement;
        expect(horizontal.style.left).toBe('10px');
        expect(horizontal.style.right).toBe('0px');
    });

    it.each(['ltr', 'rtl'] as const)('reaches opposite boundaries on clicks near the horizontal scrollbar edges in %s', async (direction) => {
        const { fixture, root, bars } = await mountScrollArea();
        fixture.componentInstance.direction.set(direction);
        await fixture.whenStable();
        const horizontal = bars[1]!.nativeElement as HTMLElement;
        const thumb = horizontal.querySelector<HTMLElement>('ui-scroll-area-thumb')!;
        pointer(thumb, 'pointerdown', 10, 0);
        pointer(thumb, 'pointerup', 10, 0);
        const scroll = vi.spyOn(root, 'scrollViewportTo');
        pointer(horizontal, 'pointerdown', 99, 0);
        pointer(horizontal, 'pointerup', 99, 0);
        expect(scroll.mock.calls[0]?.[1]).toBe(direction === 'rtl' ? 0 : 900);
        scroll.mockClear();
        pointer(horizontal, 'pointerdown', 1, 0);
        pointer(horizontal, 'pointerup', 1, 0);
        expect(scroll.mock.calls[0]?.[1]).toBe(direction === 'rtl' ? 900 : 0);
    });

    it('accounts for padding while dragging and stops at the end', async () => {
        const { root, viewport, bars } = await mountScrollArea();
        const bar = bars[0]!.injector.get(UiScrollAreaScrollbarComponent);
        const thumb = (bars[0]!.nativeElement as HTMLElement).querySelector<HTMLElement>('ui-scroll-area-thumb')!;
        pointer(thumb, 'pointerdown', 0, 0);
        expect(bar.getThumbSize()).toBe(18);
        const scroll = vi.spyOn(root, 'scrollViewportTo');
        pointer(thumb, 'pointermove', 0, 80);
        expect(scroll).toHaveBeenCalledOnce();
        expect(viewport.scrollTop).toBe(900);
        root.measureNow();
        expect(bar.getThumbTransform()).toBe('translate3d(0, 80px, 0)');
        pointer(thumb, 'pointerup', 0, 80);
    });

    it('uses the new track length for a click between resize and the observer frame', async () => {
        const { fixture, viewport, bars } = await mountScrollArea();
        const track: HTMLElement = bars[0].nativeElement;
        const thumb = track.querySelector<HTMLElement>('ui-scroll-area-thumb');
        if (!thumb) throw new Error('Missing scrollbar thumb.');
        pointer(thumb, 'pointerdown', 0, 0);
        pointer(thumb, 'pointerup', 0, 0);
        await fixture.whenStable();
        vi.mocked(track.getBoundingClientRect).mockReturnValue(new DOMRect(0, 0, 100, 200));

        pointer(track, 'pointerdown', 0, 100);
        await fixture.whenStable();
        expect(viewport.scrollTop).toBeCloseTo(450);
        pointer(track, 'pointermove', 0, 279);
        pointer(track, 'pointerup', 0, 279);
        await fixture.whenStable();
        expect(viewport.scrollTop).toBe(900);
    });

    it('ignores right-clicks and releases capture when disabled mid-gesture', async () => {
        const { fixture, root, bars } = await mountScrollArea();
        const thumb = (bars[0]!.nativeElement as HTMLElement).querySelector<HTMLElement>('ui-scroll-area-thumb')!;
        const capture = vi.fn();
        const release = vi.fn();
        Object.defineProperties(thumb, {
            setPointerCapture: { configurable: true, value: capture },
            hasPointerCapture: { configurable: true, value: () => true },
            releasePointerCapture: { configurable: true, value: release },
        });
        pointer(thumb, 'pointerdown', 0, 0, 2);
        expect(capture).not.toHaveBeenCalled();
        pointer(thumb, 'pointerdown', 0, 0);
        expect(capture).toHaveBeenCalledWith(7);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(release).toHaveBeenCalledWith(7);
        expect(root.getVisibilityState('vertical')).toBe('hidden');
    });

    it('ignores movement from a second pointer during an active drag', async () => {
        const { root, bars } = await mountScrollArea();
        const bar = bars[0]!.nativeElement as HTMLElement;
        const thumb = bar.querySelector<HTMLElement>('ui-scroll-area-thumb')!;
        pointer(thumb, 'pointerdown', 0, 0);
        const scroll = vi.spyOn(root, 'scrollViewportTo');
        bar.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, cancelable: true, pointerId: 8, button: 0, clientY: 90,
        }));
        expect(scroll).not.toHaveBeenCalled();
        pointer(thumb, 'pointerup', 0, 0);
    });

    it('leaves the metrics signal unchanged for identical geometry', async () => {
        const { root } = await mountScrollArea();
        const before = root.metrics();
        root.measureNow();
        expect(root.metrics()).toBe(before);
    });

    it('scrolls the area on wheel input over the vertical scrollbar while preserving zoom', async () => {
        const { root, viewport, bars } = await mountScrollArea();
        const bar = bars[0]!.nativeElement as HTMLElement;
        const move = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 });
        bar.dispatchEvent(move);
        expect(viewport.scrollTop).toBe(40);
        expect(move.defaultPrevented).toBe(true);

        const zoom = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40, ctrlKey: true });
        bar.dispatchEvent(zoom);
        expect(zoom.defaultPrevented).toBe(false);
        expect(viewport.scrollTop).toBe(40);

        root.scrollViewportTo('vertical', 900);
        const edge = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 });
        bar.dispatchEvent(edge);
        expect(edge.defaultPrevented).toBe(false);
        expect(viewport.scrollTop).toBe(900);
    });

    it.each(['ltr', 'rtl'] as const)('respects %s direction on wheel input over the horizontal scrollbar', async (direction) => {
        const { fixture, viewport, bars } = await mountScrollArea();
        fixture.componentInstance.direction.set(direction);
        await fixture.whenStable();
        const bar = bars[1]!.nativeElement as HTMLElement;
        const event = new WheelEvent('wheel', {
            bubbles: true,
            cancelable: true,
            deltaX: direction === 'rtl' ? -40 : 40,
        });
        bar.dispatchEvent(event);
        expect(getNormalizedScrollLeft(viewport, direction)).toBe(40);
        expect(event.defaultPrevented).toBe(true);
    });

    it('converts wheel deltas in lines and pages to pixels', async () => {
        const { viewport, bars } = await mountScrollArea();
        const bar = bars[0]!.nativeElement as HTMLElement;
        viewport.style.lineHeight = '20px';
        bar.dispatchEvent(new WheelEvent('wheel', {
            bubbles: true, cancelable: true, deltaY: 2, deltaMode: WheelEvent.DOM_DELTA_LINE,
        }));
        expect(viewport.scrollTop).toBe(40);
        bar.dispatchEvent(new WheelEvent('wheel', {
            bubbles: true, cancelable: true, deltaY: 1, deltaMode: WheelEvent.DOM_DELTA_PAGE,
        }));
        expect(viewport.scrollTop).toBe(140);
    });

    it('ends scrolling immediately at zero delay without waiting 600 ms', async () => {
        const { fixture, root, viewport } = await mountScrollArea();
        fixture.componentInstance.hideDelay.set(0);
        fixture.componentInstance.type.set('scroll');
        await fixture.whenStable();
        expect(root.getVisibilityState('vertical')).toBe('hidden');
        vi.useFakeTimers();
        try {
            viewport.dispatchEvent(new Event('scroll'));
            expect(root.getVisibilityState('vertical')).toBe('visible');
            await vi.advanceTimersByTimeAsync(0);
            expect(root.getVisibilityState('vertical')).toBe('hidden');
        } finally {
            vi.useRealTimers();
        }
    });

    it('keeps the scrollbar visible under the pointer after thumb release in scroll mode', async () => {
        const { fixture, bars } = await mountScrollArea();
        const track: HTMLElement = bars[0].nativeElement;
        const thumb = track.querySelector<HTMLElement>('ui-scroll-area-thumb');
        if (!thumb) throw new Error('Missing scrollbar thumb.');
        pointer(track, 'pointerenter', 0, 10);
        fixture.componentInstance.type.set('scroll');
        await fixture.whenStable();
        expect(track.dataset['state']).toBe('visible');

        pointer(thumb, 'pointerdown', 0, 10);
        pointer(thumb, 'pointerup', 0, 10);
        await fixture.whenStable();
        expect(track.dataset['state']).toBe('visible');

        pointer(track, 'pointerleave', 0, 10);
        await fixture.whenStable();
        expect(track.dataset['state']).toBe('hidden');
    });

    it('removes nonpassive wheel listeners when scrollbars disappear', async () => {
        const add = vi.spyOn(HTMLElement.prototype, 'addEventListener');
        const { fixture, bars } = await mountScrollArea();
        const registrations = bars.map((bar) => {
            const target = bar.nativeElement as HTMLElement;
            const call = add.mock.calls.find((args, index) => args[0] === 'wheel' && add.mock.contexts[index] === target);
            expect(call).toBeDefined();
            return { remove: vi.spyOn(target, 'removeEventListener'), listener: call?.[1] };
        });
        fixture.destroy();
        for (const registration of registrations) {
            expect(registration.remove).toHaveBeenCalledWith('wheel', registration.listener);
        }
    });

    it('clamps offsets and ignores nonnumeric input', async () => {
        const { root, viewport } = await mountScrollArea();
        root.scrollViewportTo('vertical', 10000);
        expect(viewport.scrollTop).toBe(900);
        root.scrollViewportTo('vertical', Number.NaN);
        expect(viewport.scrollTop).toBe(900);
        setNormalizedScrollLeft(viewport, 'ltr', -50);
        expect(viewport.scrollLeft).toBe(0);
        viewport.scrollLeft = 1100;
        expect(getNormalizedScrollLeft(viewport, 'ltr')).toBe(900);
    });

    it('releases the scroll area and all observed nodes on destroy', async () => {
        const { fixture, root, viewport } = await mountScrollArea();
        viewport.dispatchEvent(new Event('scroll'));
        fixture.destroy();
        expect(root.getViewportElement()).toBeNull();
        expect(ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0)).toBe(true);
        const raf = vi.spyOn(window, 'requestAnimationFrame');
        root.requestMeasure();
        expect(raf).not.toHaveBeenCalled();
    });
});

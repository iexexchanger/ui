import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createUiSdkResize, type UiSdkBox } from '@ui/integrations/ui-sdk/resize';
import { uiSdkSpatialTarget } from '@ui/integrations/ui-sdk/spatial';

/**
 * Exercises pointer and keyboard resizing. Angular owns the size and can reject proposed changes.
 */
@Component({
    template: `
        <button
            type="button"
            dir="rtl"
            aria-label="Правая граница"
            #edge
            (keydown)="resize.keydown($event, 'e')"
            (pointerdown)="resize.pointerdown(edge, $event, 'e')"
        >
            {{ resize.box().width }}
        </button>
    `,
})
class GeometryHost {
    readonly model = signal<UiSdkBox>({ x: 0, y: 0, width: 100, height: 60 });
    readonly locked = signal(false);
    readonly cancel = signal(false);
    readonly changes: string[] = [];
    readonly resize = createUiSdkResize({
        box: this.model,
        disabled: this.locked,
        min: () => ({ width: 80, height: 40 }),
        max: () => ({ width: 120, height: 80 }),
        step: () => 5,
        label: () => 'Рамка',
        /**
         * Commits each accepted size with one signal update.
         */
        change: (box, reason) => {
            if (this.cancel()) return false;
            this.changes.push(reason);
            this.model.set(box);
            return true;
        },
    });
}

/**
 * Dispatches DOM events for a single primary pointer.
 * @param edge Handle that moves the edge.
 * @param type Gesture phase.
 * @param x Horizontal position in CSS pixels.
 */
function pointer(edge: HTMLElement, type: string, x: number): void {
    edge.dispatchEvent(
        new PointerEvent(type, {
            pointerId: 4,
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
            clientX: x,
            clientY: 30,
            isPrimary: true,
            bubbles: true,
            cancelable: true,
        }),
    );
}

describe('Optional SDK interactions for custom surfaces', () => {
    afterEach(() => {
        vi.useRealTimers();
        TestBed.resetTestingModule();
    });

    it('uses rendered coordinates without moving focus or intercepting IME input', () => {
        const start = { left: 30, top: 10, right: 50, bottom: 30 };
        const left = { left: 0, top: 10, right: 20, bottom: 30 };
        const candidates = [
            { key: 'far', rect: { ...left, left: -50, right: -30 } },
            { key: 'disabled', rect: { ...left, left: 6, right: 26 }, disabled: true },
            { key: 'left', rect: left },
        ];
        const move = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true });
        expect(uiSdkSpatialTarget(move, start, candidates)).toBe('left');
        expect(move.defaultPrevented).toBe(false);
        move.preventDefault();
        expect(uiSdkSpatialTarget(move, start, candidates)).toBeUndefined();
        const ime = new KeyboardEvent('keydown', { key: 'ArrowLeft', isComposing: true });
        expect(uiSdkSpatialTarget(ime, start, candidates)).toBeUndefined();
        const shortcut = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true });
        expect(uiSdkSpatialTarget(shortcut, start, candidates)).toBeUndefined();
    });

    it('applies keyboard steps and constraints to the current Angular model and honors cancellation', async () => {
        const fixture = TestBed.createComponent(GeometryHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const edge: HTMLButtonElement = fixture.nativeElement.querySelector('button');
        edge.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
        await fixture.whenStable();
        expect(host.model().width).toBe(105);
        expect(host.changes).toEqual(['resize-key']);
        expect(edge.textContent?.trim()).toBe('105');
        expect(host.resize.resizeBy('se', 100, 100)).toBe(true);
        await fixture.whenStable();
        expect(host.model()).toEqual({ x: 0, y: 0, width: 120, height: 80 });
        host.cancel.set(true);
        expect(host.resize.resizeBy('e', -10, 0)).toBe(false);
        host.locked.set(true);
        host.cancel.set(false);
        expect(host.resize.resizeBy('e', -10, 0)).toBe(false);
        host.locked.set(false);
        host.model.set({ x: 0, y: 0, width: 90, height: 70 });
        await fixture.whenStable();
        expect(edge.textContent?.trim()).toBe('90');
        expect(host.changes).toEqual(['resize-key', 'imperative']);
    });

    it('moves the entire box and respects a disabled native handle for both input methods', async () => {
        const fixture = TestBed.createComponent(GeometryHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const edge: HTMLButtonElement = fixture.nativeElement.querySelector('button');
        expect(host.resize.resizeBy('move', 15, 10)).toBe(true);
        await fixture.whenStable();
        const moved = { x: 15, y: 10, width: 100, height: 60 };
        expect(host.model()).toEqual(moved);
        edge.setAttribute('aria-disabled', 'true');
        edge.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
        pointer(edge, 'pointerdown', 115);
        pointer(edge, 'pointerup', 120);
        await fixture.whenStable();
        expect(host.model()).toEqual(moved);
        expect(host.changes).toEqual(['imperative']);
    });

    it('cancels a gesture on Escape, commits on release, and removes handlers on destroy', async () => {
        const fixture = TestBed.createComponent(GeometryHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const edge: HTMLButtonElement = fixture.nativeElement.querySelector('button');
        vi.useFakeTimers();
        pointer(edge, 'pointerdown', 100);
        pointer(edge, 'pointermove', 116);
        await vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        expect(host.resize.box().width).toBeGreaterThan(100);
        expect(host.model().width).toBe(100);
        edge.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await vi.runAllTimersAsync();
        await fixture.whenStable();
        expect(host.resize.box().width).toBe(100);
        expect(host.changes).toEqual([]);
        pointer(edge, 'pointerdown', 100);
        pointer(edge, 'pointermove', 118);
        pointer(edge, 'pointerup', 118);
        await vi.runAllTimersAsync();
        await fixture.whenStable();
        expect(host.model().width).toBe(120);
        expect(host.changes).toEqual(['drag']);
        pointer(edge, 'pointerdown', 120);
        pointer(edge, 'pointermove', 85);
        fixture.destroy();
        pointer(edge, 'pointerup', 85);
        await vi.runAllTimersAsync();
        expect(host.changes).toEqual(['drag']);
        expect(host.resize.resizeBy('move', 5, 5)).toBe(false);
    });

    it('shows the initial dimensions during SSR and rejects imperative changes', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
        });
        const fixture = TestBed.createComponent(GeometryHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        expect(host.resize.box()).toEqual(host.model());
        expect(host.resize.resizeBy('e', 10, 0)).toBe(false);
        expect(host.changes).toEqual([]);
    });
});

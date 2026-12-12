import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDrawerComponent,
    UiDrawerTriggerDirective,
    UiDrawerChangeEvent,
    UiDrawerContentComponent,
    UiDrawerTitleComponent,
} from '@ui/components/drawer';
import { UiDrawerController } from '@ui/components/drawer/drawer-controller';
import type { UiDrawerControllerOptions, UiDrawerElements } from '@ui/components/drawer/drawer-controller';
import { UiDrawerGesture } from '@ui/components/drawer/drawer-gesture';
import { observeDomListeners, ResizeObserverProbe } from '../../../../tools/testing/dom-resources';
import { acquireDrawerDocumentBackdrop, isolateDrawerBackground } from '@ui/components/drawer/drawer-dom';
import {
    chooseDrawerSnapPoint,
    drawerSnapHeight,
    resolveDrawerSnapPoints,
} from '@ui/components/drawer/drawer-math';

/**
 * Create a minimal DOM for controller lifecycle tests. Supply dimensions explicitly because jsdom
 * does not perform CSS layout.
 *
 * @returns Portal nodes added to the current document.
 */
function createElements(): UiDrawerElements {
    const host = document.createElement('div');
    const viewport = document.createElement('div');
    const popup = document.createElement('div');
    const content = document.createElement('div');
    const backdrop = document.createElement('div');
    popup.tabIndex = -1;
    popup.style.transitionProperty = 'transform';
    popup.style.transitionDuration = '0.45s';
    popup.style.transitionDelay = '0s';
    Object.defineProperties(popup, {
        offsetHeight: { value: 400, configurable: true },
        offsetWidth: { value: 300 },
    });
    popup.appendChild(content);
    viewport.appendChild(popup);
    host.append(backdrop, viewport);
    document.body.appendChild(host);
    return { host, viewport, popup, content, backdrop };
}

/**
 * Build modal panel options for a single test. Return a fresh object on every call to avoid sharing
 * mutable state.
 *
 * @param overrides Options relevant to this scenario.
 * @returns A complete, strongly typed snapshot of the options.
 */
function createOptions(overrides: Partial<UiDrawerControllerOptions> = {}): UiDrawerControllerOptions {
    return {
        open: true,
        direction: 'down',
        variant: 'inset',
        modal: true,
        pointerDismissal: true,
        escapeDismissal: true,
        lockScroll: true,
        swipe: true,
        closeThreshold: 0.5,
        snapPoints: [],
        snapPoint: null,
        sequential: false,
        initialFocus: undefined,
        finalFocus: undefined,
        trigger: null,
        restoreFocus: true,
        keepMounted: false,
        ...overrides,
    };
}

/**
 * Simulate the primary pointer without relying on PointerEvent support in jsdom. Keep native
 * MouseEvent coordinates and cancellation behavior.
 *
 * @param target Event target.
 * @param type Press, move, release, or cancellation phase.
 * @param y Vertical position in pixels.
 * @param timeStamp Optional timestamp for deterministic gesture velocity calculations.
 */
function pointer(target: EventTarget, type: string, y: number, timeStamp?: number): void {
    const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: 20,
        clientY: y,
        button: 0,
    });
    Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: 'mouse' },
        isPrimary: { value: true },
    });
    if (timeStamp !== undefined) {
        Object.defineProperty(event, 'timeStamp', { value: timeStamp });
    }
    target.dispatchEvent(event);
}

/**
 * Simulate a single tracked finger where the Touch constructor is unavailable. Clear the active
 * touch list at the end and dispatch a native event to test browser scrolling.
 *
 * @param target Touch event target.
 * @param type Start, move, end, or system cancellation phase.
 * @param y Vertical finger position in pixels.
 * @returns The dispatched event with its actual defaultPrevented state.
 */
function touch(target: EventTarget, type: string, y: number): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    const point = { identifier: 1, clientX: 20, clientY: y };
    const touches = type === 'touchend' || type === 'touchcancel' ? [] : [point];
    Object.defineProperties(event, {
        touches: { value: touches },
        changedTouches: { value: [point] },
    });
    target.dispatchEvent(event);
    return event;
}

describe('Drawer transitions, focus, and nesting', () => {
    const controllers: UiDrawerController[] = [];
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        for (const controller of controllers.splice(0).reverse()) {
            controller.destroy();
        }
        document.body.replaceChildren();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        ResizeObserverProbe.instances.length = 0;
        vi.useRealTimers();
    });

    /**
     * Create a controller and observe its public events. Track it in an array for cleanup even if
     * an assertion fails.
     *
     * @param options Options for the current scenario.
     * @param parent Optional parent for testing stacked panels.
     * @returns The controller, its DOM, and captured notifications.
     */
    function mount(options = createOptions(), parent: UiDrawerController | null = null) {
        const elements = createElements();
        const complete = vi.fn<(open: boolean) => void>();
        const unmount = vi.fn<() => void>();
        const close = vi.fn<() => boolean>(() => true);
        const prepareSnap = vi.fn<() => (() => void) | null>(() => vi.fn());
        const controller = new UiDrawerController(
            elements,
            options,
            { complete, unmount, close, prepareSnap },
            parent,
        );
        controllers.push(controller);
        vi.advanceTimersByTime(600);
        return { elements, controller, complete, unmount, close, prepareSnap };
    }

    it('opens in a distinct transition and reports completion once', () => {
        const state = mount();
        expect(state.elements.popup.hasAttribute('data-starting-style')).toBe(false);
        expect(document.activeElement).toBe(state.elements.popup);
        expect(state.complete.mock.calls).toEqual([[true]]);
        expect(document.documentElement.style.overflow).toBe('hidden');
    });

    it.each(['opening', 'open', 'swiping', 'closing'] as const)(
        'releases listeners, observers, and pending work when destroyed during %s',
        (phase) => {
            vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
            const documentListeners = observeDomListeners(document, [
                'pointerdown', 'pointermove', 'pointerup', 'pointercancel',
                'touchmove', 'touchend', 'touchcancel', 'mousedown', 'click', 'keydown', 'focusin',
            ]);
            const windowListeners = observeDomListeners(window, ['resize']);
            try {
                const elements = createElements();
                const options = createOptions();
                const complete = vi.fn();
                const unmount = vi.fn();
                const controller = new UiDrawerController(elements, options, {
                    complete,
                    unmount,
                    close: () => true,
                    prepareSnap: () => null,
                });
                controllers.push(controller);
                if (phase !== 'opening') {
                    vi.advanceTimersByTime(600);
                }
                if (phase === 'swiping') {
                    pointer(elements.popup, 'pointerdown', 0);
                    pointer(document, 'pointermove', 80);
                    expect(elements.popup.hasAttribute('data-swiping')).toBe(true);
                }
                if (phase === 'closing') {
                    controller.update({ ...options, open: false });
                }
                const completedBeforeDestroy = complete.mock.calls.length;
                controller.destroy();
                controller.destroy();

                expect(documentListeners.remaining()).toEqual([]);
                expect(windowListeners.remaining()).toEqual([]);
                expect(ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0)).toBe(true);
                expect(vi.getTimerCount()).toBe(0);
                expect(document.documentElement.style.overflow).not.toBe('hidden');
                vi.advanceTimersByTime(2000);
                expect(complete).toHaveBeenCalledTimes(completedBeforeDestroy);
                expect(unmount).not.toHaveBeenCalled();
            } finally {
                documentListeners.restore();
                windowListeners.restore();
            }
        },
    );

    it('retains the DOM through the closing transition and then unlocks scrolling', () => {
        const options = createOptions();
        const state = mount(options);
        state.controller.update({ ...options, open: false });
        expect(state.elements.viewport.hidden).toBe(false);
        expect(state.unmount).not.toHaveBeenCalled();
        vi.advanceTimersByTime(600);
        expect(state.elements.viewport.hidden).toBe(true);
        expect(state.elements.backdrop?.hidden).toBe(true);
        expect(state.unmount).toHaveBeenCalledOnce();
        expect(document.body.style.overflow).toBe('');
    });

    it('ignores stale close timers after reopening', () => {
        const options = createOptions();
        const state = mount(options);
        state.controller.update({ ...options, open: false });
        vi.advanceTimersByTime(100);
        state.controller.update(options);
        vi.advanceTimersByTime(1000);
        expect(state.unmount).not.toHaveBeenCalled();
        expect(state.elements.viewport.hidden).toBe(false);
        expect(state.elements.popup.hasAttribute('data-open')).toBe(true);
        expect(state.complete.mock.calls).toEqual([[true], [true]]);
    });

    it('hides the retained portal and restores focus after the transition', () => {
        const trigger = document.createElement('button');
        document.body.appendChild(trigger);
        const options = createOptions({ keepMounted: true, trigger });
        const state = mount(options);
        state.controller.update({ ...options, open: false });
        expect(document.activeElement).toBe(state.elements.popup);
        vi.advanceTimersByTime(600);
        expect(document.activeElement).toBe(trigger);
        expect(state.elements.popup.inert).toBe(true);
        expect(state.elements.viewport.hidden).toBe(true);
        expect(state.unmount).not.toHaveBeenCalled();
        state.controller.update(options);
        vi.advanceTimersByTime(600);
        expect(state.elements.popup.inert).toBe(false);
        expect(state.elements.viewport.hidden).toBe(false);
    });

    it.each([false, 'trap-focus'] as const)('%s mode leaves the background and page interactive', (modal) => {
        const state = mount(createOptions({ modal }));
        expect(document.body.style.overflow).toBe('');
        expect(state.elements.backdrop?.hidden).toBe(true);
    });

    it('restores parent geometry when the child starts closing', () => {
        const parent = mount();
        const childOptions = createOptions();
        const child = mount(childOptions, parent.controller);
        expect(parent.elements.popup.style.getPropertyValue('--nested-drawers')).toBe('1');
        child.controller.update({ ...childOptions, open: false });
        expect(parent.elements.popup.style.getPropertyValue('--nested-drawers')).toBe('0');
        expect(parent.elements.content.inert).toBe(true);
        vi.advanceTimersByTime(600);
        expect(parent.elements.content.inert).toBe(false);
        expect(document.documentElement.style.overflow).toBe('hidden');
    });

    it('shares a single backdrop and preserves the height of four nested panels', () => {
        const first = mount();
        const second = mount(createOptions(), first.controller);
        const third = mount(createOptions(), second.controller);
        const fourth = mount(createOptions(), third.controller);
        expect(first.elements.backdrop?.hidden).toBe(false);
        for (const nested of [second, third, fourth]) {
            expect(nested.elements.backdrop?.hidden).toBe(true);
        }
        expect(first.elements.popup.style.getPropertyValue('--nested-drawers')).toBe('3');
        expect(first.elements.popup.style.getPropertyValue('--drawer-height')).toBe('400px');
        fourth.controller.update(createOptions({ open: false }));
        expect(first.elements.popup.style.getPropertyValue('--nested-drawers')).toBe('2');
        expect(third.elements.popup.style.getPropertyValue('--drawer-height')).toBe('');
        expect(third.elements.content.inert).toBe(true);
        vi.advanceTimersByTime(600);
        expect(third.elements.content.inert).toBe(false);
    });

    it.each([true, false, 'trap-focus'] as const)(
        'releases the retained child branch with modal=%s before closing finishes',
        (modal) => {
            const parentOptions = createOptions({ open: false, keepMounted: true });
            const childOptions = createOptions({ open: false, keepMounted: true, modal });
            const parent = mount(parentOptions);
            const child = mount(childOptions, parent.controller);
            parent.controller.update({ ...parentOptions, open: true });
            vi.advanceTimersByTime(600);
            expect(child.elements.host.inert).toBe(true);

            child.controller.update({ ...childOptions, open: true });
            vi.advanceTimersByTime(600);
            expect(child.elements.host.inert).not.toBe(true);
            expect(child.elements.host.getAttribute('aria-hidden')).toBeNull();
            expect(parent.elements.host.inert).toBe(true);
            expect(document.documentElement.style.overflow).toBe('hidden');

            child.controller.update(childOptions);
            expect(child.elements.host.inert).not.toBe(true);
            expect(parent.elements.host.inert).toBe(true);
            vi.advanceTimersByTime(600);
            expect(parent.elements.host.inert).not.toBe(true);
            expect(parent.elements.content.inert).toBe(false);
            expect(child.elements.host.inert).toBe(true);
            expect(document.documentElement.style.overflow).toBe('hidden');
        },
    );

    it('switches isolation between retained sibling panels and restores consumer attributes', () => {
        const background = document.createElement('main');
        const alreadyHidden = document.createElement('aside');
        background.setAttribute('aria-hidden', 'false');
        background.inert = false;
        alreadyHidden.setAttribute('aria-hidden', 'true');
        alreadyHidden.inert = true;
        document.body.append(background, alreadyHidden);
        const options = createOptions({ open: false, keepMounted: true });
        const first = mount(options);
        const second = mount(options);

        first.controller.update({ ...options, open: true });
        vi.advanceTimersByTime(600);
        second.controller.update({ ...options, open: true });
        vi.advanceTimersByTime(600);
        expect(first.elements.host.inert).toBe(true);
        expect(second.elements.host.inert).not.toBe(true);
        expect(background.inert).toBe(true);
        second.controller.update(options);
        vi.advanceTimersByTime(600);
        expect(first.elements.host.inert).not.toBe(true);
        expect(background.inert).toBe(true);

        first.controller.update(options);
        vi.advanceTimersByTime(600);
        expect(background.inert).toBe(false);
        expect(background.getAttribute('aria-hidden')).toBe('false');
        expect(alreadyHidden.inert).toBe(true);
        expect(alreadyHidden.getAttribute('aria-hidden')).toBe('true');
    });

    it('leaves normal height unconstrained and sets expanded only at snap point 1', () => {
        const options = createOptions({ snapPoints: ['100px', '400px', 1], snapPoint: '400px' });
        const state = mount(options);
        expect(state.elements.popup.style.getPropertyValue('--drawer-height')).toBe('');
        expect(state.elements.popup.hasAttribute('data-expanded')).toBe(false);
        state.controller.update({ ...options, snapPoint: 1 });
        expect(state.elements.popup.hasAttribute('data-expanded')).toBe(true);
        state.controller.update({ ...options, open: false });
        expect(state.elements.popup.style.getPropertyValue('--drawer-height')).toBe('400px');
    });

    it('recalculates the parent\'s intrinsic height when an open stack changes sides', () => {
        const parent = mount();
        mount(createOptions(), parent.controller);
        Object.defineProperty(parent.elements.popup, 'offsetHeight', {
            get: () =>
                parent.elements.popup.hasAttribute('data-nested-drawer-open') ||
                parent.elements.popup.style.transitionProperty !== 'none'
                    ? 400
                    : 700,
            configurable: true,
        });
        parent.controller.update(createOptions({ direction: 'right' }));
        expect(parent.elements.popup.style.getPropertyValue('--drawer-height')).toBe('700px');
        expect(parent.elements.popup.hasAttribute('data-nested-drawer-open')).toBe(true);
        expect(parent.elements.content.inert).toBe(true);
        expect(parent.elements.popup.style.transitionProperty).toBe('transform');
    });

    it('routes Escape only to the top panel', () => {
        const parent = mount();
        const child = mount(createOptions(), parent.controller);
        document.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        expect(child.close).toHaveBeenCalledOnce();
        expect(parent.close).not.toHaveBeenCalled();
    });

    it('returns the panel to its starting position without closing on system cancellation', () => {
        const state = mount();
        pointer(state.elements.content, 'pointerdown', 30);
        pointer(document, 'pointermove', 300);
        vi.advanceTimersByTime(20);
        pointer(document, 'pointercancel', 300);
        expect(state.close).not.toHaveBeenCalled();
        expect(state.elements.popup.hasAttribute('data-swiping')).toBe(false);
        expect(state.elements.popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('0px');
    });

    it('moves Content on touch and restores the open position on system cancellation', () => {
        const state = mount();
        state.elements.content.setAttribute('data-base-ui-drawer-content', '');
        touch(state.elements.content, 'touchstart', 30);
        const move = touch(document, 'touchmove', 150);
        vi.advanceTimersByTime(20);
        expect(move.defaultPrevented).toBe(true);
        expect(state.elements.popup.hasAttribute('data-swiping')).toBe(true);
        touch(document, 'touchcancel', 150);
        expect(state.close).not.toHaveBeenCalled();
        expect(state.elements.popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('0px');
    });

    it('lets scrollable content handle touch movement', () => {
        const state = mount();
        state.elements.content.style.overflowY = 'auto';
        Object.defineProperties(state.elements.content, {
            clientHeight: { value: 100 },
            scrollHeight: { value: 500 },
        });
        state.elements.content.scrollTop = 100;
        touch(state.elements.content, 'touchstart', 30);
        const move = touch(document, 'touchmove', 150);
        expect(move.defaultPrevented).toBe(false);
        expect(state.elements.popup.hasAttribute('data-swiping')).toBe(false);
        touch(document, 'touchend', 150);
        expect(state.close).not.toHaveBeenCalled();
    });

    it.each(['data-base-ui-swipe-ignore', 'data-drawer-no-swipe'])(
        'ignores touches in regions marked with %s',
        (attribute) => {
            const state = mount();
            state.elements.content.setAttribute(attribute, '');
            touch(state.elements.content, 'touchstart', 30);
            touch(document, 'touchmove', 350);
            touch(document, 'touchend', 350);
            expect(state.close).not.toHaveBeenCalled();
            expect(state.elements.popup.hasAttribute('data-swiping')).toBe(false);
        },
    );

    it('preserves text selected by long press after touchstart', () => {
        const state = mount();
        state.elements.content.textContent = 'Текст для выделения';
        touch(state.elements.content, 'touchstart', 30);
        const selection = document.getSelection();
        const range = document.createRange();
        range.selectNodeContents(state.elements.content);
        selection?.removeAllRanges();
        selection?.addRange(range);
        try {
            expect(selection?.isCollapsed).toBe(false);
            const move = touch(document, 'touchmove', 150);
            expect(move.defaultPrevented).toBe(false);
            expect(state.elements.popup.hasAttribute('data-swiping')).toBe(false);
            expect(state.close).not.toHaveBeenCalled();
        } finally {
            selection?.removeAllRanges();
        }
    });

    it('keeps the current snap point instead of committing null when swipe dismissal is canceled', () => {
        const state = mount(createOptions({ snapPoints: ['100px', '400px'], snapPoint: '100px' }));
        const commit = vi.fn();
        state.prepareSnap.mockReturnValue(commit);
        state.close.mockReturnValue(false);
        pointer(state.elements.content, 'pointerdown', 20);
        pointer(document, 'pointermove', 300);
        pointer(document, 'pointerup', 300);
        expect(state.close).toHaveBeenCalledOnce();
        expect(commit).not.toHaveBeenCalled();
        expect(state.elements.popup.hasAttribute('data-open')).toBe(true);
    });

    it('keeps a drawer with snap points open when the gesture reverses just before release', () => {
        const state = mount(createOptions({ snapPoints: ['100px', '300px', 1], snapPoint: '100px' }));
        pointer(state.elements.popup, 'pointerdown', 500, 0);
        pointer(document, 'pointermove', 350, 200);
        pointer(document, 'pointermove', 370, 220);
        pointer(document, 'pointerup', 370, 230);

        expect(state.close).not.toHaveBeenCalled();
        expect(state.prepareSnap).toHaveBeenCalledWith(1, expect.any(MouseEvent));
        expect(state.elements.popup.hasAttribute('data-ending-style')).toBe(false);
    });

    it('finishes closing synchronously when the duration is zero', () => {
        const options = createOptions();
        const state = mount(options);
        state.elements.popup.style.transitionDuration = '0s';
        state.controller.update({ ...options, open: false });
        expect(state.unmount).toHaveBeenCalledOnce();
        expect(state.elements.viewport.hidden).toBe(true);
    });
});

describe('Drawer snap points and isolation', () => {
    it('keeps body positioning until the last absolute backdrop is removed', () => {
        const previousPosition = document.body.style.position;
        document.body.style.position = 'static';
        const first = acquireDrawerDocumentBackdrop(document);
        const second = acquireDrawerDocumentBackdrop(document);
        try {
            expect(document.body.style.position).toBe('relative');
            first();
            first();
            expect(document.body.style.position).toBe('relative');
            second();
            expect(document.body.style.position).toBe('static');
        } finally {
            first();
            second();
            document.body.style.position = previousPosition;
        }
    });

    it('preserves body positioning set by the app', () => {
        const previousPosition = document.body.style.position;
        document.body.style.position = 'fixed';
        const release = acquireDrawerDocumentBackdrop(document);
        try {
            expect(document.body.style.position).toBe('fixed');
            release();
            expect(document.body.style.position).toBe('fixed');
        } finally {
            release();
            document.body.style.position = previousPosition;
        }
    });
    it('normalizes fractions, pixels, rem units, and coincident snap points', () => {
        expect(drawerSnapHeight(0.5, 800, 16)).toBe(400);
        expect(drawerSnapHeight('10rem', 800, 16)).toBe(160);
        expect(drawerSnapHeight('.5rem', 800, 16)).toBe(8);
        expect(drawerSnapHeight(200, 800, 16)).toBe(200);
        expect(drawerSnapHeight(Number.NaN, 800, 16)).toBeNull();
        expect(resolveDrawerSnapPoints([0.5, '400px', 1], 800, 600, 16)).toEqual([
            { value: 1, height: 600, offset: 0 },
            { value: '400px', height: 400, offset: 200 },
        ]);
    });

    it('moves a fast gesture to the adjacent snap point in sequential mode', () => {
        const points = resolveDrawerSnapPoints(['100px', '200px', '400px'], 800, 400, 16);
        expect(chooseDrawerSnapPoint(points, 300, -20, -1, 400, true)?.value).toBe('200px');
        expect(chooseDrawerSnapPoint(points, 300, -20, -1, 400, false)?.value).toBe('400px');
    });

    it.each([false, true])(
        'keeps the opening direction when velocity reverses with sequential=%s',
        (sequential) => {
            const points = resolveDrawerSnapPoints(['100px', '300px', '600px'], 600, 600, 16);
            const target = chooseDrawerSnapPoint(points, 500, -150, 0.8, 600, sequential, -0.6);
            expect(target?.value).toBe('300px');
        },
    );

    it('restores original background attributes only after the last owner releases them', () => {
        const background = document.createElement('div');
        const portal = document.createElement('div');
        const container = document.createElement('section');
        background.setAttribute('aria-hidden', 'false');
        container.append(background, portal);
        document.body.appendChild(container);
        const first = isolateDrawerBackground(portal);
        const second = isolateDrawerBackground(portal);
        try {
            first();
            expect(background.inert).toBe(true);
            second();
            expect(background.getAttribute('aria-hidden')).toBe('false');
            expect(background.inert).not.toBe(true);
        } finally {
            first();
            second();
            container.remove();
        }
    });

    it('ignores gestures starting on an interactive field or button', () => {
        const panel = document.createElement('div');
        const button = document.createElement('button');
        panel.appendChild(button);
        document.body.appendChild(panel);
        const start = vi.fn();
        const gesture = new UiDrawerGesture(panel, {
            options: () => ({ enabled: true, direction: 'down', expandable: false }),
            start,
            move: vi.fn(),
            release: vi.fn(),
            cancel: vi.fn(),
        });
        try {
            pointer(button, 'pointerdown', 0);
            pointer(document, 'pointermove', 100);
            expect(start).not.toHaveBeenCalled();
        } finally {
            gesture.destroy();
            panel.remove();
        }
    });

    it('allows mouse text selection in Content and starts dragging from the handle', () => {
        const panel = document.createElement('div');
        const content = document.createElement('div');
        const handle = document.createElement('div');
        content.setAttribute('data-base-ui-drawer-content', '');
        handle.setAttribute('data-slot', 'drawer-swipe-handle');
        panel.append(content, handle);
        document.body.appendChild(panel);
        const start = vi.fn();
        const gesture = new UiDrawerGesture(panel, {
            options: () => ({ enabled: true, direction: 'down', expandable: false }),
            start,
            move: vi.fn(),
            release: vi.fn(),
            cancel: vi.fn(),
        });
        try {
            pointer(content, 'pointerdown', 0);
            pointer(document, 'pointermove', 100);
            pointer(document, 'pointerup', 100);
            expect(start).not.toHaveBeenCalled();
            pointer(handle, 'pointerdown', 0);
            pointer(document, 'pointermove', 100);
            expect(start).toHaveBeenCalledOnce();
        } finally {
            gesture.destroy();
            panel.remove();
        }
    });
});

/**
 * Exercise keyboard activation with UiButton and UiDrawerTrigger together. Observe events through
 * the public model without accessing private fields.
 */
@Component({
    imports: [UiDrawerComponent, UiDrawerTriggerDirective, UiButtonComponent],
    template: `
        <ui-drawer [(open)]="opened" (openChangeDetails)="guard($event)">
            <span uiButton uiDrawerTrigger>Открыть</span>
        </ui-drawer>
    `,
})
class DrawerHost {
    readonly opened = signal<boolean | null>(false);
    readonly cancel = signal(false);

    /**
     * Cancel the model update when required by the scenario.
     *
     * @param event Cancelable public event from the root component.
     */
    guard(event: UiDrawerChangeEvent<boolean>): void {
        if (this.cancel()) {
            event.cancel();
        }
    }
}

/**
 * Exercise public options in an Angular portal. Signals update the handle and title without
 * recreating the open content.
 */
@Component({
    imports: [UiDrawerComponent, UiDrawerContentComponent, UiDrawerTitleComponent],
    template: `
        <ui-drawer [open]="opened()" swipeDirection="right" [variant]="variant()" [showSwipeHandle]="showHandle()">
            <ui-drawer-content keepMounted>
                <ui-drawer-title [id]="titleId()">Проверка панели</ui-drawer-title>
            </ui-drawer-content>
        </ui-drawer>
    `,
})
class DrawerPortalHost {
    readonly opened = signal(true);
    readonly showHandle = signal(false);
    readonly titleId = signal('drawer-test-title');
    readonly variant = signal<'inset' | 'default'>('inset');
}

/**
 * Test how the native button, UiButton, and drawer root share disabled state. Put all variants in
 * one template so the same update reveals any loss of a static attribute, reactive state, or
 * focusableWhenDisabled.
 */
@Component({
    imports: [UiDrawerComponent, UiDrawerTriggerDirective, UiButtonComponent],
    template: `
        <ui-drawer [disabled]="rootDisabled()" [(open)]="opened">
            <button uiDrawerTrigger disabled data-test="static">Статическая блокировка</button>
            <button uiDrawerTrigger [disabled]="buttonDisabled()" data-test="native">Нативная кнопка</button>
            <button uiButton uiDrawerTrigger [disabled]="buttonDisabled()" data-test="styled">
                Кнопка UI
            </button>
            <button
                uiButton
                uiDrawerTrigger
                [disabled]="buttonDisabled()"
                focusableWhenDisabled
                data-test="focusable"
                (click)="recordClick()"
            >
                Доступная для фокуса кнопка
            </button>
            <span
                uiButton
                uiDrawerTrigger
                [disabled]="buttonDisabled()"
                data-test="custom"
                (click)="recordClick()"
            >
                Нестандартная кнопка
            </span>
            <a
                uiButton
                uiDrawerTrigger
                href="#drawer-disabled-target"
                [disabled]="buttonDisabled()"
                data-test="anchor"
                (click)="recordClick()"
                (auxclick)="recordClick()"
            >
                Ссылка открытия панели
            </a>
        </ui-drawer>
    `,
})
class DrawerDisabledTriggerHost {
    readonly rootDisabled = signal(false);
    readonly buttonDisabled = signal(true);
    readonly opened = signal<boolean | null>(false);
    readonly activations = signal(0);

    /**
     * Observe the consumer's external handler independently of panel state. A disabled trigger must
     * stop the event before it bubbles to this handler.
     */
    recordClick(): void {
        this.activations.update((count) => count + 1);
    }
}

describe('Drawer Angular API', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.unstubAllGlobals();
    });

    it('changes the open panel variant without recreating its portal', async () => {
        const fixture = TestBed.createComponent(DrawerPortalHost);
        await fixture.whenStable();
        const popup = document.querySelector<HTMLElement>('.ui-drawer-popup');
        expect(popup?.dataset['variant']).toBe('inset');
        fixture.componentInstance.variant.set('default');
        await fixture.whenStable();
        expect(document.querySelector('.ui-drawer-popup')).toBe(popup);
        expect(popup?.dataset['variant']).toBe('default');
        fixture.componentInstance.variant.set('inset');
        await fixture.whenStable();
        expect(popup?.dataset['variant']).toBe('inset');
    });

    it('hides the handle by default and toggles showSwipeHandle in an open portal', async () => {
        const fixture = TestBed.createComponent(DrawerPortalHost);
        await fixture.whenStable();
        const popup = document.querySelector<HTMLElement>('.ui-drawer-popup');
        expect(popup).not.toBeNull();
        expect(popup?.querySelector('[data-slot="drawer-swipe-handle"]')).toBeNull();
        fixture.componentInstance.showHandle.set(true);
        await fixture.whenStable();
        expect(popup?.querySelector('[data-slot="drawer-swipe-handle"]')).not.toBeNull();
        fixture.componentInstance.showHandle.set(false);
        fixture.componentInstance.titleId.set('drawer-updated-title');
        await fixture.whenStable();
        expect(document.querySelector('.ui-drawer-popup')).toBe(popup);
        expect(popup?.querySelector('[data-slot="drawer-swipe-handle"]')).toBeNull();
        expect(popup?.getAttribute('aria-labelledby')).toBe('drawer-updated-title');
    });

    it('attaches the iOS backdrop to body and removes only drawer-owned nodes', async () => {
        vi.stubGlobal('CSS', { supports: (property: string) => property === '-webkit-touch-callout' });
        const body = document.body;
        const previousPosition = body.style.position;
        const fixture = TestBed.createComponent(DrawerPortalHost);
        await fixture.whenStable();
        const backdrop = document.querySelector('[data-document-backdrop]');
        expect(backdrop?.parentElement?.parentElement).toBe(body);
        expect(backdrop?.closest('.cdk-overlay-container')).toBeNull();
        fixture.destroy();
        expect(document.body).toBe(body);
        expect(document.querySelector('[data-document-backdrop]')).toBeNull();
        expect(body.style.position).toBe(previousPosition);
    });

    it('updates the model only once on Enter with UiButton', async () => {
        const fixture = TestBed.createComponent(DrawerHost);
        await fixture.whenStable();
        const trigger = (fixture.nativeElement as HTMLElement).querySelector('span');
        trigger?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.opened()).toBe(true);
    });

    it('lets the consumer cancel opening before the model updates', async () => {
        const fixture = TestBed.createComponent(DrawerHost);
        fixture.componentInstance.cancel.set(true);
        await fixture.whenStable();
        (fixture.nativeElement as HTMLElement).querySelector('span')?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.opened()).toBe(false);
    });

    it('preserves native disabled and the focusableWhenDisabled exception when toggling the root', async () => {
        const fixture = TestBed.createComponent(DrawerDisabledTriggerHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const staticButton = host.querySelector<HTMLButtonElement>('[data-test="static"]');
        const nativeButton = host.querySelector<HTMLButtonElement>('[data-test="native"]');
        const styledButton = host.querySelector<HTMLButtonElement>('[data-test="styled"]');
        const focusableButton = host.querySelector<HTMLButtonElement>('[data-test="focusable"]');
        const customButton = host.querySelector<HTMLElement>('[data-test="custom"]');

        expect(staticButton?.disabled).toBe(true);
        expect(nativeButton?.disabled).toBe(true);
        expect(styledButton?.disabled).toBe(true);
        expect(focusableButton?.disabled).toBe(false);
        expect(focusableButton?.getAttribute('aria-disabled')).toBe('true');
        focusableButton?.click();
        expect(fixture.componentInstance.opened()).toBe(false);
        expect(fixture.componentInstance.activations()).toBe(0);

        fixture.componentInstance.rootDisabled.set(true);
        fixture.componentInstance.buttonDisabled.set(false);
        await fixture.whenStable();
        expect(nativeButton?.disabled).toBe(true);
        expect(styledButton?.disabled).toBe(true);
        expect(focusableButton?.disabled).toBe(false);
        expect(focusableButton?.getAttribute('aria-disabled')).toBe('true');
        focusableButton?.click();
        customButton?.click();
        expect(fixture.componentInstance.opened()).toBe(false);
        expect(fixture.componentInstance.activations()).toBe(0);

        fixture.componentInstance.rootDisabled.set(false);
        await fixture.whenStable();
        expect(staticButton?.disabled).toBe(true);
        expect(nativeButton?.disabled).toBe(false);
        expect(styledButton?.disabled).toBe(false);
        expect(focusableButton?.getAttribute('aria-disabled')).toBeNull();
        nativeButton?.click();
        expect(fixture.componentInstance.opened()).toBe(true);
    });

    it.each(['click', 'auxclick'] as const)(
        'cancels link %s before consumer actions or navigation when the root is disabled',
        async (eventName) => {
            const fixture = TestBed.createComponent(DrawerDisabledTriggerHost);
            fixture.componentInstance.buttonDisabled.set(false);
            fixture.componentInstance.rootDisabled.set(true);
            await fixture.whenStable();
            const anchor = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
                '[data-test="anchor"]',
            );
            expect(anchor).not.toBeNull();
            const event = new MouseEvent(eventName, {
                button: eventName === 'auxclick' ? 1 : 0,
                bubbles: true,
                cancelable: true,
            });

            anchor?.dispatchEvent(event);
            await fixture.whenStable();

            expect(event.defaultPrevented).toBe(true);
            expect(fixture.componentInstance.activations()).toBe(0);
            expect(fixture.componentInstance.opened()).toBe(false);
        },
    );
});

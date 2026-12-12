import { vi } from 'vitest';

/**
 * Tracks global DOM listeners for one event target. Match callback identity and capture phase
 * because balanced add and remove counts can hide a listener removed by mistake.
 */
export interface DomListenerProbe {
    readonly remaining: () => readonly string[];
    readonly restore: () => void;
}

/**
 * Observe listener registration and removal without changing dispatch. Scope checks to the
 * component's event types. Restore the original methods even if a cleanup assertion fails.
 * @param target Document, window, or other long-lived event target.
 * @param types Event types the component must release.
 * @returns Access to remaining registrations and a method to restore the originals.
 */
export function observeDomListeners(target: EventTarget, types: readonly string[]): DomListenerProbe {
    const monitored = new Set(types);
    const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
    const addEventListener = target.addEventListener.bind(target);
    const removeEventListener = target.removeEventListener.bind(target);
    const add = vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options): void => {
        if (listener && monitored.has(type)) {
            const key = listenerKey(type, options);
            const handlers = listeners.get(key) ?? new Set<EventListenerOrEventListenerObject>();
            handlers.add(listener);
            listeners.set(key, handlers);
        }
        addEventListener(type, listener, options);
    });
    const remove = vi.spyOn(target, 'removeEventListener').mockImplementation((type, listener, options): void => {
        if (listener) {
            listeners.get(listenerKey(type, options))?.delete(listener);
        }
        removeEventListener(type, listener, options);
    });
    return {
        remaining: (): readonly string[] => {
            return Array.from(listeners).flatMap(([key, handlers]) => Array.from(handlers, () => key));
        },
        restore: (): void => {
            add.mockRestore();
            remove.mockRestore();
            listeners.clear();
        },
    };
}

/**
 * Match DOM listener identity. The capture flag distinguishes registrations, while passive has no
 * effect on removal.
 */
function listenerKey(type: string, options?: boolean | EventListenerOptions): string {
    const capture = typeof options === 'boolean' ? options : options?.capture ?? false;
    return `${type}:${capture ? 'capture' : 'bubble'}`;
}

/**
 * Track nodes retained by ResizeObserver in jsdom. This checks whether disconnect or unobserve
 * releases them. Layout and visual behavior need a browser.
 */
export class ResizeObserverProbe implements ResizeObserver {
    static readonly instances: ResizeObserverProbe[] = [];
    readonly targets = new Set<Element>();

    /**
     * Track all observer instances for this test. Skip the callback because jsdom cannot measure
     * layout.
     */
    constructor(_callback: ResizeObserverCallback) {
        ResizeObserverProbe.instances.push(this);
    }

    /**
     * Hold the observed node so a missed cleanup remains visible after owner destruction, as it
     * would with a real observer.
     */
    observe(target: Element): void {
        this.targets.add(target);
    }

    /**
     * Stop observing one node without disturbing other registrations.
     */
    unobserve(target: Element): void {
        this.targets.delete(target);
    }

    /**
     * Release all observed nodes. Safe to call repeatedly.
     */
    disconnect(): void {
        this.targets.clear();
    }
}

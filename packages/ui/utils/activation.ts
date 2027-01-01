import type { DestroyRef, Renderer2 } from '@angular/core';
import { EventPhase } from '@angular/core/primitives/event-dispatch';

/**
 * Identify events that Angular delivers after the browser has already performed the native
 * action. Repeating an edit or cancelling the original event at that point is unsafe.
 *
 * @param event Event received from a declarative listener.
 * @returns Whether Angular is replaying a previously dispatched event.
 */
export function isUiReplay(event: Event): boolean {
    return event.eventPhase === EventPhase.REPLAY;
}

/**
 * Cancel a live browser action after a control accepts its key or click. Angular
 * replays queued events after dispatch and throws if a listener tries to cancel one.
 */
export function preventUiDefault(event: Event): void {
    if (!isUiReplay(event)) event.preventDefault();
}

/**
 * Handles activation for elements that open or close a panel. Native buttons and UiButton already
 * synthesize clicks. Other elements activate on the first Enter press or on Space release if focus
 * stays put. Bind after template listeners so callers can cancel activation. Capture disabled
 * clicks before a focusable trigger can run its own handlers.
 * @param element Element that opens or closes the panel.
 * @param renderer Renderer for the current Angular platform.
 * @param destroyRef Owner responsible for removing listeners.
 * @param hasButton Whether UiButton already handles the keyboard.
 * @param disabled Reads the current disabled state.
 * @param activate Action to run on an accepted press.
 * @param linkSpace Let Space activate a disclosure link while the browser handles Enter.
 * @returns Bind this callback declaratively to click on triggers rendered before hydration.
 * Angular replays only declaratively registered events. Native clicks still use the late listener.
 */
export function bindUiAction(
    element: HTMLElement,
    renderer: Renderer2,
    destroyRef: DestroyRef,
    hasButton: boolean,
    disabled: () => boolean,
    activate: (event: MouseEvent) => void,
    linkSpace: 'native' | 'activate' = 'native',
): (event: MouseEvent) => void {
    const nativeLink = element.tagName === 'A' && element.hasAttribute('href');
    /*
     * Intercept disabled links before user handlers, including middle clicks that could follow
     * href despite aria-disabled. Leave allowed auxiliary clicks to the browser without toggling
     * the panel.
     */
    for (const eventName of ['click', 'auxclick'] as const) {
        destroyRef.onDestroy(
            renderer.listen(
                element,
                eventName,
                (event: MouseEvent): void => {
                    if (disabled()) {
                        event.preventDefault();
                        event.stopImmediatePropagation();
                    }
                },
                { capture: true },
            ),
        );
    }
    /**
     * Let the owner's template cancel both the native press and its replay. Activation
     * can outlive a queued click when navigation tears down the trigger during hydration.
     */
    function handleClick(event: MouseEvent): void {
        if (destroyRef.destroyed || event.defaultPrevented || disabled()) return;
        if (element.tagName === 'A') preventUiDefault(event);
        activate(event);
    }
    /**
     * Wait for all synchronous application listeners before accepting a queued click.
     * Re-check availability inside the microtask in case a handler disabled the trigger.
     */
    function replay(event: MouseEvent): void {
        if (!isUiReplay(event) || event.defaultPrevented || disabled()) return;
        queueMicrotask(() => handleClick(event));
    }
    destroyRef.onDestroy(renderer.listen(element, 'click', handleClick));
    if (element.tagName === 'BUTTON' || hasButton || (nativeLink && linkSpace === 'native')) {
        return replay;
    }
    if (!element.hasAttribute('role')) {
        renderer.setAttribute(element, 'role', 'button');
    }
    if (!element.hasAttribute('tabindex')) {
        renderer.setAttribute(element, 'tabindex', '0');
    }
    let spacePressed = false;
    destroyRef.onDestroy(
        renderer.listen(element, 'keydown', (event: KeyboardEvent): void => {
            if (
                event.target !== element ||
                event.defaultPrevented ||
                event.isComposing ||
                event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                disabled()
            ) {
                spacePressed = false;
                return;
            }
            if (event.key === 'Enter' && !nativeLink) {
                event.preventDefault();
                if (!event.repeat) {
                    element.click();
                }
            } else if (event.key === ' ') {
                event.preventDefault();
                spacePressed = true;
            }
        }),
    );
    destroyRef.onDestroy(
        renderer.listen(element, 'keyup', (event: KeyboardEvent): void => {
            if (event.key !== ' ') {
                return;
            }
            const activateOnRelease =
                spacePressed &&
                event.target === element &&
                !event.defaultPrevented &&
                !event.isComposing &&
                !event.altKey &&
                !event.ctrlKey &&
                !event.metaKey &&
                !disabled();
            spacePressed = false;
            if (activateOnRelease) {
                event.preventDefault();
                element.click();
            }
        }),
    );
    destroyRef.onDestroy(
        renderer.listen(element, 'blur', (): void => {
            spacePressed = false;
        }),
    );
    return replay;
}

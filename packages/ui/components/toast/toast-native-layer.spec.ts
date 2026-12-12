import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';
import { observeDomListeners } from '../../../../tools/testing/dom-resources';

/**
 * Keep an ordinary focus return target beside the global notification portal. Use actual cards and
 * actions to check native top-layer behavior through the DOM.
 */
@Component({
    imports: [UiToasterComponent],
    template: '<button data-test="source">Исходное действие</button><ui-toaster />',
})
class NativeToastLayerHost {}

/**
 * Dispatch a completed native popover transition without mocking browser geometry. The event does
 * not bubble, so Toaster must listen in the document's capture phase.
 *
 * @param target Open or closed wrapper of a third-party popover.
 * @param newState Final state after the browser toggles the popover.
 */
function dispatchPopoverToggle(target: HTMLElement, newState: 'open' | 'closed'): void {
    const event = new Event('toggle');
    Object.defineProperty(event, 'newState', { value: newState });
    target.dispatchEvent(event);
}

/**
 * Find a required element of the mounted card or portal.
 *
 * @param selector Selector for the expected element in the current document.
 * @returns The matching HTML element.
 */
function requiredToastElement(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error(`No notification element matches ${selector}.`);
    }
    return element;
}

describe('Toaster compatibility with the native popover top layer', () => {
    const prototype = HTMLElement.prototype;
    let previousShowPopover: PropertyDescriptor | undefined;
    let previousHidePopover: PropertyDescriptor | undefined;
    const showPopover = vi.fn<(this: HTMLElement) => void>();
    const hidePopover = vi.fn<(this: HTMLElement) => void>();

    beforeEach(() => {
        previousShowPopover = Object.getOwnPropertyDescriptor(prototype, 'showPopover');
        previousHidePopover = Object.getOwnPropertyDescriptor(prototype, 'hidePopover');
        showPopover.mockReset();
        hidePopover.mockReset();
        Object.defineProperty(prototype, 'showPopover', { configurable: true, value: showPopover });
        Object.defineProperty(prototype, 'hidePopover', { configurable: true, value: hidePopover });
    });
    afterEach(() => {
        TestBed.resetTestingModule();
        for (const [name, descriptor] of [
            ['showPopover', previousShowPopover],
            ['hidePopover', previousHidePopover],
        ] as const) {
            if (descriptor) {
                Object.defineProperty(prototype, name, descriptor);
            } else {
                Reflect.deleteProperty(prototype, name);
            }
        }
    });

    it('raises new notifications above a native overlay without moving the original focus', async () => {
        const fixture = TestBed.createComponent(NativeToastLayerHost);
        await fixture.whenStable();
        const source = requiredToastElement('[data-test="source"]');
        source.focus();
        const frame = requiredToastElement('[data-ui-toaster-frame]');
        expect(showPopover).not.toHaveBeenCalled();
        expect(frame.getAttribute('popover')).toBe('manual');
        const service = TestBed.inject(UiToastService);

        service.show('Первый результат', { duration: Infinity });
        await fixture.whenStable();

        expect(showPopover).toHaveBeenCalledOnce();
        expect(showPopover.mock.contexts[0]).toBe(frame);
        expect(document.activeElement).toBe(source);
        service.show('Второй результат', { duration: Infinity });
        await fixture.whenStable();
        expect(showPopover).toHaveBeenCalledTimes(2);
        expect(hidePopover).toHaveBeenCalledOnce();
        service.clearAll();
        await fixture.whenStable();
        const overlay = document.createElement('div');
        overlay.setAttribute('popover', 'manual');
        document.body.appendChild(overlay);
        try {
            dispatchPopoverToggle(overlay, 'open');
            await fixture.whenStable();
            expect(showPopover).toHaveBeenCalledTimes(2);
        } finally {
            overlay.remove();
        }
    });

    it('keeps the action focused when a native overlay opens above an existing notification', async () => {
        const fixture = TestBed.createComponent(NativeToastLayerHost);
        await fixture.whenStable();
        const source = requiredToastElement('[data-test="source"]');
        TestBed.inject(UiToastService).show('Результат операции', {
            duration: Infinity,
            action: { label: 'Повторить' },
        });
        await fixture.whenStable();
        const action = requiredToastElement('[data-ui-toast-action]');
        action.focus();
        hidePopover.mockImplementation(() => { source.focus(); });
        const overlay = document.createElement('div');
        overlay.setAttribute('popover', 'manual');
        document.body.appendChild(overlay);
        try {
            dispatchPopoverToggle(overlay, 'open');
            await fixture.whenStable();

            expect(showPopover).toHaveBeenCalledTimes(2);
            expect(hidePopover).toHaveBeenCalledOnce();
            expect(document.activeElement).toBe(action);
            dispatchPopoverToggle(overlay, 'closed');
            dispatchPopoverToggle(requiredToastElement('[data-ui-toaster-frame]'), 'open');
            await fixture.whenStable();
            expect(showPopover).toHaveBeenCalledTimes(2);
        } finally {
            overlay.remove();
        }
    });

    it('leaves an empty portal in place and removes the capture listener on destroy', async () => {
        const listeners = observeDomListeners(document, ['toggle']);
        const overlay = document.createElement('div');
        overlay.setAttribute('popover', 'manual');
        document.body.appendChild(overlay);
        const fixture = TestBed.createComponent(NativeToastLayerHost);
        try {
            await fixture.whenStable();
            dispatchPopoverToggle(overlay, 'open');
            await fixture.whenStable();
            expect(showPopover).not.toHaveBeenCalled();

            fixture.destroy();
            expect(listeners.remaining()).toEqual([]);
            dispatchPopoverToggle(overlay, 'open');
            expect(showPopover).not.toHaveBeenCalled();
            expect(document.querySelector('[data-ui-toaster-portal]')).toBeNull();
        } finally {
            overlay.remove();
            listeners.restore();
        }
    });

    it('keeps the standard CSS portal in browsers without the Popover API', async () => {
        Reflect.deleteProperty(prototype, 'showPopover');
        Reflect.deleteProperty(prototype, 'hidePopover');
        const fixture = TestBed.createComponent(NativeToastLayerHost);
        await fixture.whenStable();
        TestBed.inject(UiToastService).show('Результат операции', { duration: Infinity });
        await fixture.whenStable();

        expect(requiredToastElement('[data-ui-toaster-frame]').hasAttribute('popover')).toBe(false);
        expect(requiredToastElement('[data-ui-toast-item]').getAttribute('role')).toBe('status');
    });
});

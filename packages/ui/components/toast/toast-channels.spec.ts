import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';

/**
 * Exercise dismissal through the keyboard in a portal so the test checks behavior beyond a service
 * flag.
 */
@Component({ imports: [UiToasterComponent], template: '<ui-toaster />' })
class DismissibleHost {}

/**
 * Reroute a single receiver while keeping another channel mounted. Check that reusing the receiver
 * releases paused state and cleans up the old portal.
 */
@Component({
    imports: [UiToasterComponent],
    template: '<ui-toaster [toasterId]="channel()" /><ui-toaster toasterId="beta" />',
})
class ChannelsHost {
    readonly channel = signal('alpha');
}

/**
 * Expand several cards and provide a native button to clear a position. Check callbacks from a
 * public user action, including ID reuse.
 */
@Component({
    imports: [UiToasterComponent],
    template: '<ui-toaster [expand]="true" [showClearAllButton]="true" />',
})
class ClearPositionHost {}

afterEach(() => TestBed.resetTestingModule());

describe('Toast channels and manual dismissal policy', () => {
    it('isolates settings and preserves the channel in the public record', () => {
        const service = TestBed.inject(UiToastService);
        service.setConfig({ duration: 1000 }, 'alpha');
        service.setConfig({ duration: 2000 }, 'beta');
        const options = { toasterId: 'alpha' };
        service.show('Канал alpha', options);
        expect(service.getConfig('alpha').duration).toBe(1000);
        expect(service.getConfig('beta').duration).toBe(2000);
        expect(service.toasts()[0]?.duration).toBe(1000);
        expect(service.toasts()[0]?.toasterId).toBe('alpha');
    });

    it('blocks Escape and the close button with dismissible=false while allowing programmatic dismissal', async () => {
        const fixture = TestBed.createComponent(DismissibleHost);
        await fixture.whenStable();
        const service = TestBed.inject(UiToastService);
        const options = { dismissible: false, duration: Infinity };
        const id = service.show('Операция', options);
        await fixture.whenStable();
        const card = document.querySelector<HTMLElement>('[data-ui-toast-item]');
        if (!card) throw new Error('Missing toast card.');
        expect(card.querySelector('[data-ui-toast-close]')).toBeNull();
        card.focus();
        card.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(service.toasts()).toHaveLength(1);
        service.dismiss(id);
        await fixture.whenStable();
        expect(service.toasts()).toEqual([]);
    });

    it('clears the previous pause on route changes and keeps channels separate', async () => {
        const fixture = TestBed.createComponent(ChannelsHost);
        await fixture.whenStable();
        const service = TestBed.inject(UiToastService);
        const first = service.show('Alpha', { toasterId: 'alpha', duration: Infinity });
        const second = service.show('Beta', { toasterId: 'beta', duration: Infinity });
        await fixture.whenStable();
        const viewport = document.querySelector(
            '[data-toaster-id="alpha"] [data-position="bottom-right"]',
        );
        if (!viewport) throw new Error('Missing alpha stack.');
        const enter = new MouseEvent('pointerenter');
        Object.defineProperty(enter, 'pointerType', { value: 'mouse' });
        viewport.dispatchEvent(enter);
        await fixture.whenStable();
        expect(service.getToast(first)?.isPaused).toBe(true);
        expect(service.getToast(second)?.isPaused).toBe(false);
        fixture.componentInstance.channel.set('gamma');
        await fixture.whenStable();
        expect(service.getToast(first)?.isPaused).toBe(false);
        expect(document.querySelector(`[data-toast-id="${first}"]`)).toBeNull();
        expect(document.querySelectorAll(`[data-toast-id="${second}"]`)).toHaveLength(1);
    });

    it('uses the new channel\'s duration when a transferred loading toast completes', async () => {
        const service = TestBed.inject(UiToastService);
        service.setConfig({ duration: 1000 }, 'alpha');
        service.setConfig({ duration: 2000 }, 'beta');
        const id = service.loading('Загрузка', { toasterId: 'alpha' });
        service.update(id, { toasterId: 'beta', type: 'success' });
        expect(service.getToast(id)?.duration).toBe(2000);
        const operation = service.promise(
            Promise.resolve('Готово'),
            {
                loading: 'Ожидание',
                success: 'Завершено',
                error: 'Ошибка',
            },
            { id: 91, toasterId: 'alpha' },
        );
        service.update(91, { toasterId: 'beta' });
        await operation;
        expect(service.getToast(91)?.duration).toBe(2000);
    });

    it('keeps the adjacent receiver\'s hover state when one owner is released', () => {
        const service = TestBed.inject(UiToastService);
        const id = service.show('Alpha', { toasterId: 'alpha', duration: Infinity });
        const first = Symbol();
        const second = Symbol();
        service.setPositionPaused('bottom-right', true, 'hover', 'alpha', first);
        service.setPositionPaused('bottom-right', true, 'hover', 'alpha', second);
        service.setPositionPaused('bottom-right', false, 'hover', 'alpha', first);
        expect(service.getToast(id)?.isPaused).toBe(true);
        service.setPositionPaused('bottom-right', false, 'hover', 'alpha', second);
        expect(service.getToast(id)?.isPaused).toBe(false);
    });

    it('preserves an ID reused by a callback during bulk channel dismissal', () => {
        const service = TestBed.inject(UiToastService);
        const secondClosed = vi.fn();
        service.show('Первая', {
            id: 1,
            toasterId: 'alpha',
            duration: Infinity,
            onDismiss: () => {
                service.dismiss(2);
                service.show('Новая вторая', { id: 2, toasterId: 'alpha', duration: Infinity });
            },
        });
        service.show('Старая вторая', {
            id: 2,
            toasterId: 'alpha',
            duration: Infinity,
            onDismiss: secondClosed,
        });
        service.show('Соседний канал', { id: 3, toasterId: 'beta', duration: Infinity });
        service.dismissToaster('alpha');
        expect(service.getToast(2)?.title).toBe('Новая вторая');
        expect(service.getToast(3)?.title).toBe('Соседний канал');
        expect(secondClosed).toHaveBeenCalledTimes(1);
    });

    it('preserves an ID reused by a callback when clearing a position', async () => {
        const fixture = TestBed.createComponent(ClearPositionHost);
        await fixture.whenStable();
        const service = TestBed.inject(UiToastService);
        const firstClosed = vi.fn();
        service.show('Старая первая', { id: 1, duration: Infinity, onDismiss: firstClosed });
        service.show('Вторая', {
            id: 2,
            duration: Infinity,
            onDismiss: () => {
                service.dismiss(1);
                service.show('Новая первая', { id: 1, duration: Infinity });
            },
        });
        await fixture.whenStable();
        const clear = document.querySelector<HTMLButtonElement>('[data-ui-toast-clear]');
        if (!clear) throw new Error('Missing button to clear the position.');
        clear.click();
        await fixture.whenStable();
        expect(service.getToast(1)?.title).toBe('Новая первая');
        expect(firstClosed).toHaveBeenCalledTimes(1);
    });
});

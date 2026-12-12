import { Component, ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';

/**
 * Exercise user actions on a card in the shared Toast portal.
 */
@Component({ imports: [UiToasterComponent], template: '<ui-toaster />' })
class FinalToastHost {}

/**
 * Change the receiver's channel while keeping external focus targets mounted.
 */
@Component({
    imports: [UiToasterComponent],
    template: `
        <button data-review-origin>Исходное действие</button>
        <button data-review-external>Внешнее действие</button>
        <ui-toaster [toasterId]="channel()" />
    `,
})
class DynamicChannelHost {
    readonly channel = signal('alpha');
}

/**
 * Find the active card, excluding DOM nodes left over from an exit animation.
 *
 * @param id Service record ID.
 * @returns The mounted interactive card.
 */
function requiredCard(id: number): HTMLElement {
    const element = document.querySelector<HTMLElement>(
        `[data-toast-id="${id}"]:not(.ui-toast-leave)`,
    );
    if (!element) throw new Error(`Missing Toast card with ID ${id}.`);
    return element;
}

/**
 * Send a single pointer to the host listener without relying on jsdom PointerEvent support.
 *
 * @param element Card surface that owns the gesture.
 * @param type Phase of the simulated gesture.
 * @param x Horizontal coordinate of the primary pointer in pixels.
 */
function dispatchSwipe(element: HTMLElement, type: string, x: number): void {
    const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: x,
        clientY: 100,
    });
    Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: 'mouse' },
        isPrimary: { value: true },
    });
    element.dispatchEvent(event);
}

afterEach(() => TestBed.resetTestingModule());

describe('Toast user dismissal behavior', () => {
    it.each([true, false])(
        'keeps a replacement record with the same ID after an old swipe with render=%s',
        async (renderBeforeRelease) => {
            const fixture = TestBed.createComponent(FinalToastHost);
            await fixture.whenStable();
            const service = TestBed.inject(UiToastService);
            const originalDismissed = vi.fn();
            const replacementDismissed = vi.fn();
            const id = service.show('Исходная запись', {
                id: 51,
                duration: Infinity,
                onDismiss: originalDismissed,
            });
            await fixture.whenStable();
            const card = requiredCard(id);
            dispatchSwipe(card, 'pointerdown', 100);
            dispatchSwipe(card, 'pointermove', 250);
            service.dismiss(id);
            service.show('Новая запись', {
                id,
                duration: Infinity,
                onDismiss: replacementDismissed,
            });
            if (renderBeforeRelease) await fixture.whenStable();
            dispatchSwipe(card, 'pointerup', 250);
            await fixture.whenStable();
            expect(service.getToast(id)?.title).toBe('Новая запись');
            expect(originalDismissed).toHaveBeenCalledTimes(1);
            expect(replacementDismissed).not.toHaveBeenCalled();
            expect(card.getAttribute('data-dragging')).toBe('false');
            expect(card.getAttribute('data-swipe-direction')).toBeNull();

            dispatchSwipe(card, 'pointerdown', 100);
            dispatchSwipe(card, 'pointermove', 250);
            dispatchSwipe(card, 'pointerup', 250);
            expect(card.getAttribute('data-swipe-direction')).toBe('right');
            await fixture.whenStable();
            expect(service.getToast(id)).toBeUndefined();
            expect(replacementDismissed).toHaveBeenCalledTimes(1);
        },
    );

    it.each(['dismiss', 'dismissMany', 'dismissToaster', 'clearAll'] as const)(
        'leaves the replacement intact when invoking a captured dismiss callback after %s',
        (removal) => {
            const service = TestBed.inject(UiToastService);
            const id = service.show('Исходная запись', {
                id: 51,
                toasterId: 'alpha',
                duration: Infinity,
            });
            const staleDismiss = service.captureDismiss(id);
            if (removal === 'dismiss') service.dismiss(id);
            else if (removal === 'dismissMany') service.dismissMany([id]);
            else if (removal === 'dismissToaster') service.dismissToaster('alpha');
            else service.clearAll();
            const dismissed = vi.fn();
            service.show('Новая запись', {
                id,
                toasterId: 'alpha',
                duration: Infinity,
                onDismiss: dismissed,
            });
            staleDismiss();
            expect(service.getToast(id)?.title).toBe('Новая запись');
            const currentDismiss = service.captureDismiss(id);
            service.update(id, { title: 'Обновление того же времени жизни' });
            currentDismiss();
            currentDismiss();
            expect(service.getToast(id)).toBeUndefined();
            expect(dismissed).toHaveBeenCalledTimes(1);
            expect(dismissed).toHaveBeenCalledWith(
                expect.objectContaining({ title: 'Обновление того же времени жизни' }),
            );
        },
    );

    it('clears timers and makes captured dismiss callbacks harmless on destroy', () => {
        vi.useFakeTimers();
        try {
            const service = TestBed.inject(UiToastService);
            service.setConfig({ progressBar: true });
            const id = service.show('Активная запись', { duration: 1000 });
            const capturedDismiss = service.captureDismiss(id);
            expect(vi.getTimerCount()).toBe(2);
            TestBed.resetTestingModule();
            capturedDismiss();
            expect(service.toasts()).toEqual([]);
            expect(vi.getTimerCount()).toBe(0);
        } finally {
            vi.useRealTimers();
        }
    });

    it('keeps the current toast until normal dismissal when an action callback throws', async () => {
        const handleError = vi.fn();
        TestBed.configureTestingModule({
            rethrowApplicationErrors: false,
            providers: [{ provide: ErrorHandler, useValue: { handleError } }],
        });
        const fixture = TestBed.createComponent(FinalToastHost);
        await fixture.whenStable();
        const service = TestBed.inject(UiToastService);
        const error = new Error('Ошибка действия приложения');
        const dismissed = vi.fn();
        const id = service.show('Запись с действием', {
            duration: Infinity,
            onDismiss: dismissed,
            action: {
                label: 'Выполнить',
                onClick: () => {
                    throw error;
                },
            },
        });
        await fixture.whenStable();
        const action = requiredCard(id).querySelector<HTMLButtonElement>('[data-ui-toast-action]');
        if (!action) throw new Error('Missing Toast action.');
        action.click();
        await fixture.whenStable();
        expect(handleError).toHaveBeenCalledWith(error);
        expect(service.getToast(id)?.title).toBe('Запись с действием');
        expect(dismissed).not.toHaveBeenCalled();
        service.dismiss(id);
        await fixture.whenStable();
        expect(service.getToast(id)).toBeUndefined();
        expect(dismissed).toHaveBeenCalledTimes(1);
    });

    it.each(['context', 'service'] as const)(
        'preserves a new record with the same ID when an action callback calls %s.dismiss',
        async (dismissThrough) => {
            const fixture = TestBed.createComponent(FinalToastHost);
            await fixture.whenStable();
            const service = TestBed.inject(UiToastService);
            const id = 71;
            const newDismissed = vi.fn();
            const originalDismissed = vi.fn(() => {
                service.show('Новое сообщение', {
                    id,
                    duration: Infinity,
                    onDismiss: newDismissed,
                });
            });
            service.show('Исходное сообщение', {
                id,
                duration: Infinity,
                onDismiss: originalDismissed,
                action: {
                    label: 'Завершить',
                    onClick: (context) => {
                        if (dismissThrough === 'context') context.dismiss();
                        else service.dismiss(id);
                    },
                },
            });
            await fixture.whenStable();
            const action =
                requiredCard(id).querySelector<HTMLButtonElement>('[data-ui-toast-action]');
            if (!action) throw new Error('Missing Toast action.');
            action.click();
            await fixture.whenStable();
            expect(service.getToast(id)?.title).toBe('Новое сообщение');
            expect(originalDismissed).toHaveBeenCalledTimes(1);
            expect(newDismissed).not.toHaveBeenCalled();
            const replacement = requiredCard(id);
            dispatchSwipe(replacement, 'pointerdown', 100);
            dispatchSwipe(replacement, 'pointermove', 250);
            dispatchSwipe(replacement, 'pointerup', 250);
            expect(replacement.getAttribute('data-swipe-direction')).toBe('right');
            expect(replacement.style.getPropertyValue('--ui-toast-exit-transform')).toContain(
                'translateX(',
            );
            await fixture.whenStable();
            expect(service.getToast(id)).toBeUndefined();
            expect(newDismissed).toHaveBeenCalledTimes(1);
        },
    );

    it('still dismisses the same record automatically after an action calls ctx.update', async () => {
        const fixture = TestBed.createComponent(FinalToastHost);
        await fixture.whenStable();
        const service = TestBed.inject(UiToastService);
        const dismissed = vi.fn();
        const id = service.show('Исходное сообщение', {
            duration: Infinity,
            onDismiss: dismissed,
            action: {
                label: 'Завершить',
                onClick: (context) => context.update({ title: 'Изменённое сообщение' }),
            },
        });
        await fixture.whenStable();
        const action = requiredCard(id).querySelector<HTMLButtonElement>('[data-ui-toast-action]');
        if (!action) throw new Error('Missing Toast action.');
        action.click();
        await fixture.whenStable();
        expect(service.getToast(id)).toBeUndefined();
        expect(dismissed).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'Изменённое сообщение' }),
        );
    });

    it.each([true, false])(
        'respects dismissible=false after a swipe begins with render=%s',
        async (renderBeforeRelease) => {
            const fixture = TestBed.createComponent(FinalToastHost);
            await fixture.whenStable();
            const service = TestBed.inject(UiToastService);
            const dismissed = vi.fn();
            const id = service.show('Идёт сохранение', {
                duration: Infinity,
                onDismiss: dismissed,
            });
            await fixture.whenStable();
            const card = requiredCard(id);
            dispatchSwipe(card, 'pointerdown', 100);
            dispatchSwipe(card, 'pointermove', 250);
            service.update(id, { dismissible: false });
            if (renderBeforeRelease) await fixture.whenStable();
            dispatchSwipe(card, 'pointerup', 250);
            await fixture.whenStable();
            expect(service.getToast(id)?.title).toBe('Идёт сохранение');
            expect(dismissed).not.toHaveBeenCalled();
            expect(card.getAttribute('data-dragging')).toBe('false');

            service.update(id, { dismissible: true });
            await fixture.whenStable();
            dispatchSwipe(card, 'pointerdown', 100);
            dispatchSwipe(card, 'pointermove', 250);
            dispatchSwipe(card, 'pointerup', 250);
            await fixture.whenStable();
            expect(service.getToast(id)).toBeUndefined();
            expect(dismissed).toHaveBeenCalledTimes(1);
        },
    );

    it.each([true, false])(
        'releases only the receiver\'s own focus on channel change with owned=%s',
        async (ownedFocus) => {
            const fixture = TestBed.createComponent(DynamicChannelHost);
            await fixture.whenStable();
            const service = TestBed.inject(UiToastService);
            const id = service.show('Alpha', { toasterId: 'alpha', duration: Infinity });
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const origin = root.querySelector<HTMLButtonElement>('[data-review-origin]');
            const external = root.querySelector<HTMLButtonElement>('[data-review-external]');
            if (!origin || !external) throw new Error('Missing external focus targets.');
            origin.focus();
            origin.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', bubbles: true }));
            await fixture.whenStable();
            expect(document.activeElement).toBe(requiredCard(id));
            if (!ownedFocus) {
                external.focus();
                await fixture.whenStable();
            }
            fixture.componentInstance.channel.set('beta');
            await fixture.whenStable();
            expect(document.activeElement).toBe(ownedFocus ? origin : external);
            expect(service.getToast(id)?.isPaused).toBe(false);
        },
    );
});

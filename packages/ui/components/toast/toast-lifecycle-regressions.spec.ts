import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';

/**
 * Unmount only Toaster and leave both external focus targets in the document. This isolates focus
 * ownership from page teardown.
 */
@Component({
    imports: [UiToasterComponent],
    template: `
        <button data-origin>Исходное действие</button>
        <button data-external>Выбранное действие</button>
        @if (mounted()) {
            <ui-toaster />
        }
    `,
})
class FocusOwnershipHost {
    readonly mounted = signal(true);
}

/**
 * Find a required button on the test page or report an invalid fixture.
 *
 * @param selector Selector for an external button or an actual Toast card.
 */
function requiredElement(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`No element matches ${selector}.`);
    return element;
}

afterEach(() => TestBed.resetTestingModule());

describe('Toast focus ownership on teardown', () => {
    it('preserves the new external focus after leaving a notification', async () => {
        const fixture = TestBed.createComponent(FocusOwnershipHost);
        await fixture.whenStable();
        TestBed.inject(UiToastService).show('Сохранено', { duration: Infinity });
        await fixture.whenStable();
        const origin = requiredElement('[data-origin]');
        const external = requiredElement('[data-external]');
        origin.focus();
        origin.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', bubbles: true }));
        expect(document.activeElement).toBe(requiredElement('[data-ui-toast-item]'));
        external.focus();
        await fixture.whenStable();
        fixture.componentInstance.mounted.set(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(external);
    });

    it('restores the original focus if the removed card still owned it', async () => {
        const fixture = TestBed.createComponent(FocusOwnershipHost);
        await fixture.whenStable();
        TestBed.inject(UiToastService).show('Сохранено', { duration: Infinity });
        await fixture.whenStable();
        const origin = requiredElement('[data-origin]');
        origin.focus();
        origin.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', bubbles: true }));
        fixture.componentInstance.mounted.set(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(origin);
    });
});

describe('Toast errors in custom promise renderers', () => {
    it.each(['success', 'successDescription', 'error', 'errorDescription'] as const)(
        'clears loading and dismisses once on a %s error',
        async (renderer) => {
            const service = TestBed.inject(UiToastService);
            const rendererError = new Error('Ошибка оформления результата');
            const operationError = new Error('Ошибка операции');
            const onDismiss = vi.fn();
            /**
             * Trigger a consumer error through the real engine. The exception must end the
             * associated loading toast.
             */
            const fail = (): string => {
                throw rendererError;
            };
            const rejected = renderer.startsWith('error');
            const operation = rejected ? Promise.reject(operationError) : Promise.resolve('Готово');
            const result = service.promise(
                operation,
                {
                    loading: 'Загрузка',
                    success: 'Готово',
                    error: 'Не удалось',
                    [renderer]: fail,
                },
                { id: 71, onDismiss },
            );
            await expect(result).rejects.toBe(rendererError);
            expect(service.toasts()).toEqual([]);
            expect(onDismiss).toHaveBeenCalledTimes(1);
            service.dismiss(71);
            expect(onDismiss).toHaveBeenCalledTimes(1);
        },
    );
});

/**
 * Explicitly replacing a pending card with the same ID should be final. The old operation must
 * still return its result to the caller.
 */
it('preserves a replacement card with the same ID when an earlier operation finishes late', async () => {
    const service = TestBed.inject(UiToastService);
    const render = vi.fn(() => 'Старый ответ');
    const pending = service.promise(
        Promise.resolve('ответ'),
        { loading: 'Идёт запрос', success: render, error: 'Ошибка' },
        { id: 15 },
    );
    service.info('Другая операция', { id: 15, duration: 10_000 });
    await expect(pending).resolves.toBe('ответ');
    expect(service.getToast(15)).toMatchObject({ title: 'Другая операция', type: 'info', duration: 10_000 });
    expect(render).not.toHaveBeenCalled();
});

/**
 * Separate consumer functions compute the title and description. The first function can already
 * dismiss the card or reuse its ID.
 */
it.each(['success', 'error'] as const)(
    'stops rendering the old operation when the %s handler replaces the notification',
    async (status) => {
        const service = TestBed.inject(UiToastService);
        const operationError = new Error('Ошибка операции');
        const id = 18;
        /**
         * Switch the queue to the next task before requesting the description.
         */
        const replace = (): string => {
            service.info('Новое задание', { id, duration: Infinity });
            return 'Старое задание';
        };
        const describeOld = vi.fn((): string => 'Описание старого задания');
        const operation = status === 'success' ? Promise.resolve('Сохранено') : Promise.reject(operationError);
        const result = service.promise(operation, {
            loading: 'Ожидание',
            success: replace,
            successDescription: describeOld,
            error: replace,
            errorDescription: describeOld,
        }, { id });
        if (status === 'success') {
            await expect(result).resolves.toBe('Сохранено');
        } else {
            await expect(result).rejects.toBe(operationError);
        }
        expect(describeOld).not.toHaveBeenCalled();
        expect(service.getToast(id)).toMatchObject({ title: 'Новое задание', type: 'info' });
    },
);

import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';
import type { UiToastRecord } from '@ui/components/toast';
import { config as rxjsConfig } from 'rxjs';

/**
 * Report visible cards from two channel receivers to the service. A mounted card beyond the visible
 * limit must not start the progress clock.
 */
@Component({
    imports: [UiToasterComponent],
    template:
        '<ui-toaster toasterId="alpha" [visibleToasts]="1" [progressBar]="true" /><ui-toaster toasterId="beta" [visibleToasts]="2" [progressBar]="true" />',
})
class BoundedProgressChannelsHost {}

/**
 * Count reads of existing public record fields during a clock update. Observe only the immutable
 * snapshot without inspecting service internals.
 *
 * @param records Snapshot of the queue of expiring records before the next clock tick.
 * @returns A function that reads the counter after visible progress updates.
 */
function countRemainingReads(records: readonly UiToastRecord[]): () => number {
    let reads = 0;
    for (const record of records) {
        const remainingMs = record.remainingMs;
        Object.defineProperty(record, 'remainingMs', {
            enumerable: true,
            get: (): number | null => {
                reads += 1;
                return remainingMs;
            },
        });
    }
    return (): number => reads;
}

afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('Toast performance with a large queue of expiring records', () => {
    it('handles 1,000 deadlines with one timer and dismisses each toast on time', () => {
        vi.useFakeTimers();
        const service = TestBed.inject(UiToastService);
        for (let index = 0; index < 1000; index += 1) {
            service.show(`Сообщение ${index}`, { duration: 10_000 });
        }
        expect(vi.getTimerCount()).toBeLessThanOrEqual(1);
        vi.advanceTimersByTime(9999);
        expect(service.toasts()).toHaveLength(1000);
        vi.advanceTimersByTime(1);
        expect(service.toasts()).toHaveLength(0);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('updates only visible service-level progress without scanning the hidden tail', () => {
        vi.useFakeTimers();
        const service = TestBed.inject(UiToastService);
        service.setConfig({ progressBar: true, visibleToasts: 3 });
        for (let index = 0; index < 1000; index += 1) {
            service.show(`Сообщение ${index}`, { duration: 10_000 });
        }
        const layout = service.layoutToasts();
        const reads = countRemainingReads(layout);
        vi.advanceTimersByTime(100);
        expect(reads()).toBeLessThanOrEqual(10);
        expect(service.layoutToasts()).toBe(layout);
        const newest = layout[0];
        if (!newest) throw new Error('Missing queue of expiring notifications.');
        expect(service.getToast(newest.id)?.remainingMs).toBe(9900);
        expect(vi.getTimerCount()).toBeLessThanOrEqual(2);
    });

    it('limits clock updates to visible cards in two mounted channels', async () => {
        const fixture = TestBed.createComponent(BoundedProgressChannelsHost);
        await fixture.whenStable();
        vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
        const service = TestBed.inject(UiToastService);
        for (let index = 0; index < 1000; index += 1) {
            service.show(`Сообщение ${index}`, {
                toasterId: index % 2 === 0 ? 'alpha' : 'beta',
                duration: 10_000,
            });
        }
        await fixture.whenStable();
        const rendered = new Set(
            Array.from(document.querySelectorAll<HTMLElement>('[data-ui-toast-item]'), (element) =>
                element.getAttribute('data-toast-id'),
            ),
        );
        const reads = countRemainingReads(
            service.layoutToasts().filter((record) => !rendered.has(String(record.id))),
        );
        vi.advanceTimersByTime(100);
        await fixture.whenStable();
        expect(reads()).toBe(0);
        expect(
            document.querySelectorAll('[data-ui-toast-item]:not([data-limited="true"])').length,
        ).toBeGreaterThan(0);
        expect(vi.getTimerCount()).toBeLessThanOrEqual(2);
    });

    it('rechecks deadlines after a callback extends a neighboring record with the same deadline', () => {
        vi.useFakeTimers();
        const service = TestBed.inject(UiToastService);
        let second = 0;
        let created = 0;
        const firstClosed = vi.fn(() => {
            service.update(second, { duration: 200 });
            created = service.show('Создана обработчиком', { duration: 50 });
        });
        const secondClosed = vi.fn();
        service.show('Первая', { duration: 100, onAutoClose: firstClosed });
        second = service.show('Вторая', { duration: 100, onAutoClose: secondClosed });
        vi.advanceTimersByTime(100);
        expect(firstClosed).toHaveBeenCalledOnce();
        expect(service.getToast(second)).toBeDefined();
        expect(service.getToast(created)).toBeDefined();
        expect(vi.getTimerCount()).toBe(1);
        vi.advanceTimersByTime(50);
        expect(service.getToast(created)).toBeUndefined();
        expect(service.getToast(second)).toBeDefined();
        vi.advanceTimersByTime(150);
        expect(secondClosed).toHaveBeenCalledOnce();
        expect(service.toasts()).toHaveLength(0);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('splits delays beyond the browser timer limit without dismissing early', () => {
        vi.useFakeTimers();
        const service = TestBed.inject(UiToastService);
        const limit = 2_147_483_647;
        const id = service.show('Долгая операция', { duration: limit + 1000 });
        expect(vi.getTimerCount()).toBe(1);
        vi.advanceTimersByTime(limit);
        expect(service.getToast(id)).toBeDefined();
        expect(vi.getTimerCount()).toBe(1);
        vi.advanceTimersByTime(999);
        expect(service.getToast(id)).toBeDefined();
        vi.advanceTimersByTime(1);
        expect(service.getToast(id)).toBeUndefined();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('lets a callback microtask extend a newly created record before the next native timer', async () => {
        vi.useFakeTimers();
        let wall = 1000;
        vi.spyOn(Date, 'now').mockImplementation(() => wall);
        const service = TestBed.inject(UiToastService);
        let created = 0;
        const closed = vi.fn();
        service.show('Исходная запись', {
            duration: 100,
            onAutoClose: () => {
                created = service.show('Новая запись', { duration: 10, onAutoClose: closed });
                queueMicrotask(() => service.update(created, { duration: 1000 }));
                // Advance wall time during synchronous work without ending the native callback. Its
                // microtask must run before the next timer.
                wall += 20;
            },
        });
        wall = 1100;
        await vi.advanceTimersByTimeAsync(100);
        expect(closed).not.toHaveBeenCalled();
        expect(service.getToast(created)?.remainingMs).toBe(1000);
    });

    it('allows a microtask before dismissing an existing neighbor with the same deadline', async () => {
        vi.useFakeTimers();
        const service = TestBed.inject(UiToastService);
        let peer = 0;
        const closed = vi.fn();
        service.show('Первая запись', {
            duration: 100,
            onAutoClose: () => queueMicrotask(() => service.update(peer, { duration: 1000 })),
        });
        peer = service.show('Существующий сосед', { duration: 100, onAutoClose: closed });
        await vi.advanceTimersByTimeAsync(100);
        expect(closed).not.toHaveBeenCalled();
        expect(service.getToast(peer)?.remainingMs).toBe(1000);
    });

    it.each(['clear', 'destroy'] as const)(
        'cancels a pending neighbor on %s from a callback microtask',
        async (action) => {
            vi.useFakeTimers();
            const service = TestBed.inject(UiToastService);
            const closed = vi.fn();
            service.show('Владелец callback', {
                duration: 100,
                onAutoClose: () =>
                    queueMicrotask(() => {
                        if (action === 'clear') service.clearAll();
                        else TestBed.resetTestingModule();
                    }),
            });
            service.show('Отменяемый сосед', { duration: 100, onAutoClose: closed });
            await vi.advanceTimersByTimeAsync(101);
            expect(closed).not.toHaveBeenCalled();
            expect(service.toasts()).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);
        },
    );

    it('keeps the next deadline and releases resources after an onAutoClose exception', async () => {
        vi.useFakeTimers();
        const service = TestBed.inject(UiToastService);
        const previousHandler = rxjsConfig.onUnhandledError;
        const report = vi.fn();
        const error = new Error('Ошибка пользовательского auto-close callback');
        rxjsConfig.onUnhandledError = report;
        try {
            service.show('Ошибка callback', {
                duration: 100,
                onAutoClose: () => {
                    throw error;
                },
            });
            const closed = vi.fn();
            service.show('Независимый сосед', { duration: 100, onAutoClose: closed });
            await vi.advanceTimersByTimeAsync(101);
            expect(report).toHaveBeenCalledExactlyOnceWith(error);
            expect(closed).toHaveBeenCalledOnce();
            expect(service.toasts()).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);
        } finally {
            rxjsConfig.onUnhandledError = previousHandler;
        }
    });

    it('updates the remaining time when a hidden record becomes visible', () => {
        vi.useFakeTimers();
        const service = TestBed.inject(UiToastService);
        service.setConfig({ progressBar: true, visibleToasts: 1 });
        const hidden = service.show('Скрытая запись', { duration: 1000 });
        const front = service.show('Передняя запись', { duration: 1000 });
        vi.advanceTimersByTime(500);
        service.dismiss(front);
        expect(service.getToast(hidden)?.remainingMs).toBe(500);
        vi.advanceTimersByTime(500);
        expect(service.toasts()).toHaveLength(0);
    });

    it('preserves deadline order across updates, removals, and independent pauses', () => {
        vi.useFakeTimers();
        const service = TestBed.inject(UiToastService);
        const closed: string[] = [];
        const first = service.show('A', { duration: 400, onAutoClose: () => closed.push('A') });
        const removed = service.show('B', { duration: 50, onAutoClose: () => closed.push('B') });
        const earlier = service.show('C', { duration: 250, onAutoClose: () => closed.push('C') });
        const paused = service.show('D', { duration: 100, onAutoClose: () => closed.push('D') });
        const later = service.show('E', { duration: 300, onAutoClose: () => closed.push('E') });
        const updated = service.show('F', { duration: 150, onAutoClose: () => closed.push('F') });
        service.update(earlier, { duration: 25 });
        service.pause(paused);
        service.dismiss(removed);
        vi.advanceTimersByTime(25);
        expect(closed).toEqual(['C']);
        service.resume(paused);
        service.update(updated, { duration: 350 });
        vi.advanceTimersByTime(100);
        expect(closed).toEqual(['C', 'D']);
        service.pause(later);
        vi.advanceTimersByTime(275);
        expect(closed).toEqual(['C', 'D', 'F', 'A']);
        expect(service.getToast(first)).toBeUndefined();
        expect(service.getToast(later)?.remainingMs).toBe(175);
        service.resume(later);
        vi.advanceTimersByTime(175);
        expect(closed).toEqual(['C', 'D', 'F', 'A', 'E']);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('stops progress after the last host unmounts while retaining hidden channel deadlines', async () => {
        const fixture = TestBed.createComponent(BoundedProgressChannelsHost);
        await fixture.whenStable();
        vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
        const intervals = vi.spyOn(globalThis, 'setInterval');
        const service = TestBed.inject(UiToastService);
        service.show('Alpha', { toasterId: 'alpha', duration: 1000 });
        service.show('Beta', { toasterId: 'beta', duration: 1000 });
        await fixture.whenStable();
        expect(vi.getTimerCount()).toBe(2);
        const progressIndex = intervals.mock.calls.findIndex(([, delay]) => delay === 100);
        const progressTimer = intervals.mock.results[progressIndex];
        if (progressTimer?.type !== 'return') throw new Error('The shared progress clock did not start.');
        const clears = vi.spyOn(globalThis, 'clearInterval');
        fixture.destroy();
        // jsdom uses its own 16.7 ms RAF interval for animate.leave. Check progress cleanup
        // specifically at the native timer boundary.
        expect(clears).toHaveBeenCalledWith(progressTimer.value);
        expect(service.toasts()).toHaveLength(2);
        vi.advanceTimersByTime(1000);
        expect(service.toasts()).toHaveLength(0);
        expect(vi.getTimerCount()).toBe(0);
    });
});

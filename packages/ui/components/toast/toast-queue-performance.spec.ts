import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiToasterComponent, UiToastItemComponent, UiToastService } from '@ui/components/toast';

/**
 * Render progress without manually triggering change detection. Layout and clock updates must work
 * independently in a zoneless app.
 */
@Component({ imports: [UiToasterComponent], template: '<ui-toaster [progressBar]="true" />' })
class ProgressClockHost {}

afterEach(() => TestBed.resetTestingModule());

describe('Toast large queue index', () => {
    it('avoids rereading existing IDs when adding a notification', () => {
        const service = TestBed.inject(UiToastService);
        for (let index = 0; index < 1000; index++) {
            service.show(`Задача ${index}`, { id: index, duration: Infinity });
        }
        let previousIdReads = 0;
        for (const record of service.toasts()) {
            const id = record.id;
            Object.defineProperty(record, 'id', {
                get: () => {
                    previousIdReads++;
                    return id;
                },
            });
        }
        service.show('Новая задача', { id: 1001, duration: Infinity });
        expect(previousIdReads).toBe(0);
        expect(service.toasts()).toHaveLength(1001);
    });

    it('preserves synchronous immutable snapshots and updates records in place without reordering', () => {
        const service = TestBed.inject(UiToastService);
        const first = service.show('Первая', { duration: Infinity });
        const initial = service.toasts();
        const second = service.show('Вторая', { duration: Infinity });
        service.update(first, { title: 'Обновлена' });
        expect(initial.map((record) => record.title)).toEqual(['Первая']);
        expect(service.toasts().map((record) => record.id)).toEqual([second, first]);
        expect(service.toasts().map((record) => record.title)).toEqual(['Вторая', 'Обновлена']);
        service.dismiss(second);
        expect(service.toasts().map((record) => record.id)).toEqual([first]);
    });

    it('retains the structural snapshot on a progress tick without measuring the persistent tail', () => {
        vi.useFakeTimers();
        try {
            const service = TestBed.inject(UiToastService);
            service.setConfig({ progressBar: true });
            for (let index = 0; index < 1000; index++) {
                service.show(`Задача ${index}`, { duration: Infinity });
            }
            const active = service.show('Работающий таймер', { duration: 10_000 });
            const layout = service.layoutToasts();
            const newest = layout[0];
            if (!newest) throw new Error('Missing queue.');
            const newestId = newest.id;
            let geometryReads = 0;
            for (const record of layout) {
                if (record.id === active) continue;
                const position = record.position;
                Object.defineProperty(record, 'position', {
                    get: () => {
                        geometryReads++;
                        return position;
                    },
                });
            }
            vi.advanceTimersByTime(100);
            expect(service.layoutToasts()).toBe(layout);
            expect(service.getToast(newestId)?.remainingMs).toBe(9900);
            expect(geometryReads).toBe(0);
        } finally {
            TestBed.resetTestingModule();
            vi.useRealTimers();
        }
    });

    it('prioritizes content passed to an individual card over the engine record', async () => {
        const service = TestBed.inject(UiToastService);
        const id = service.show('Текст сервиса', { duration: Infinity });
        const record = service.getToast(id);
        if (!record) throw new Error('Missing record.');
        const fixture = TestBed.createComponent(UiToastItemComponent);
        fixture.componentRef.setInput('toast', { ...record, title: 'Переданный текст карточки' });
        fixture.componentRef.setInput('position', 'bottom-right');
        fixture.componentRef.setInput('index', 0);
        fixture.componentRef.setInput('expanded', true);
        fixture.componentRef.setInput('offset', 0);
        fixture.componentRef.setInput('frontHeight', 78);
        fixture.componentRef.setInput('progressBar', false);
        await fixture.whenStable();
        expect(fixture.nativeElement.querySelector('h2')?.textContent).toBe(
            'Переданный текст карточки',
        );
    });

    it('updates progress in the DOM on a clock tick without rebuilding the layout', async () => {
        const fixture = TestBed.createComponent(ProgressClockHost);
        await fixture.whenStable();
        // The RxJS clock uses an interval. Keep native setTimeout and requestAnimationFrame for
        // Angular so whenStable can complete normally.
        vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
        try {
            const service = TestBed.inject(UiToastService);
            service.show('Сохранено', { duration: 1000 });
            await fixture.whenStable();
            const progress = document.querySelector<HTMLElement>('[data-ui-toast-progress]');
            const layout = service.layoutToasts();
            expect(progress?.style.transform).toBe('scaleX(1)');
            vi.advanceTimersByTime(100);
            await fixture.whenStable();
            expect(progress?.style.transform).toBe('scaleX(0.9)');
            expect(service.layoutToasts()).toBe(layout);
        } finally {
            TestBed.resetTestingModule();
            vi.useRealTimers();
        }
    });
});

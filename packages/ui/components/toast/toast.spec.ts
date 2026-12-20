import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { firstValueFrom, timer } from 'rxjs';
import {
    UI_TOAST_POSITIONS,
    UiToasterComponent,
    UiToastService,
    createToastId,
} from '@ui/components/toast';
import type { UiToastPosition, UiToastRecord } from '@ui/components/toast';
import { observeDomListeners, ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/** Control only the timer clock in service tests and keep Angular scheduling intact. */
describe('Toast timers and lifecycle', () => {
    const pauseOwner = Symbol();
    let service: UiToastService;
    beforeEach(() => {
        vi.useFakeTimers();
        service = TestBed.inject(UiToastService);
    });
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.useRealTimers();
    });

    /** Find a record by ID or report a fixture error. */
    function record(id: number): UiToastRecord {
        const toast = service.toasts().find((toast) => toast.id === id);
        if (!toast) throw new Error(`Missing notification with ID ${id}.`);
        return toast;
    }

    it('skips timer-driven signal updates when the progress bar is off', () => {
        const id = service.show('Сохранено');
        const snapshot = service.toasts();
        vi.advanceTimersByTime(4900);
        expect(service.toasts()).toBe(snapshot);
        expect(record(id).isPaused).toBe(false);
        vi.advanceTimersByTime(100);
        expect(service.toasts()).toHaveLength(0);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('stops the progress ticker as soon as the last active toast is removed even if paused records remain', () => {
        service.setConfig({ progressBar: true });
        const paused = service.show('На паузе', { duration: 60_000 });
        service.pause(paused);
        const active = service.show('Активное', { duration: 60_000 });
        expect(vi.getTimerCount()).toBe(2);
        service.dismiss(active);
        expect(record(paused).isPaused).toBe(true);
        // Keep paused state available for resume without running a close timer or updating the
        // Angular signal periodically.
        expect(vi.getTimerCount()).toBe(0);
    });

    it('cancels all timers on service teardown and rejects late operation results', async () => {
        service.setConfig({ progressBar: true });
        for (let index = 0; index < 100; index += 1) {
            service.show(`Операция ${index}`, { duration: 60_000 });
        }
        let resolveOperation: ((value: string) => void) | undefined;
        const operation = new Promise<string>((resolve) => {
            resolveOperation = resolve;
        });
        const result = service.promise(operation, {
            loading: 'Выполняется',
            success: 'Завершено',
            error: 'Ошибка',
        });
        // Use one deadline timer and one visible progress clock regardless of queue size.
        expect(vi.getTimerCount()).toBe(2);
        TestBed.resetTestingModule();
        expect(vi.getTimerCount()).toBe(0);
        expect(service.toasts()).toEqual([]);
        resolveOperation?.('Готово');
        await expect(result).resolves.toBe('Готово');
        expect(service.toasts()).toEqual([]);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('keeps the original duration across repeated pause and resume calls', () => {
        const id = service.show('Сохранено', { duration: 1000 });
        vi.advanceTimersByTime(200);
        service.pause(id);
        vi.advanceTimersByTime(300);
        service.pause(id);
        expect(record(id).remainingMs).toBe(800);
        service.resume(id);
        vi.advanceTimersByTime(300);
        service.resume(id);
        vi.advanceTimersByTime(499);
        expect(service.toasts()).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(service.toasts()).toHaveLength(0);
    });

    it('tracks hover, focus, manual pause, and window blur independently', () => {
        const id = service.show('Сохранено', { duration: 1000 });
        service.setPositionPaused('bottom-right', true, 'hover', '', pauseOwner);
        service.setPositionPaused('bottom-right', true, 'focus', '', pauseOwner);
        service.pause(id);
        window.dispatchEvent(new Event('blur'));
        service.setPositionPaused('bottom-right', false, 'hover', '', pauseOwner);
        service.setPositionPaused('bottom-right', false, 'focus', '', pauseOwner);
        service.resume(id);
        vi.advanceTimersByTime(2000);
        expect(record(id).isPaused).toBe(true);
        window.dispatchEvent(new Event('focus'));
        vi.advanceTimersByTime(1000);
        expect(service.toasts()).toHaveLength(0);
    });

    it('keeps the expanded stack paused when adding a card or updating a loading toast', () => {
        service.setPositionPaused('bottom-right', true, 'hover', '', pauseOwner);
        const id = service.loading('Загрузка');
        service.update(id, { type: 'success', title: 'Готово', duration: 500 });
        const second = service.show('Новое', { duration: 500 });
        expect(record(id).isPaused).toBe(true);
        expect(record(second).isPaused).toBe(true);
        vi.advanceTimersByTime(1000);
        expect(service.toasts()).toHaveLength(2);
        service.setPositionPaused('bottom-right', false, 'hover', '', pauseOwner);
        vi.advanceTimersByTime(500);
        expect(service.toasts()).toHaveLength(0);
    });

    it('pauses notifications independently by position', () => {
        const left = service.show('Слева', { position: 'top-left', duration: 100 });
        service.show('Справа', { position: 'top-right', duration: 100 });
        service.setPositionPaused('top-left', true, 'hover', '', pauseOwner);
        vi.advanceTimersByTime(100);
        expect(service.toasts().map((toast) => toast.id)).toEqual([left]);
    });

    it('toggles the progress bar without restarting automatic dismissal', () => {
        const id = service.show('Сохранено', { duration: 1000 });
        service.setConfig({ progressBar: true });
        vi.advanceTimersByTime(200);
        expect(record(id).remainingMs).toBe(800);
        service.setConfig({ progressBar: false });
        const snapshot = service.toasts();
        vi.advanceTimersByTime(700);
        expect(service.toasts()).toBe(snapshot);
        vi.advanceTimersByTime(100);
        expect(service.toasts()).toHaveLength(0);
    });

    it('changes loading to error when the promise factory throws synchronously', async () => {
        const error = new Error('Сеть недоступна');
        await expect(
            service.promise(
                () => {
                    throw error;
                },
                {
                    loading: 'Загрузка',
                    success: 'Готово',
                    error: 'Не удалось загрузить',
                },
            ),
        ).rejects.toBe(error);
        expect(service.toasts()[0]?.type).toBe('error');
        expect(service.toasts()[0]?.duration).toBe(5000);
    });

    it('keeps a dismissed loading toast hidden after its promise resolves', async () => {
        /** Complete the request manually after removing the corresponding notification. */
        let complete: (value: string) => void = () => undefined;
        const request = service.promise(
            new Promise<string>((resolve) => {
                complete = resolve;
            }),
            {
                loading: 'Загрузка',
                success: (value) => value,
                error: 'Ошибка',
            },
        );
        service.dismiss();
        complete('Готово');
        await expect(request).resolves.toBe('Готово');
        expect(service.toasts()).toHaveLength(0);
    });

    it('prevents recursive dismissal from inside a callback', () => {
        const onDismiss = vi.fn((toast: Readonly<UiToastRecord>) => service.dismiss(toast.id));
        const id = service.show('Сохранено', { onDismiss });
        service.dismiss(id);
        expect(onDismiss).toHaveBeenCalledOnce();
        expect(service.toasts()).toHaveLength(0);
    });

    it('clears every timer and window listener on service teardown', () => {
        service.setConfig({ progressBar: true });
        service.show('Сохранено');
        TestBed.resetTestingModule();
        expect(vi.getTimerCount()).toBe(0);
        window.dispatchEvent(new Event('focus'));
        expect(vi.getTimerCount()).toBe(0);
    });

    it('generates unique safe integer IDs for large queues', () => {
        const ids = Array.from({ length: 10000 }, () => createToastId());
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids.every(Number.isSafeInteger)).toBe(true);
    });

    it('retains manual and other interaction pauses after gesture release', () => {
        const id = service.show('Сохранено', { duration: 1000 });
        vi.advanceTimersByTime(200);
        service.pause(id);
        const releaseFirst = service.pauseForInteraction(id);
        const releaseSecond = service.pauseForInteraction(id);
        releaseFirst();
        releaseFirst();
        service.resume(id);
        vi.advanceTimersByTime(2000);
        expect(record(id).remainingMs).toBe(800);
        releaseSecond();
        vi.advanceTimersByTime(800);
        expect(service.toasts()).toHaveLength(0);
    });

    it('keeps loading toasts open even when an update sets a finite duration', () => {
        const id = service.show('Подготовка');
        service.update(id, { type: 'loading', duration: 100 });
        vi.advanceTimersByTime(5000);
        expect(record(id).duration).toBe(Infinity);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('ignores an old promise result after another notification reuses its ID', async () => {
        /** Resolve the previous request only after its ID has been reused. */
        let complete: (value: string) => void = () => undefined;
        const request = service.promise(
            new Promise<string>((resolve) => {
                complete = resolve;
            }),
            {
                loading: 'Загрузка',
                success: 'Старый результат',
                error: 'Ошибка',
            },
            { id: 42 },
        );
        service.dismiss(42);
        service.show('Новая запись', { id: 42 });
        complete('Готово');
        await request;
        expect(record(42).title).toBe('Новая запись');
    });

    it('handles long durations without overflowing the browser timer', () => {
        const duration = 2_147_483_647 + 1000;
        const id = service.show('Длительное ожидание', { duration });
        vi.advanceTimersByTime(2_147_483_647);
        expect(record(id).title).toBe('Длительное ожидание');
        vi.advanceTimersByTime(999);
        expect(service.toasts()).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(service.toasts()).toHaveLength(0);
    });

    it('stops the shared progress timer when every card is manually paused', () => {
        service.setConfig({ progressBar: true });
        const id = service.show('Сохранено');
        service.pause(id);
        expect(vi.getTimerCount()).toBe(0);
        service.setConfig({ progressBar: true });
        expect(vi.getTimerCount()).toBe(0);
    });

    it('preserves records created by dismissal callbacks during bulk dismissal', () => {
        service.show('Первое', { onDismiss: () => service.show('Результат') });
        service.show('Второе');
        service.dismiss();
        expect(service.toasts().map((toast) => toast.title)).toEqual(['Результат']);
    });

    it('tracks pause and resume for indefinite loading without starting timers', () => {
        const id = service.loading('Загрузка');
        service.setPositionPaused('bottom-right', true, 'focus', '', pauseOwner);
        expect(record(id).isPaused).toBe(true);
        service.setPositionPaused('bottom-right', false, 'focus', '', pauseOwner);
        expect(record(id).isPaused).toBe(false);
        service.pause(id);
        expect(record(id).isPaused).toBe(true);
        service.resume(id);
        expect(record(id).isPaused).toBe(false);
        expect(vi.getTimerCount()).toBe(0);
    });
});

/** Provide a minimal app to test the portal, events, and focus restoration. */
@Component({
    imports: [UiToasterComponent],
    template:
        '<button data-trigger type="button">Начало</button><ui-toaster [duration]="duration" [collapsedOffset]="peek()" />',
})
class ToastHost {
    readonly duration = Infinity;
    readonly peek = signal(12);
}

/** Model a shared mobile stack with runtime translations for accessible labels. */
@Component({
    imports: [UiToasterComponent],
    template: `
        <ui-toaster
            [duration]="duration"
            [expand]="true"
            [visibleToasts]="10"
            [showClearAllButton]="true"
            ariaLabel="Events"
            clearAllLabel="Remove all"
            closeLabel="Dismiss"
            fullTextLabel="Full text"
        />
    `,
})
class ResponsiveToastHost {
    readonly duration = Infinity;
}

/** The portal must inherit context from its declaration site as well as body. */
@Component({
    imports: [UiToasterComponent],
    template: `
        <section [class]="theme()">
            <ui-toaster
                [style.--popover]="surface()"
                [attr.dir]="direction()"
                [attr.lang]="language()"
            />
        </section>
    `,
})
class LocalToastContextHost {
    readonly theme = signal('dark');
    readonly surface = signal('#112233');
    readonly direction = signal('rtl');
    readonly language = signal('ar');
}

describe('Mobile toast positions and system labels', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('combines horizontal positions into one stack at each edge while preserving order and the original model', async () => {
        vi.stubGlobal('innerWidth', 390);
        const fixture = TestBed.createComponent(ResponsiveToastHost);
        const service = TestBed.inject(UiToastService);
        await fixture.whenStable();
        const left = service.show('Слева', { position: 'bottom-left' });
        const right = service.show('Справа', { position: 'bottom-right' });
        const center = service.show('В центре', { position: 'bottom-center' });
        const top = service.show('Сверху', { position: 'top-left' });
        await fixture.whenStable();
        const stack = document.querySelector<HTMLElement>('[data-position="bottom-center"]');
        const ids = [...(stack?.querySelectorAll<HTMLElement>('[data-toast-id]') ?? [])].map(
            (card) => Number(card.getAttribute('data-toast-id')),
        );
        expect(ids).toEqual([center, right, left]);
        expect(
            document
                .querySelector(`[data-toast-id="${top}"]`)
                ?.parentElement?.getAttribute('data-position'),
        ).toBe('top-center');
        expect(
            document.querySelector('[data-position="bottom-left"]')?.getAttribute('aria-hidden'),
        ).toBe('true');
        expect(service.toasts().find((toast) => toast.id === left)?.position).toBe('bottom-left');
        const cards = [...(stack?.querySelectorAll<HTMLElement>('[data-ui-toast-item]') ?? [])];
        expect(
            new Set(cards.map((card) => card.style.getPropertyValue('--ui-toast-transform'))).size,
        ).toBe(3);
        expect(stack?.getAttribute('aria-label')).toBe('Events');
        expect(cards[0]?.querySelector('[data-ui-toast-close]')?.getAttribute('aria-label')).toBe(
            'Dismiss',
        );
        const clear = stack?.querySelector<HTMLButtonElement>('[data-ui-toast-clear]');
        expect(clear?.textContent).toBe('Remove all');
        clear?.click();
        expect(service.toasts().map((toast) => toast.id)).toEqual([top]);
    });

    it('pauses all source positions on hover over a shared stack and resumes them on resize to desktop', async () => {
        vi.stubGlobal('innerWidth', 390);
        const fixture = TestBed.createComponent(ResponsiveToastHost);
        const service = TestBed.inject(UiToastService);
        await fixture.whenStable();
        service.show('Слева', { position: 'bottom-left', duration: 60_000 });
        service.show('Справа', { position: 'bottom-right', duration: 60_000 });
        await fixture.whenStable();
        const stack = document.querySelector<HTMLElement>('[data-position="bottom-center"]');
        const enter = new MouseEvent('pointerenter');
        Object.defineProperty(enter, 'pointerType', { value: 'mouse' });
        stack?.dispatchEvent(enter);
        expect(service.toasts().every((toast) => toast.isPaused)).toBe(true);
        vi.stubGlobal('innerWidth', 1280);
        window.dispatchEvent(new Event('resize'));
        await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
        await fixture.whenStable();
        expect(service.toasts().every((toast) => !toast.isPaused)).toBe(true);
        expect(
            document.querySelector('[data-position="bottom-left"] [data-ui-toast-item]'),
        ).not.toBeNull();
        expect(
            document.querySelector('[data-position="bottom-right"] [data-ui-toast-item]'),
        ).not.toBeNull();
    });

    it('merges only the overlapping row on tablets and keeps positions separate where they fit', async () => {
        vi.stubGlobal('innerWidth', 1024);
        const nativeWidth = Object.getOwnPropertyDescriptor(
            HTMLElement.prototype,
            'clientWidth',
        )?.get;
        // A 1,024 px viewport has two 32 px offsets. Three 384 px regions overlap, but a left and
        // right pair and a single top-left region fit independently.
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.hasAttribute('data-ui-toaster-bounds')
                ? 960
                : (nativeWidth?.call(this) ?? 0);
        });
        const fixture = TestBed.createComponent(ResponsiveToastHost);
        const service = TestBed.inject(UiToastService);
        await fixture.whenStable();
        const left = service.show('Слева', { position: 'bottom-left' });
        const right = service.show('Справа', { position: 'bottom-right' });
        const top = service.show('Сверху', { position: 'top-left' });
        await fixture.whenStable();
        expect(
            document
                .querySelector(`[data-toast-id="${left}"]`)
                ?.parentElement?.getAttribute('data-position'),
        ).toBe('bottom-left');
        expect(
            document
                .querySelector(`[data-toast-id="${right}"]`)
                ?.parentElement?.getAttribute('data-position'),
        ).toBe('bottom-right');
        const center = service.show('Центр', { position: 'bottom-center' });
        await fixture.whenStable();
        for (const id of [left, center, right]) {
            expect(
                document
                    .querySelector(`[data-toast-id="${id}"]:not(.ui-toast-leave)`)
                    ?.parentElement?.getAttribute('data-position'),
            ).toBe('bottom-center');
        }
        expect(
            document
                .querySelector(`[data-toast-id="${top}"]`)
                ?.parentElement?.getAttribute('data-position'),
        ).toBe('top-left');
        service.dismiss(center);
        await fixture.whenStable();
        expect(
            document
                .querySelector(`[data-toast-id="${left}"]:not(.ui-toast-leave)`)
                ?.parentElement?.getAttribute('data-position'),
        ).toBe('bottom-left');
        expect(
            document
                .querySelector(`[data-toast-id="${right}"]:not(.ui-toast-leave)`)
                ?.parentElement?.getAttribute('data-position'),
        ).toBe('bottom-right');
    });

    it('preserves and updates the local theme, CSS tokens, direction, and language after moving to body', async () => {
        const fixture = TestBed.createComponent(LocalToastContextHost);
        await fixture.whenStable();
        const portal = document.querySelector<HTMLElement>('[data-ui-toaster-portal]');
        expect(portal?.classList.contains('dark')).toBe(true);
        expect(portal?.style.getPropertyValue('--popover')).toBe('#112233');
        expect(portal?.dir).toBe('rtl');
        expect(portal?.lang).toBe('ar');

        fixture.componentInstance.theme.set('light');
        fixture.componentInstance.surface.set('#ffffff');
        fixture.componentInstance.direction.set('ltr');
        fixture.componentInstance.language.set('en');
        await fixture.whenStable();
        await Promise.resolve();
        expect(portal?.classList.contains('dark')).toBe(false);
        expect(portal?.classList.contains('light')).toBe(true);
        expect(portal?.style.getPropertyValue('--popover')).toBe('#ffffff');
        expect(portal?.dir).toBe('ltr');
        expect(portal?.lang).toBe('en');
        fixture.componentInstance.language.set('');
        await fixture.whenStable();
        await Promise.resolve();
        expect(portal?.hasAttribute('lang')).toBe(true);
        expect(portal?.getAttribute('lang')).toBe('');
        fixture.destroy();
        expect(document.querySelector('[data-ui-toaster-portal]')).toBeNull();
    });

    it('ignores a late pointerleave from the previous stack while the new stack is paused', async () => {
        vi.stubGlobal('innerWidth', 1280);
        const fixture = TestBed.createComponent(ResponsiveToastHost);
        const service = TestBed.inject(UiToastService);
        await fixture.whenStable();
        const previous = service.show('Прежняя', { position: 'bottom-left', duration: 60_000 });
        const current = service.show('Текущая', { position: 'top-right', duration: 60_000 });
        await fixture.whenStable();
        for (const position of ['bottom-left', 'top-right']) {
            const enter = new MouseEvent('pointerenter');
            Object.defineProperty(enter, 'pointerType', { value: 'mouse' });
            document.querySelector(`[data-position="${position}"]`)?.dispatchEvent(enter);
        }
        document
            .querySelector('[data-position="bottom-left"]')
            ?.dispatchEvent(new MouseEvent('pointerleave'));
        await firstValueFrom(timer(150));
        expect(service.toasts().find((toast) => toast.id === previous)?.isPaused).toBe(false);
        expect(service.toasts().find((toast) => toast.id === current)?.isPaused).toBe(true);
    });
});

/** Supply only the measurements missing in jsdom and keep native events and DOM nodes. */
describe('Toaster geometry and interaction', () => {
    let fixture: ComponentFixture<ToastHost>;
    let service: UiToastService;
    let root: HTMLElement;
    beforeEach(async () => {
        fixture = TestBed.createComponent(ToastHost);
        root = document.body;
        service = TestBed.inject(UiToastService);
        await fixture.whenStable();
    });
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    /** Find the card in body where the component mounts its portal. */
    function card(id: number): HTMLElement {
        const result = root.querySelector<HTMLElement>(`[data-toast-id="${id}"]`);
        if (!result) throw new Error(`Missing card with ID ${id}.`);
        return result;
    }
    /** Find a required test button without an unsafe type assertion. */
    function button(element: HTMLElement, selector: string): HTMLButtonElement {
        const result = element.querySelector<HTMLButtonElement>(selector);
        if (!result) throw new Error(`No button matches ${selector}.`);
        return result;
    }
    /** Dispatch a DOM pointer event and supply only the APIs missing in jsdom. */
    function pointer(
        element: HTMLElement,
        name: string,
        x: number,
        y: number,
        target?: Element,
    ): void {
        // jsdom lacks PointerEvent. Add only pointer-specific fields to MouseEvent.
        const event = new MouseEvent(name, { bubbles: true, button: 0, clientX: x, clientY: y });
        Object.defineProperties(event, {
            pointerId: { value: 1 },
            pointerType: { value: 'touch' },
            isPrimary: { value: true },
        });
        (target ?? element).dispatchEvent(event);
    }

    it('retains containers for exit animation after the last card is removed', async () => {
        const id = service.show('Сохранено');
        await fixture.whenStable();
        expect(card(id).querySelector('[data-ui-toast-close]')).not.toBeNull();
        service.dismiss(id);
        await fixture.whenStable();
        expect(root.querySelectorAll('[data-ui-toaster-viewport]')).toHaveLength(6);
        expect(
            root.querySelector('[data-position="bottom-right"]')?.getAttribute('aria-hidden'),
        ).toBe('true');
    });

    it('releases the portal, pause state, and global listeners across repeated teardown during a gesture', async () => {
        fixture.destroy();
        vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
        const documentListeners = observeDomListeners(document, [
            'keydown',
            'pointerdown',
            'pointerup',
            'pointercancel',
        ]);
        const windowListeners = observeDomListeners(window, ['resize']);
        try {
            for (let cycle = 0; cycle < 12; cycle += 1) {
                fixture = TestBed.createComponent(ToastHost);
                await fixture.whenStable();
                const id = service.show(`Цикл ${cycle}`);
                await fixture.whenStable();
                pointer(card(id), 'pointerdown', 10, 10);
                expect(service.toasts().find((toast) => toast.id === id)?.isPaused).toBe(true);
                fixture.destroy();

                expect(root.querySelector('[data-ui-toaster-portal]')).toBeNull();
                expect(documentListeners.remaining()).toEqual([]);
                expect(windowListeners.remaining()).toEqual([]);
                expect(
                    ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0),
                ).toBe(true);
                expect(service.toasts().find((toast) => toast.id === id)?.isPaused).toBe(false);
                service.clearAll();
            }
        } finally {
            TestBed.resetTestingModule();
            documentListeners.restore();
            windowListeners.restore();
            vi.unstubAllGlobals();
            ResizeObserverProbe.instances.length = 0;
        }
    });

    it('bounds the DOM, hides actions on cards behind the front one, and respects collapsedOffset', async () => {
        fixture.componentInstance.peek.set(20);
        for (let index = 0; index < 30; index++) service.show(`Запись ${index}`);
        await fixture.whenStable();
        const cards = root.querySelectorAll<HTMLElement>('[data-ui-toast-item]');
        expect(cards).toHaveLength(4);
        expect(cards[0]?.hasAttribute('inert')).toBe(false);
        expect(cards[1]?.hasAttribute('inert')).toBe(true);
        expect(cards[3]?.getAttribute('data-limited')).toBe('true');
        expect(cards[1]?.style.getPropertyValue('--ui-toast-transform')).toContain('scale(0.9)');
        const y = cards[1]?.style
            .getPropertyValue('--ui-toast-transform')
            .match(/translateY\(([-.\d]+)px\)/)?.[1];
        expect(Number(y)).toBeCloseTo(-27.8);
    });

    it('retains each entering card\'s initial state as older cards leave simultaneously', async () => {
        const measurements: {
            readonly id: string | null;
            readonly entering: boolean;
            readonly direction: string;
        }[] = [];
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            if (!this.hasAttribute('data-ui-toast-content')) return 0;
            const element = this.closest<HTMLElement>('[data-ui-toast-item]');
            if (element) {
                measurements.push({
                    id: element.getAttribute('data-toast-id'),
                    entering: element.hasAttribute('data-entering'),
                    direction: element.style.getPropertyValue('--ui-toast-enter-y'),
                });
            }
            return 76;
        });
        for (let index = 0; index < 8; index++) {
            const id = service.show(`Вход ${index}`, { position: 'top-left' });
            await fixture.whenStable();
            expect(card(id).hasAttribute('data-entering')).toBe(false);
        }
        expect(new Set(measurements.map((entry) => entry.id)).size).toBe(8);
        expect(measurements.every((entry) => entry.entering && entry.direction === '-150%')).toBe(
            true,
        );
    });

    it('preserves the card and current focus on Escape or F6 during IME composition', async () => {
        const id = service.show('Составной ввод');
        await fixture.whenStable();
        card(id).focus();
        for (const key of ['Escape', 'F6']) {
            const event = new KeyboardEvent('keydown', {
                key,
                isComposing: true,
                bubbles: true,
                cancelable: true,
            });
            document.dispatchEvent(event);
            await fixture.whenStable();
            expect(event.defaultPrevented).toBe(false);
            expect(service.toasts().map((toast) => toast.id)).toEqual([id]);
            expect(document.activeElement).toBe(card(id));
        }
    });

    it('expands the stack on F6 and dismisses the current card and advances focus on Escape', async () => {
        const first = service.show('Первое');
        service.show('Второе');
        await fixture.whenStable();
        const trigger = button(root, '[data-trigger]');
        trigger.focus();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', bubbles: true }));
        await fixture.whenStable();
        expect(document.activeElement?.hasAttribute('data-ui-toast-item')).toBe(true);
        expect(
            root.querySelector('[data-position="bottom-right"]')?.getAttribute('data-expanded'),
        ).toBe('true');
        expect(root.querySelectorAll('[data-ui-toast-item][inert]')).toHaveLength(0);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await fixture.whenStable();
        expect(service.toasts().map((toast) => toast.id)).toEqual([first]);
        expect(document.activeElement).toBe(card(first));
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await fixture.whenStable();
        expect(service.toasts()).toHaveLength(0);
        expect(document.activeElement).toBe(trigger);
    });

    it.each(UI_TOAST_POSITIONS)(
        'dismisses the card on an outward swipe for %s',
        async (position: UiToastPosition) => {
            const id = service.show('Сохранено', { position });
            await fixture.whenStable();
            const element = card(id);
            const x = position.endsWith('left') ? -100 : position.endsWith('right') ? 100 : 0;
            const y = position.endsWith('center') ? (position.startsWith('top') ? -100 : 100) : 0;
            pointer(element, 'pointerdown', 150, 150);
            pointer(element, 'pointermove', 150 + x, 150 + y);
            pointer(element, 'pointerup', 150 + x, 150 + y);
            const direction = x < 0 ? 'left' : x > 0 ? 'right' : y < 0 ? 'up' : 'down';
            expect(element.getAttribute('data-swipe-direction')).toBe(direction);
            expect(element.style.getPropertyValue('--ui-toast-exit-transform')).toContain('150%');
            await fixture.whenStable();
            expect(element.style.getPropertyValue('--ui-toast-leave-from')).not.toBe('');
            expect(service.toasts()).toHaveLength(0);
        },
    );

    it('keeps the notification after a swipe on a button or a canceled action', async () => {
        const onClick = vi.fn((_context: unknown, event: MouseEvent) => event.preventDefault());
        const id = service.show('Сохранено', { action: { label: 'Повторить', onClick } });
        await fixture.whenStable();
        const element = card(id);
        const action = button(element, '[data-ui-toast-action]');
        pointer(element, 'pointerdown', 0, 0, action);
        pointer(element, 'pointermove', 150, 0);
        pointer(element, 'pointerup', 150, 0);
        action.click();
        await fixture.whenStable();
        expect(onClick).toHaveBeenCalledOnce();
        expect(service.toasts()).toHaveLength(1);
    });

    it('returns the card to its original position when a short gesture is canceled', async () => {
        const id = service.show('Сохранено');
        await fixture.whenStable();
        const element = card(id);
        pointer(element, 'pointerdown', 0, 0);
        pointer(element, 'pointermove', 15, 0);
        pointer(element, 'pointercancel', 15, 0);
        await fixture.whenStable();
        expect(service.toasts()).toHaveLength(1);
        expect(element.style.getPropertyValue('--ui-toast-transform')).toContain('translateX(0px)');
    });

    it.each(UI_TOAST_POSITIONS)(
        'dismisses a card with a vertical swipe toward its edge for %s',
        async (position: UiToastPosition) => {
            const id = service.show('Вертикальное закрытие', { position });
            await fixture.whenStable();
            const element = card(id);
            const y = position.startsWith('top') ? -45 : 45;
            pointer(element, 'pointerdown', 0, 0);
            pointer(element, 'pointermove', 0, y);
            pointer(element, 'pointerup', 0, y);
            await fixture.whenStable();
            expect(service.toasts()).toHaveLength(0);
        },
    );

    it('cancels dismissal when the gesture reverses even after crossing the threshold', async () => {
        const id = service.show('Передумал закрывать');
        await fixture.whenStable();
        const element = card(id);
        pointer(element, 'pointerdown', 0, 0);
        pointer(element, 'pointermove', 100, 0);
        pointer(element, 'pointermove', 75, 0);
        pointer(element, 'pointerup', 75, 0);
        await fixture.whenStable();
        expect(service.toasts()).toHaveLength(1);
        expect(element.getAttribute('data-dragging')).toBe('false');
    });

    it('keeps the card and selected axis unchanged after a quick short gesture', async () => {
        const id = service.show('Короткое касание');
        await fixture.whenStable();
        const element = card(id);
        pointer(element, 'pointerdown', 0, 0);
        pointer(element, 'pointermove', 5, 0);
        pointer(element, 'pointermove', 25, 100);
        pointer(element, 'pointerup', 25, 100);
        await fixture.whenStable();
        expect(service.toasts()).toHaveLength(1);
        expect(element.getAttribute('data-dragging')).toBe('false');
    });

    it('captures the current frame without jumping to the updated stack geometry', async () => {
        const id = service.show('В движении');
        await fixture.whenStable();
        const element = card(id);
        const getStyle = window.getComputedStyle.bind(window);
        vi.spyOn(window, 'getComputedStyle').mockImplementation((target, pseudo) => {
            const style = getStyle(target, pseudo);
            if (target === element) {
                Object.defineProperty(style, 'transform', {
                    value: 'matrix(0.92, 0, 0, 0.92, 12, 35)',
                });
            }
            return style;
        });
        pointer(element, 'pointerdown', 0, 0);
        await fixture.whenStable();
        expect(element.style.getPropertyValue('--ui-toast-transform')).toBe(
            'translateX(12px) translateY(35px) scale(0.92)',
        );
        service.show('Новая передняя карточка');
        pointer(element, 'pointermove', 15, 0);
        await fixture.whenStable();
        expect(element.style.getPropertyValue('--ui-toast-transform')).toBe(
            'translateX(27px) translateY(35px) scale(0.92)',
        );
        pointer(element, 'pointercancel', 15, 0);
        await fixture.whenStable();
        expect(element.getAttribute('data-dragging')).toBe('false');
    });

    it('releases pointer capture and global handlers when the pointer is released outside the card', async () => {
        const id = service.show('Захват снаружи');
        await fixture.whenStable();
        const element = card(id);
        pointer(element, 'pointerdown', 0, 0);
        pointer(element, 'pointermove', -100, 0);
        pointer(root, 'pointerup', -100, 0);
        await fixture.whenStable();
        expect(service.toasts()).toHaveLength(1);
        expect(element.getAttribute('data-dragging')).toBe('false');
        pointer(root, 'pointerup', 200, 0);
        await fixture.whenStable();
        expect(service.toasts()).toHaveLength(1);
    });

    it('blocks native scrolling only during active touch capture', async () => {
        const id = service.show('Жест на сенсорном экране');
        await fixture.whenStable();
        const element = card(id);
        const before = new Event('touchmove', { bubbles: true, cancelable: true });
        element.dispatchEvent(before);
        expect(before.defaultPrevented).toBe(false);
        pointer(element, 'pointerdown', 0, 0);
        const during = new Event('touchmove', { bubbles: true, cancelable: true });
        element.dispatchEvent(during);
        expect(during.defaultPrevented).toBe(true);
        pointer(root, 'pointercancel', 0, 0);
        const after = new Event('touchmove', { bubbles: true, cancelable: true });
        element.dispatchEvent(after);
        expect(after.defaultPrevented).toBe(false);
    });

    it('expands the stack on touch without moving focus and resumes timers on outside touch', async () => {
        const id = service.show('Сенсорная пауза', { duration: 1000 });
        await fixture.whenStable();
        const trigger = button(root, '[data-trigger]');
        trigger.focus();
        const element = card(id);
        pointer(element, 'pointerdown', 0, 0);
        pointer(element, 'pointerup', 0, 0);
        await fixture.whenStable();
        expect(document.activeElement).toBe(trigger);
        expect(service.toasts()[0]?.isPaused).toBe(true);
        pointer(trigger, 'pointerdown', 0, 0);
        await fixture.whenStable();
        expect(service.toasts()[0]?.isPaused).toBe(false);
        expect(element.getAttribute('data-expanded')).toBe('false');
    });

    it('keeps the stack expanded when the pointer leaves during capture', async () => {
        const id = service.show('Удержание стопки');
        await fixture.whenStable();
        const element = card(id);
        const viewport = element.parentElement;
        if (!viewport) throw new Error('Missing notification container.');
        pointer(element, 'pointerdown', 0, 0);
        pointer(viewport, 'pointerleave', 0, 0);
        await firstValueFrom(timer(120));
        await fixture.whenStable();
        expect(element.getAttribute('data-expanded')).toBe('true');
        pointer(root, 'pointercancel', 0, 0);
        await fixture.whenStable();
        expect(element.getAttribute('data-expanded')).toBe('false');
    });

    it('measures unscaled natural height without creating a scroll container', async () => {
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.hasAttribute('data-ui-toast-content') ? 116 : 0;
        });
        const id = service.show('Длинное уведомление', { description: 'Полный текст сообщения' });
        await fixture.whenStable();
        const element = card(id);
        expect(element.style.height).toBe('118px');
        const content = element.querySelector<HTMLElement>('[data-ui-toast-content]');
        if (!content) throw new Error('Missing card content.');
        expect(getComputedStyle(content).overflow).not.toMatch(/auto|scroll/);
    });

    it('restores focus after dismissing the last focused card', async () => {
        service.show('Готово');
        await fixture.whenStable();
        const trigger = button(root, '[data-trigger]');
        trigger.focus();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', bubbles: true }));
        await fixture.whenStable();
        button(root, '[data-ui-toast-close]').click();
        await fixture.whenStable();
        expect(service.toasts()).toHaveLength(0);
        expect(document.activeElement).toBe(trigger);
    });

    it('preserves the start of the exit transition and keyboard focus when moving a notification between positions', async () => {
        const id = service.show('Перенос карточки');
        await fixture.whenStable();
        const original = card(id);
        button(root, '[data-trigger]').focus();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', bubbles: true }));
        await fixture.whenStable();
        service.update(id, { position: 'top-left' });
        await fixture.whenStable();
        expect(original.style.getPropertyValue('--ui-toast-leave-from')).not.toBe('');
        expect(card(id).parentElement?.getAttribute('data-position')).toBe('top-left');
        expect(document.activeElement).toBe(card(id));
    });

    it('avoids applying the viewport offset twice to a card with matching axis attributes', async () => {
        const ids = UI_TOAST_POSITIONS.map((position) => service.show(position, { position }));
        await fixture.whenStable();
        for (const id of ids) {
            const style = getComputedStyle(card(id));
            expect(['', 'auto', '0px']).toContain(style.left);
            expect(['', 'auto', '0px']).toContain(style.right);
        }
    });

    it('renders cards outside the transformed parent and removes the portal on destroy', async () => {
        const fixtureRoot = fixture.nativeElement as HTMLElement;
        fixtureRoot.style.transform = 'translateX(100px)';
        fixtureRoot.style.overflow = 'hidden';
        const id = service.show('Вне родителя');
        await fixture.whenStable();
        expect(fixtureRoot.contains(card(id))).toBe(false);
        expect(card(id).closest('[data-ui-toaster-portal]')?.parentElement).toBe(document.body);
        fixture.destroy();
        expect(document.querySelector('[data-ui-toaster-portal]')).toBeNull();
    });

    it('retains an existing manual pause after gesture cancellation', async () => {
        const id = service.show('На паузе', { duration: 1000 });
        service.pause(id);
        await fixture.whenStable();
        const element = card(id);
        pointer(element, 'pointerdown', 0, 0);
        pointer(element, 'pointercancel', 0, 0);
        button(root, '[data-trigger]').focus();
        await fixture.whenStable();
        expect(service.toasts()[0]?.isPaused).toBe(true);
    });

    it('limits stack height on short screens and keeps long text scrollable', async () => {
        fixture.destroy();
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.hasAttribute('data-ui-toaster-bounds') ? 180 : 0;
        });
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.hasAttribute('data-ui-toast-content') ? 500 : 0;
        });
        fixture = TestBed.createComponent(ToastHost);
        await fixture.whenStable();
        service.show('Первое');
        const id = service.show('Полный длинный текст');
        await fixture.whenStable();
        const element = card(id);
        expect(element.style.height).toBe('180px');
        expect(root.querySelectorAll('[data-ui-toast-item][data-limited="false"]')).toHaveLength(1);
        expect(element.getAttribute('data-overflowing')).toBe('true');
        const surface = element.querySelector<HTMLElement>('[data-ui-toast-surface]');
        expect(surface?.getAttribute('tabindex')).toBe('0');
        expect(surface?.getAttribute('aria-label')).toBe('Полный текст уведомления');
    });
});

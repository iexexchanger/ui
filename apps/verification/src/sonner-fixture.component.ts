import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal } from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { UiSonnerComponent, UiSonnerService } from '@ui/components/sonner';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';

/**
 * Isolates Toast and Sonner for production tests of focus, RTL, and large queues. All actions use
 * public APIs without window hooks or private engine state. Leaving the route clears its messages.
 */
@Component({
    selector: 'verification-sonner-fixture',
    imports: [UiToasterComponent, UiSonnerComponent],
    template: `
        <h1>Toast и Angular Sonner</h1>
        <div class="flex flex-wrap gap-3 p-4" style="margin-top: 180px">
            <button type="button" data-testid="toast-origin" (click)="showToast()">
                Показать Toast
            </button>
            <button type="button" data-testid="toast-destroy" (click)="mounted.set(false)">
                Уничтожить Toast
            </button>
            <button type="button" data-testid="toast-mount" (click)="mounted.set(true)">
                Вернуть Toast
            </button>
            <button type="button" data-testid="sonner-show" (click)="showSonner()">
                Показать Sonner
            </button>
            <button type="button" data-testid="sonner-canvas" (click)="showCanvas()">
                Показать Canvas
            </button>
            <button type="button" data-testid="sonner-fixed" (click)="showFixed()">
                Незакрываемое сообщение
            </button>
            <button type="button" data-testid="toast-renderer-error" (click)="runBrokenRenderer()">
                Ошибка renderer
            </button>
            <button type="button" data-testid="toast-burst" (click)="showBurst()">
                Очередь 10000
            </button>
            <button type="button" data-testid="toast-finite-burst" (click)="showFiniteBurst()">
                Конечная очередь 1000 с progress
            </button>
            <button
                type="button"
                data-testid="toast-finite-dismiss"
                (click)="dismissNewestFinite()"
            >
                Закрыть переднее конечное уведомление
            </button>
            <button type="button" data-testid="toast-clear" (click)="clear()">Очистить всё</button>
        </div>
        <output data-testid="notification-counts">{{ counts() }}</output>
        <output data-testid="renderer-result">{{ rendererResult() }}</output>
        <output data-testid="burst-time">{{ burstTime() }}</output>
        <output data-testid="sonner-client-ready">{{ clientReady() ? 'ready' : 'server' }}</output>
        @if (mounted()) {
            <ui-toaster ariaLabel="Обычный Toast" [progressBar]="finiteProgress()" />
        }
        <section dir="rtl" lang="ar">
            <ui-sonner position="top-right" richColors closeButton ariaLabel="Sonner RTL" />
        </section>
        <ui-sonner
            id="canvas"
            position="bottom-left"
            [closeButton]="true"
            ariaLabel="Canvas Sonner"
        />
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SonnerFixtureComponent implements OnDestroy {
    private readonly toast = inject(UiToastService);
    private readonly sonner = inject(UiSonnerService);
    protected readonly mounted = signal(true);
    protected readonly rendererResult = signal('idle');
    protected readonly burstTime = signal(0);
    protected readonly finiteProgress = signal(false);
    protected readonly clientReady = signal(false);
    /**
     * Counts depend on queue structure, so clock updates do not materialize hidden items just to
     * render totals.
     */
    protected readonly counts = computed(() => {
        const records = this.toast.layoutToasts();
        return JSON.stringify({
            toast: records.filter((record) => !record.toasterId).length,
            sonner: records.filter((record) => record.toasterId === 'sonner').length,
            canvas: records.filter((record) => record.toasterId === 'canvas').length,
            loading: records.filter((record) => record.type === 'loading').length,
        });
    });

    /**
     * Confirms the first client render before installing a controlled browser clock. The server
     * marker stays unchanged during initial hydration.
     */
    constructor() {
        afterNextRender(() => this.clientReady.set(true));
    }

    /**
     * Creates a Toast through the existing public service. An infinite duration leaves time to
     * test keyboard behavior when its outlet is destroyed.
     */
    protected showToast(): void {
        this.toast.show('Обычный Toast', { duration: Infinity });
    }

    /**
     * Shows a status icon and close button in a local RTL region. A narrow viewport exposes
     * spacing and overlap issues.
     */
    protected showSonner(): void {
        this.sonner.success('تم الحفظ بنجاح', { description: 'إشعار تجريبي', duration: Infinity });
    }

    /**
     * Routes a message to a named outlet using the same service. The default Toast and Sonner
     * outlets must not receive it.
     */
    protected showCanvas(): void {
        this.sonner.info('Сообщение Canvas', { toasterId: 'canvas', duration: Infinity });
    }

    /**
     * Allows only programmatic dismissal. The close button, Escape, and gestures are disabled. A
     * shared clear button ends the scenario through the public API.
     */
    protected showFixed(): void {
        this.sonner.loading('Выполняется операция', { dismissible: false });
    }

    /**
     * Exercises a failure while rendering a successful result. The engine must always clear the
     * loading state, even if consumer code throws.
     */
    protected async runBrokenRenderer(): Promise<void> {
        this.rendererResult.set('running');
        try {
            await this.sonner.promise(Promise.resolve('Готово'), {
                loading: 'Выполняется',
                success: this.failRenderer,
                error: 'Ошибка операции',
            });
            this.rendererResult.set('unexpected-success');
        } catch {
            this.rendererResult.set('renderer-error-handled');
        }
    }

    /**
     * Throws from consumer code without modifying the engine.
     * @throws An error while rendering the result of an asynchronous operation.
     */
    private failRenderer(): never {
        throw new Error('Custom renderer failed');
    }

    /**
     * Queues many persistent messages in one action so enqueue cost can be measured separately
     * from output and DOM rendering.
     */
    protected showBurst(): void {
        this.toast.clearAll();
        const started = performance.now();
        for (let index = 0; index < 10_000; index++) {
            this.toast.show(`Задача ${index}`, { duration: Infinity });
        }
        this.burstTime.set(Math.round((performance.now() - started) * 100) / 100);
    }

    /**
     * Creates 1,000 deadlines to test native timers and the visible clock in production. The
     * browser test controls the ten-second timeout without accessing engine internals.
     */
    protected showFiniteBurst(): void {
        this.toast.clearAll();
        this.finiteProgress.set(true);
        for (let index = 0; index < 1000; index += 1) {
            this.toast.show(`Конечная задача ${index}`, { duration: 10_000 });
        }
    }

    /**
     * Dismisses the front card through the public API to promote the next timed message. A button
     * outside the portal keeps the clock independent of stack hover and focus pauses.
     */
    protected dismissNewestFinite(): void {
        const toast = this.toast
            .layoutToasts()
            .find((record) => !record.toasterId && Number.isFinite(record.duration));
        if (toast) this.toast.dismiss(toast.id);
    }

    /**
     * Clears all channels without callbacks, matching Toast clearAll. This operation is limited to
     * the isolated fixture.
     */
    protected clear(): void {
        this.toast.clearAll();
    }

    /**
     * Releases the queue, including persistent messages, when the page closes. Mounted outlets own
     * their portals and listeners.
     */
    ngOnDestroy(): void {
        this.toast.clearAll();
    }
}

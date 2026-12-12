import { Component, PLATFORM_ID, ViewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';
import type { UiToastTemplateContext } from '@ui/components/toast';
import { UiSonnerComponent, UiSonnerService } from '@ui/components/sonner';

/**
 * Render Toast and Sonner side by side to check shared queue behavior and independent rendering
 * without duplicate cards or accessible IDs.
 */
@Component({
    imports: [UiToasterComponent, UiSonnerComponent],
    template: '<ui-toaster /><ui-sonner />',
})
class MixedNotificationsHost {}

/**
 * Specify boolean inputs as plain HTML attributes without Angular property bindings. Convert them
 * to booleans before forwarding them to the shared Toaster and service.
 */
@Component({
    imports: [UiSonnerComponent],
    template: '<ui-sonner richColors closeButton expand progressBar showClearAllButton />',
})
class BooleanSonnerHost {}

/**
 * Supply a typed headless template with its own action. The default wrapper must avoid adding a
 * second icon or close button.
 */
@Component({
    imports: [UiSonnerComponent],
    template: `
        <ui-sonner />
        <ng-template #body let-dismiss="dismiss">
            <button data-custom-dismiss (click)="dismiss()">Закрыть шаблон</button>
        </ng-template>
    `,
})
class HeadlessSonnerHost {
    @ViewChild('body', { static: true }) body?: TemplateRef<UiToastTemplateContext>;
}

afterEach(() => TestBed.resetTestingModule());

describe('Angular Sonner on the shared Toast engine', () => {
    it('keeps default Toast and Sonner separate while sharing one queue', async () => {
        const fixture = TestBed.createComponent(MixedNotificationsHost);
        await fixture.whenStable();
        const engine = TestBed.inject(UiToastService);
        const sonner = TestBed.inject(UiSonnerService);
        const toastId = engine.show('Старый API', { duration: Infinity });
        const sonnerId = sonner.message('Sonner API', { duration: Infinity });
        await fixture.whenStable();
        const frames = document.querySelectorAll('[data-ui-toaster-frame]');
        expect(frames).toHaveLength(2);
        expect(document.querySelectorAll(`[data-toast-id="${toastId}"]`)).toHaveLength(1);
        expect(document.querySelectorAll(`[data-toast-id="${sonnerId}"]`)).toHaveLength(1);
        expect(document.querySelector('[data-toaster-id=""]')?.textContent).toContain('Старый API');
        expect(document.querySelector('[data-toaster-id="sonner"]')?.textContent).toContain(
            'Sonner API',
        );
        expect(engine.toasts()).toHaveLength(2);
    });

    it('applies Sonner defaults before the first receiving component mounts', () => {
        const service = TestBed.inject(UiSonnerService);
        service.message('Готово');
        const record = TestBed.inject(UiToastService).toasts()[0];
        expect(record?.toasterId).toBe('sonner');
        expect(record?.duration).toBe(4000);
        expect(record?.closeButton).toBe(false);
    });

    it('normalizes bare boolean attributes before updating shared configuration', async () => {
        const fixture = TestBed.createComponent(BooleanSonnerHost);
        await fixture.whenStable();
        const engine = TestBed.inject(UiToastService);
        TestBed.inject(UiSonnerService).success('Готово', { duration: Infinity });
        await fixture.whenStable();
        expect(engine.getConfig('sonner').expand).toBe(true);
        expect(engine.getConfig('sonner').progressBar).toBe(true);
        expect(engine.toasts()[0]?.richColors).toBe(true);
        expect(
            document.querySelector('[data-toaster-id="sonner"] [data-ui-toast-close]'),
        ).not.toBeNull();
    });

    it('uses the shared context in a headless template and dismisses once', async () => {
        const fixture = TestBed.createComponent(HeadlessSonnerHost);
        await fixture.whenStable();
        const onDismiss = vi.fn();
        const service = TestBed.inject(UiSonnerService);
        const template = fixture.componentInstance.body;
        if (!template) throw new Error('Missing Angular template.');
        const id = service.custom(template, { duration: Infinity, onDismiss });
        await fixture.whenStable();
        const card = document.querySelector(`[data-toast-id="${id}"]`);
        expect(card?.getAttribute('data-unstyled')).toBe('true');
        expect(card?.querySelector('[data-ui-toast-icon]')).toBeNull();
        expect(card?.querySelector('[data-ui-toast-close]')).toBeNull();
        const button = card?.querySelector<HTMLButtonElement>('[data-custom-dismiss]');
        if (!button) throw new Error('Missing action in the template.');
        button.click();
        await fixture.whenStable();
        expect(service.toasts()).toEqual([]);
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('applies part classes and preserves other channels on dismiss without an ID', async () => {
        const fixture = TestBed.createComponent(MixedNotificationsHost);
        await fixture.whenStable();
        const engine = TestBed.inject(UiToastService);
        const service = TestBed.inject(UiSonnerService);
        const legacy = engine.show('Toast', { duration: Infinity });
        service.success('Sonner', {
            duration: Infinity,
            closeButton: true,
            classNames: {
                toast: 'custom-toast',
                title: 'custom-title',
                closeButton: 'custom-close',
            },
        });
        await fixture.whenStable();
        expect(document.querySelector('.custom-toast .custom-title')?.textContent).toBe('Sonner');
        expect(document.querySelector('.custom-close')).not.toBeNull();
        service.dismiss();
        await fixture.whenStable();
        expect(engine.toasts().map((record) => record.id)).toEqual([legacy]);
    });

    it('preserves existing channel settings when using the facade', () => {
        const engine = TestBed.inject(UiToastService);
        engine.setConfig({ duration: 1700, closeButton: true }, 'sonner');
        TestBed.inject(UiSonnerService).message('Готово');
        expect(engine.toasts()[0]?.duration).toBe(1700);
        expect(engine.toasts()[0]?.closeButton).toBe(true);
    });

    it('applies the same defaults to a named Sonner before mounting', () => {
        const engine = TestBed.inject(UiToastService);
        TestBed.inject(UiSonnerService).message('Canvas', { toasterId: 'canvas' });
        expect(engine.toasts()[0]?.duration).toBe(4000);
        expect(engine.toasts()[0]?.closeButton).toBe(false);
    });

    it('preserves the promise result on the server without starting timers', async () => {
        vi.useFakeTimers();
        try {
            TestBed.configureTestingModule({
                providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
            });
            const service = TestBed.inject(UiSonnerService);
            await expect(
                service.promise(Promise.resolve('Данные'), {
                    loading: 'Загрузка',
                    success: (value) => value,
                    error: 'Ошибка',
                }),
            ).resolves.toBe('Данные');
            expect(service.toasts()[0]?.type).toBe('success');
            expect(vi.getTimerCount()).toBe(0);
            expect(document.querySelector('[data-ui-toaster-portal]')).toBeNull();
        } finally {
            TestBed.resetTestingModule();
            vi.useRealTimers();
        }
    });
});

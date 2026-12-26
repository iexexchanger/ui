import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { UI_HOST } from '@ui/core/behavior';
import { provideUi } from '@ui/components/drawer';
import {
    browserHost,
    capacitorHost,
    telegramHost,
    UiHostSurfaceDirective,
    webViewHost,
} from '@ui/integrations/mobile-host';
import type { UiTelegramApp } from '@ui/integrations/mobile-host';

/**
 * Use a real injector lifetime so late native registrations and route cleanup are observable.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiHostSurfaceDirective],
    template: '<main uiHostSurface></main>',
})
class SurfaceFixture {
    readonly host = inject(UI_HOST);
}

describe('Mobile host integration', () => {
    it('dispatches cancelable requests once, newest first, and detaches on destruction', async () => {
        TestBed.overrideComponent(SurfaceFixture, {
            set: {
                providers: provideUi({ host: () => webViewHost() }),
            },
        });
        const fixture = TestBed.createComponent(SurfaceFixture);
        await fixture.whenStable();
        const host = fixture.componentInstance.host;
        const first = vi.fn(() => true);
        const second = vi.fn(() => true);
        host.listenBack(first);
        const release = host.listenBack(second);
        expect(document.dispatchEvent(new Event('ui-host-back', { cancelable: true }))).toBe(false);
        expect(second).toHaveBeenCalledOnce();
        expect(first).not.toHaveBeenCalled();
        release();
        expect(document.dispatchEvent(new Event('ui-host-back', { cancelable: true }))).toBe(false);
        expect(first).toHaveBeenCalledOnce();
        fixture.destroy();
        expect(document.dispatchEvent(new Event('ui-host-back', { cancelable: true }))).toBe(true);
    });
    it('removes a Capacitor registration that resolves after its layer closes', async () => {
        const remove = vi.fn(async () => undefined);
        const navigate = vi.fn();
        const addListener = vi.fn(async () => ({ remove }));
        TestBed.overrideComponent(SurfaceFixture, {
            set: {
                providers: provideUi({ host: () => capacitorHost({ addListener }, navigate) }),
            },
        });
        const fixture = TestBed.createComponent(SurfaceFixture);
        await fixture.whenStable();
        const release = fixture.componentInstance.host.listenBack(() => true);
        release();
        await Promise.resolve();
        expect(addListener).toHaveBeenCalledOnce();
        expect(remove).toHaveBeenCalledOnce();
        expect(navigate).not.toHaveBeenCalled();
    });
    it('restores Telegram button visibility and removes the exact listeners', async () => {
        const onEvent = vi.fn();
        const offEvent = vi.fn();
        const button = {
            isVisible: false,
            show: vi.fn(),
            hide: vi.fn(),
            onClick: vi.fn(),
            offClick: vi.fn(),
        };
        const app: UiTelegramApp = {
            colorScheme: 'dark',
            viewportHeight: 540,
            BackButton: button,
            safeAreaInset: { top: 20 },
            contentSafeAreaInset: { top: 8 },
            onEvent,
            offEvent,
        };
        TestBed.overrideComponent(SurfaceFixture, {
            set: {
                providers: provideUi({ host: () => telegramHost(() => app) }),
            },
        });
        const fixture = TestBed.createComponent(SurfaceFixture);
        expect(onEvent).not.toHaveBeenCalled();
        await fixture.whenStable();
        const host = fixture.componentInstance.host;
        expect(host.state().insets?.top).toBe(28);
        expect(host.state().theme).toBe('dark');
        const release = host.listenBack(() => true);
        expect(button.show).toHaveBeenCalledOnce();
        release();
        expect(button.hide).toHaveBeenCalledOnce();
        expect(button.offClick.mock.calls).toEqual(button.onClick.mock.calls);
        fixture.destroy();
        expect(offEvent.mock.calls).toEqual(onEvent.mock.calls);
    });
    it('ignores unusable native dimensions and cancels queued feedback on disposal', async () => {
        const feedback = vi.fn();
        TestBed.overrideComponent(SurfaceFixture, {
            set: {
                providers: provideUi({
                    host: () =>
                        browserHost({
                            connect: (publish) => {
                                publish({ height: 0, keyboard: Number.NaN });
                                return () => undefined;
                            },
                            feedback,
                        }),
                }),
            },
        });
        const fixture = TestBed.createComponent(SurfaceFixture);
        await fixture.whenStable();
        const host = fixture.componentInstance.host;
        expect.soft(host.state().height).toBe(window.innerHeight);
        expect.soft(host.state().keyboard).toBe(0);
        host.feedback();
        fixture.destroy();
        await Promise.resolve();
        expect(feedback).not.toHaveBeenCalled();
    });

    it('respects disabled feedback and waits for a deliberate share command', async () => {
        const feedback = vi.fn();
        const share = vi.fn(async () => undefined);
        TestBed.overrideComponent(SurfaceFixture, {
            set: {
                providers: provideUi({
                    layout: { haptics: 'off' },
                    host: () => browserHost({ feedback, share }),
                }),
            },
        });
        const fixture = TestBed.createComponent(SurfaceFixture);
        await fixture.whenStable();
        const host = fixture.componentInstance.host;
        host.feedback();
        await Promise.resolve();
        expect(feedback).not.toHaveBeenCalled();
        expect(share).not.toHaveBeenCalled();
        expect(await host.share({ text: 'Example' })).toBe(true);
        expect(share).toHaveBeenCalledOnce();
    });
});

import {
    ChangeDetectionStrategy,
    Component,
    EnvironmentInjector,
    PLATFORM_ID,
    createEnvironmentInjector,
    runInInjectionContext,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideUi } from '@ui/components/drawer';
import { UiAvatarImageComponent } from '@ui/components/avatar';
import {
    UiPreferencesDirective,
    injectUiPerformance,
    provideUiPerformance,
} from '@ui/core/behavior';

/**
 * Check the resolved preference scope alongside an unconfigured image and an explicit override.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiAvatarImageComponent, UiPreferencesDirective],
    template: `
        <section uiPreferences>
            <ui-avatar-image src="/photo.png" />
            <ui-avatar-image src="/priority.png" loading="eager" />
        </section>
    `,
})
class PerformanceHost {}

describe('UI performance profiles', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('retains a predictable server profile without reading browser preferences', async () => {
        const match = vi.fn();
        vi.stubGlobal('matchMedia', match);
        TestBed.configureTestingModule({
            providers: [
                ...provideUiPerformance({ mode: 'auto' }),
                { provide: PLATFORM_ID, useValue: 'server' },
            ],
        });
        const profile = TestBed.runInInjectionContext(injectUiPerformance);
        const fixture = TestBed.createComponent(PerformanceHost);
        await fixture.whenStable();
        expect(profile()).toEqual({
            mode: 'balanced',
            animations: true,
            preloading: false,
            virtualization: true,
        });
        expect(match).not.toHaveBeenCalled();
    });

    it('shares browser hints across routes and releases their listeners with the application', async () => {
        const media = Object.assign(new EventTarget(), { matches: false });
        const remove = vi.spyOn(media, 'removeEventListener');
        const match = vi.fn(() => media);
        vi.stubGlobal('matchMedia', match);
        vi.spyOn(window.navigator, 'hardwareConcurrency', 'get').mockReturnValue(2);
        TestBed.configureTestingModule({
            providers: provideUiPerformance({ mode: 'auto', virtualization: false }),
        });
        const profile = TestBed.runInInjectionContext(injectUiPerformance);
        const child = createEnvironmentInjector(
            provideUiPerformance({ mode: 'quality', animations: true }),
            TestBed.inject(EnvironmentInjector),
        );
        try {
            const local = runInInjectionContext(child, injectUiPerformance);
            expect(profile().mode).toBe('balanced');
            expect(match).not.toHaveBeenCalled();
            const fixture = TestBed.createComponent(PerformanceHost);
            await fixture.whenStable();
            expect(match).toHaveBeenCalledTimes(1);
            expect(profile()).toEqual({
                mode: 'performance',
                animations: false,
                preloading: false,
                virtualization: false,
            });
            expect(local()).toEqual({
                mode: 'quality',
                animations: true,
                preloading: true,
                virtualization: false,
            });
            media.matches = true;
            media.dispatchEvent(new Event('change'));
            await fixture.whenStable();
            expect(local().animations).toBe(false);
            media.matches = false;
            media.dispatchEvent(new Event('change'));
            await fixture.whenStable();
            expect(local().animations).toBe(true);
        } finally {
            child.destroy();
        }
        expect(remove).not.toHaveBeenCalled();
        TestBed.resetTestingModule();
        expect(remove).toHaveBeenCalledTimes(1);
    });

    it('applies Data Saver to new images without changing requests already in progress', async () => {
        vi.spyOn(window.navigator, 'hardwareConcurrency', 'get').mockReturnValue(8);
        const network = Object.assign(new EventTarget(), { saveData: false });
        const remove = vi.spyOn(network, 'removeEventListener');
        const previous = Object.getOwnPropertyDescriptor(window.navigator, 'connection');
        Object.defineProperty(window.navigator, 'connection', {
            configurable: true,
            value: network,
        });
        try {
            TestBed.configureTestingModule({ providers: provideUiPerformance() });
            const profile = TestBed.runInInjectionContext(injectUiPerformance);
            const first = TestBed.createComponent(PerformanceHost);
            await first.whenStable();
            expect(profile().preloading).toBe(true);
            const second = TestBed.createComponent(PerformanceHost);
            await second.whenStable();
            const root: HTMLElement = second.nativeElement;
            expect(root.querySelector('img')).toBeNull();
            network.saveData = true;
            network.dispatchEvent(new Event('change'));
            await second.whenStable();
            expect(profile().preloading).toBe(false);
            expect(root.querySelector('img')).toBeNull();
            const third = TestBed.createComponent(PerformanceHost);
            await third.whenStable();
            const newRoot: HTMLElement = third.nativeElement;
            expect(newRoot.querySelector('img')?.getAttribute('loading')).toBe('lazy');
            TestBed.resetTestingModule();
            expect(remove).toHaveBeenCalledTimes(1);
        } finally {
            if (previous) Object.defineProperty(window.navigator, 'connection', previous);
            else Reflect.deleteProperty(window.navigator, 'connection');
        }
    });

    it('reduces theme motion and skips speculative image loads without overriding eager loading', async () => {
        TestBed.configureTestingModule({
            providers: provideUi({ performance: { mode: 'reduced' } }),
        });
        const fixture = TestBed.createComponent(PerformanceHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect.soft(root.querySelector('section')?.getAttribute('data-ui-motion')).toBe('reduced');
        const images = root.querySelectorAll('img');
        expect(images).toHaveLength(1);
        expect(images[0].getAttribute('loading')).toBe('lazy');
        expect(images[0].getAttribute('src')).toBe('/photo.png');
    });
});

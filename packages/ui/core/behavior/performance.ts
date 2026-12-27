import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
    DestroyRef,
    InjectionToken,
    PLATFORM_ID,
    afterNextRender,
    computed,
    inject,
    signal,
} from '@angular/core';
import type { Provider, Signal } from '@angular/core';
import { UI_ANIMATIONS } from '../overlay/animation';
import { UI_IMAGE_LOADING } from '../../utils/image-loading';

/**
 * Controls optional rendering work in an application, route or component injector.
 * Unspecified fields inherit from the nearest performance provider.
 */
export interface UiPerformanceOptions {
    /**
     * Choose a fixed policy or use browser hints after hydration.
     * @defaultValue auto
     */
    readonly mode?: 'auto' | 'balanced' | 'performance' | 'quality' | 'reduced';
    /**
     * Allow optional motion unless the system or the reduced profile disables it.
     * @defaultValue adaptive
     */
    readonly animations?: 'adaptive' | boolean;
    /**
     * Allow image preloading. Both auto and adaptive follow the selected mode.
     * @defaultValue adaptive
     */
    readonly preloading?: 'adaptive' | 'auto' | boolean;
    /**
     * Allow eligible tables to window large pages when virtualPolicy is auto.
     * @defaultValue auto
     */
    readonly virtualization?: 'auto' | boolean;
}

/**
 * Resolved defaults for rendering strategies. Local control inputs can override these defaults.
 */
export interface UiPerformanceProfile {
    /**
     * The active mode after resolving automatic device hints.
     */
    readonly mode: Exclude<UiPerformanceOptions['mode'], 'auto' | undefined>;
    /**
     * Whether nonessential motion can play within this scope.
     */
    readonly animations: boolean;
    /**
     * Whether a newly created image may preload off screen.
     */
    readonly preloading: boolean;
    /**
     * Whether fixed-height rows may be windowed automatically.
     */
    readonly virtualization: boolean;
}

/**
 * Only these public browser preferences affect rendering. Keep the initial values identical
 * for server rendering and the first client render.
 */
interface DeviceHints {
    readonly constrained: boolean;
    readonly reducedMotion: boolean;
    readonly ready: boolean;
}

/**
 * One media query per application. Defer all browser access until after hydration and detach
 * the listener at injector destruction, including when the last active view has closed.
 */
function observeDeviceHints(): Signal<DeviceHints> {
    const hints = signal<DeviceHints>({ constrained: false, reducedMotion: false, ready: false });
    const documentRef = inject(DOCUMENT);
    const owner = inject(DestroyRef);
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
        afterNextRender(() => {
            const view = documentRef.defaultView;
            if (!view) return;
            const query = view.matchMedia?.('(prefers-reduced-motion: reduce)');
            const navigator = view.navigator;
            const cores = navigator.hardwareConcurrency;
            const connection = 'connection' in navigator ? navigator.connection : undefined;
            /**
             * Read the current browser settings instead of retaining an event payload. Missing
             * APIs are neutral and a zero or unavailable CPU count is not a low-end hint.
             */
            const refresh = (): void => {
                const saveData =
                    typeof connection === 'object' &&
                    connection !== null &&
                    'saveData' in connection &&
                    connection.saveData === true;
                hints.set({
                    constrained: saveData || (cores > 0 && cores <= 2),
                    reducedMotion: query?.matches === true,
                    ready: true,
                });
            };
            refresh();
            query?.addEventListener?.('change', refresh);
            if (connection instanceof view.EventTarget)
                connection.addEventListener('change', refresh);
            owner.onDestroy(() => {
                query?.removeEventListener?.('change', refresh);
                if (connection instanceof view.EventTarget)
                    connection.removeEventListener('change', refresh);
            });
        });
    }
    return hints.asReadonly();
}

const DEVICE_HINTS = new InjectionToken<Signal<DeviceHints>>('UI_DEVICE_HINTS', {
    providedIn: 'root',
    factory: observeDeviceHints,
});
const OPTIONS = new InjectionToken<UiPerformanceOptions>('UI_PERFORMANCE_OPTIONS');

/**
 * Resolve the same profile for public consumers and each lightweight component token.
 * Avoid speculative requests until automatic mode has received its first device hints.
 */
function createProfile(): Signal<UiPerformanceProfile> {
    const options = inject(OPTIONS, { optional: true }) ?? {};
    const hints = inject(DEVICE_HINTS);
    const requested = options.mode ?? 'auto';
    return computed(() => {
        const { constrained, reducedMotion, ready } = hints();
        const automatic = constrained ? 'performance' : 'balanced';
        const mode = requested === 'auto' ? automatic : requested;
        const full = mode === 'balanced' || mode === 'quality';
        const animations = typeof options.animations === 'boolean' ? options.animations : full;
        const preloading =
            typeof options.preloading === 'boolean'
                ? options.preloading
                : full && (requested !== 'auto' || ready);
        const virtualization =
            typeof options.virtualization === 'boolean'
                ? options.virtualization
                : mode !== 'quality';
        return {
            mode,
            animations: animations && !reducedMotion && mode !== 'reduced',
            preloading,
            virtualization,
        };
    });
}

/**
 * Optional component contract. Applications that never opt in pay no cost for browser observers.
 */
export const UI_PERFORMANCE = new InjectionToken<Signal<UiPerformanceProfile>>('UI_PERFORMANCE');

const DEFAULT_PROFILE = new InjectionToken<Signal<UiPerformanceProfile>>('UI_DEFAULT_PERFORMANCE', {
    providedIn: 'root',
    factory: createProfile,
});

/**
 * Read rendering defaults as a signal from an Angular injection context. Read the signal in a
 * computed value or template to follow changes to the operating system's motion preference.
 */
export function injectUiPerformance(): Signal<UiPerformanceProfile> {
    return inject(UI_PERFORMANCE, { optional: true }) ?? inject(DEFAULT_PROFILE);
}

/**
 * Configure rendering independently of Drawer. Repeating the provider in a child injector
 * overrides only supplied options. Components without an explicit profile keep their defaults.
 * @example provideUiPerformance({ mode: 'auto', preloading: false })
 */
export function provideUiPerformance(options: UiPerformanceOptions = {}): Provider[] {
    return [
        {
            provide: OPTIONS,
            /**
             * Resolve inherited values in the requesting injector, preserving explicit false.
             */
            useFactory: (): UiPerformanceOptions => ({
                ...inject(OPTIONS, { skipSelf: true, optional: true }),
                ...options,
            }),
        },
        { provide: UI_PERFORMANCE, useFactory: createProfile },
        {
            provide: UI_ANIMATIONS,
            /**
             * Keep standalone panels independent of the behavior provider implementation.
             */
            useFactory: (): Signal<boolean> => {
                const profile = injectUiPerformance();
                return computed(() => profile().animations);
            },
        },
        {
            provide: UI_IMAGE_LOADING,
            /**
             * Translate the current policy into the native image loading attribute.
             */
            useFactory: (): Signal<'lazy' | 'eager'> => {
                const profile = injectUiPerformance();
                return computed(() => (profile().preloading ? 'eager' : 'lazy'));
            },
        },
    ];
}

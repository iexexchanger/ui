import {
    APP_BOOTSTRAP_LISTENER,
    ApplicationRef,
    DestroyRef,
    EnvironmentInjector,
    afterNextRender,
    createComponent,
    inject,
    type ComponentRef,
    type Provider,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { UI_INSPECTION, type UiInspection } from '../../utils/inspection';

declare const ngDevMode: boolean | undefined;

/**
 * Install at application bootstrap. Alt+Shift+I opens the inspector in development.
 * Optimized builds return no providers. The inspector is fetched only on first activation.
 * @example provideUiDevtools()
 */
export function provideUiDevtools(): Provider[] {
    if (typeof ngDevMode !== 'undefined' && !ngDevMode) return [];
    return [
        { provide: UI_INSPECTION, useFactory: (): UiInspection => new WeakMap() },
        { provide: APP_BOOTSTRAP_LISTENER, multi: true, useFactory: inspectorBootstrap },
    ];
}

/**
 * Install one keyboard listener after hydration. Scope the inspector to the application
 * injector and ignore a late module load after shutdown or a second toggle.
 */
function inspectorBootstrap(): () => void {
    const app = inject(ApplicationRef);
    const owner = inject(DestroyRef);
    const documentRef = inject(DOCUMENT);
    const environmentInjector = inject(EnvironmentInjector);
    let active: ComponentRef<unknown> | undefined;
    let installed = false;
    let requested = false;
    /**
     * Detaching a dynamic root releases its pointer and focus listeners.
     */
    function close(): void {
        requested = false;
        if (!active) return;
        const host: HTMLElement = active.location.nativeElement;
        active.destroy();
        host.remove();
        active = undefined;
    }
    /**
     * Load only the development view. The keyboard shortcut stays usable after a failed load.
     */
    async function open(): Promise<void> {
        requested = true;
        try {
            // Keep the import itself behind the build-time flag so optimized bundles
            // do not emit an unreachable inspector chunk.
            const view =
                typeof ngDevMode === 'undefined' || ngDevMode
                    ? await import('./devtools.component')
                    : null;
            if (!view) return;
            const { UiDevtoolsComponent } = view;
            if (!requested || active || owner.destroyed) return;
            const ref = createComponent(UiDevtoolsComponent, { environmentInjector });
            active = ref;
            ref.instance.dismiss.subscribe(close);
            documentRef.body.append(ref.location.nativeElement);
            app.attachView(ref.hostView);
            ref.changeDetectorRef.markForCheck();
        } catch (error) {
            close();
            throw error;
        }
    }
    /**
     * Reserve only the documented developer chord. Normal typing, IME and repeats pass through.
     */
    function toggle(event: KeyboardEvent): void {
        if (
            event.defaultPrevented ||
            event.isComposing ||
            event.repeat ||
            !event.altKey ||
            !event.shiftKey ||
            event.metaKey ||
            event.ctrlKey ||
            event.code !== 'KeyI'
        )
            return;
        event.preventDefault();
        if (requested) close();
        else void open();
    }
    return () => {
        if (installed) return;
        installed = true;
        afterNextRender(() => documentRef.addEventListener('keydown', toggle), {
            injector: environmentInjector,
        });
        owner.onDestroy(() => {
            documentRef.removeEventListener('keydown', toggle);
            close();
        });
    };
}

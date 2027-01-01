import { DOCUMENT, DestroyRef, Directive, afterNextRender, inject, signal } from '@angular/core';
import { UI_HOST } from '../../core/behavior/host';
import type { UiHost, UiHostState } from '../../core/behavior/host';
import { UI_LAYOUT } from '../../core/behavior/layout';

type Release = () => void;
type Publish = (value: UiHostState) => void;

/**
 * Connect a native surface without an SDK dependency. The adapter can provide only the
 * capabilities it owns. A handled Back action must stop before application navigation.
 */
export interface UiHostDriver {
    readonly connect?: (publish: Publish) => Release;
    readonly listenBack?: (consume: () => boolean) => Release;
    readonly feedback?: () => void | Promise<void>;
    readonly share?: (data: ShareData) => Promise<void>;
}

/**
 * Keep invalid native measurements out of CSS without interpreting unavailable data as zero.
 */
function pixels(value: number | undefined): string | null {
    return value !== undefined && Number.isFinite(value) && value >= 0 ? value + 'px' : null;
}

/**
 * Apply the host to one Angular subtree, including overlay context propagation.
 * A native theme sets the local palette without changing the user's saved preference.
 * Apply both colors to the surface. Changing tokens alone would leave form actions
 * and headers with the surrounding document's text color on a different background.
 */
@Directive({
    selector: '[uiHostSurface]',
    exportAs: 'uiHostSurface',
    host: {
        '[attr.data-theme]': 'state().theme??null',
        '[class.dark]': 'state().theme==="dark"',
        '[class]': "state().theme ? 'bg-background text-foreground' : ''",
        '[attr.data-host-visible]': 'state().visible??null',
        '[style.--ui-host-height]': 'pixels(state().height)',
        '[style.--ui-host-keyboard]': 'pixels(state().keyboard)',
        '[style.--ui-drawer-safe-top]': 'pixels(state().insets?.top)',
        '[style.--ui-drawer-safe-bottom]': 'pixels(state().insets?.bottom)',
        '[style.--ui-drawer-safe-right]': 'pixels(state().insets?.right)',
        '[style.--ui-drawer-safe-left]': 'pixels(state().insets?.left)',
    },
})
export class UiHostSurfaceDirective {
    /** Expose explicit native sharing and feedback actions to the owner. */
    readonly host = inject(UI_HOST);
    /** Current browser and host data scoped to this injector. */
    readonly state = this.host.state;
    protected readonly pixels = pixels;
}

/**
 * Browser and installed PWA defaults. Driver initialization and all subscriptions wait for
 * browser rendering. A component, route or application injector owns one isolated stack.
 */
export function browserHost(driver: UiHostDriver = {}): UiHost {
    const documentRef = inject(DOCUMENT);
    const lifetime = inject(DestroyRef);
    const layout = inject(UI_LAYOUT);
    const state = signal<UiHostState>({});
    const handlers = new Set<() => boolean>();
    let native: UiHostState = {};
    let connected = false;
    let stopBack: Release | undefined;
    /**
     * Dispatch to the newest visible surface first and stop synchronously on consumption.
     */
    const back = (): boolean => {
        for (const handle of Array.from(handlers).reverse()) if (handle()) return true;
        return false;
    };
    /**
     * Subscribe only while the UI can consume Back.
     */
    const reconcile = (): void => {
        if (connected && handlers.size > 0) {
            stopBack ??= driver.listenBack?.(back);
        } else {
            stopBack?.();
            stopBack = undefined;
        }
    };
    afterNextRender(() => {
        const view = documentRef.defaultView;
        if (!view) return;
        const theme = view.matchMedia?.('(prefers-color-scheme: dark)');
        const viewport = view.visualViewport;
        /**
         * Combine the latest native snapshot with the current visible viewport.
         */
        const update = (): void => {
            if (lifetime.destroyed) return;
            const height = viewport?.scale === 1 ? viewport.height : view.innerHeight;
            const keyboard =
                viewport?.scale === 1
                    ? Math.max(0, view.innerHeight - height - viewport.offsetTop)
                    : 0;
            const nativeHeight = native.height;
            const keyboardHeight = native.keyboard;
            const available =
                nativeHeight !== undefined && Number.isFinite(nativeHeight) && nativeHeight > 0
                    ? Math.min(height, nativeHeight)
                    : height;
            const overlap =
                keyboardHeight !== undefined &&
                keyboardHeight > 0 &&
                keyboardHeight < view.innerHeight
                    ? keyboardHeight
                    : 0;
            state.set({
                ...native,
                theme: native.theme ?? (theme?.matches ? 'dark' : 'light'),
                visible: !documentRef.hidden && native.visible !== false,
                height: Math.min(available, view.innerHeight - overlap),
                keyboard: Math.max(keyboard, overlap),
            });
        };
        theme?.addEventListener('change', update);
        documentRef.addEventListener('visibilitychange', update);
        view.addEventListener('resize', update);
        viewport?.addEventListener('resize', update);
        viewport?.addEventListener('scroll', update);
        connected = true;
        const stop = driver.connect?.((snapshot) => {
            if (!connected) return;
            native = snapshot;
            update();
        });
        reconcile();
        update();
        lifetime.onDestroy(() => {
            connected = false;
            reconcile();
            handlers.clear();
            stop?.();
            theme?.removeEventListener('change', update);
            documentRef.removeEventListener('visibilitychange', update);
            view.removeEventListener('resize', update);
            viewport?.removeEventListener('resize', update);
            viewport?.removeEventListener('scroll', update);
        });
    });
    return {
        state: state.asReadonly(),
        listenBack: (handle) => {
            if (lifetime.destroyed) return () => undefined;
            handlers.add(handle);
            reconcile();
            return () => {
                handlers.delete(handle);
                reconcile();
            };
        },
        feedback: () => {
            if (connected && layout.haptics !== 'off' && state().visible !== false) {
                void Promise.resolve()
                    .then(() => {
                        if (connected && state().visible !== false) return driver.feedback?.();
                        return undefined;
                    })
                    .catch(() => undefined);
            }
        },
        share: async (data) => {
            if (!connected) return false;
            if (driver.share) {
                await driver.share(data);
                return true;
            }
            const browser = documentRef.defaultView?.navigator;
            if (!browser?.share || (browser.canShare && !browser.canShare(data))) return false;
            await browser.share(data);
            return true;
        },
    };
}

/**
 * Bridge an embedded iOS or Android WebView through synchronous, cancelable Back requests.
 * Native code supplies safe area snapshots through the driver. Normal links, browser history
 * and unhandled back actions remain under host control.
 */
export function webViewHost(driver: UiHostDriver = {}, eventName = 'ui-host-back'): UiHost {
    const documentRef = inject(DOCUMENT);
    return browserHost({
        listenBack: (consume) => {
            /**
             * Ignore non-cancelable notifications to avoid handling navigation twice.
             */
            const back = (event: Event): void => {
                if (event.cancelable && !event.defaultPrevented && consume())
                    event.preventDefault();
            };
            documentRef.addEventListener(eventName, back);
            return () => documentRef.removeEventListener(eventName, back);
        },
        ...driver,
    });
}

/**
 * Structural surface of an already initialized Telegram WebApp. Supply the SDK from the
 * application. Each event subscription is paired with the original listener on teardown.
 */
export interface UiTelegramApp {
    readonly colorScheme: 'light' | 'dark';
    readonly viewportHeight: number;
    readonly isActive?: boolean;
    readonly safeAreaInset?: UiHostState['insets'];
    readonly contentSafeAreaInset?: UiHostState['insets'];
    readonly BackButton: {
        readonly isVisible: boolean;
        show(): void;
        hide(): void;
        onClick(handler: Release): void;
        offClick(handler: Release): void;
    };
    readonly HapticFeedback?: { selectionChanged(): void };
    onEvent(event: string, handler: Release): void;
    offEvent(event: string, handler: Release): void;
}

/**
 * Read Telegram lazily on the client. This adapter owns the BackButton while a UI surface
 * is open. A pre-existing application dispatcher can be supplied instead through webViewHost.
 */
export function telegramHost(load: () => UiTelegramApp): UiHost {
    return browserHost({
        connect: (publish) => {
            const app = load();
            const events = [
                'themeChanged',
                'viewportChanged',
                'safeAreaChanged',
                'contentSafeAreaChanged',
                'activated',
                'deactivated',
            ];
            /**
             * Combine physical and application chrome insets once.
             */
            const edge = (key: 'top' | 'right' | 'left' | 'bottom'): number =>
                (app.safeAreaInset?.[key] ?? 0) + (app.contentSafeAreaInset?.[key] ?? 0);
            /**
             * Publish a full snapshot to avoid keeping stale native geometry after rotation.
             */
            const read = (): void =>
                publish({
                    theme: app.colorScheme,
                    visible: app.isActive ?? true,
                    height: app.viewportHeight || Infinity,
                    insets: {
                        top: edge('top'),
                        bottom: edge('bottom'),
                        left: edge('left'),
                        right: edge('right'),
                    },
                });
            events.forEach((name) => app.onEvent(name, read));
            read();
            return () => events.forEach((name) => app.offEvent(name, read));
        },
        listenBack: (consume) => {
            const button = load().BackButton;
            const restore = button.isVisible;
            button.onClick(consume);
            if (!restore) button.show();
            return () => {
                button.offClick(consume);
                if (!restore) button.hide();
            };
        },
        feedback: () => load().HapticFeedback?.selectionChanged(),
    });
}

/**
 * Accept an app-owned Capacitor listener. Resolving its handle after route destruction
 * must remove the stale listener, including during a rapid close and reopen.
 */
export interface UiCapacitorBack {
    addListener(
        name: 'backButton',
        handler: (event: { canGoBack: boolean }) => void,
    ): Promise<{ remove(): Promise<void> }>;
}

/**
 * Register with Capacitor App only while a layer needs Back. Unhandled requests are passed
 * to the application's router. Other plugin capabilities use the same optional driver.
 */
export function capacitorHost(
    app: UiCapacitorBack,
    navigate: (canGoBack: boolean) => void,
    driver: UiHostDriver = {},
): UiHost {
    return browserHost({
        ...driver,
        listenBack: (consume) => {
            let active = true;
            const pending = app.addListener('backButton', (event) => {
                if (active && !consume()) navigate(event.canGoBack);
            });
            void pending.catch(() => undefined);
            return () => {
                active = false;
                void pending.then((handle) => handle.remove()).catch(() => undefined);
            };
        },
    });
}

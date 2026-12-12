import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { MediaMatcher } from '@angular/cdk/layout';
import { CookieService } from 'ngx-cookie-service';
import {
    DestroyRef,
    Injectable,
    PLATFORM_ID,
    type Signal,
    type WritableSignal,
    computed,
    effect,
    inject,
    signal,
} from '@angular/core';

import { DEFAULT_UI_THEME_CONFIG } from './theme.config';
import {
    UI_THEME_CONFIG,
    UI_THEME_COOKIE_HEADER,
    UI_THEME_INITIAL_MODE,
} from './theme.tokens';
import type { ResolvedTheme, ThemeMode, UiThemeConfig } from './theme.types';
import {
    parseThemeMode,
    readThemeModeFromCookie,
} from './theme.utils';

/**
 * Tracks the user's choice of system, dark, or light and resolves it to the active palette.
 * MediaMatcher follows OS changes. The service synchronizes the root class, data attributes, and
 * color-scheme, and persists the preference when CookieService is available. Inject ThemeService
 * to read its signals directly without passing flags down the component tree.
 */
@Injectable({
    providedIn: 'root',
})
export class ThemeService {
    /**
     * Media query for the OS dark mode preference.
     */
    private static readonly SYSTEM_DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

    /**
     * Angular platform identifier used to separate browser and server behavior.
     */
    private readonly platformId = inject(PLATFORM_ID);

    /**
     * Current document whose root element reflects the active theme.
     */
    private readonly documentRef = inject(DOCUMENT);

    /**
     * Inject CDK MediaMatcher so tests can supply a media query implementation without
     * window.matchMedia.
     */
    private readonly mediaMatcher = inject(MediaMatcher);

    /**
     * Optional persistence. The application can supply a cookie provider suited to its environment
     * or omit cookies entirely.
     */
    private readonly cookieService = inject(CookieService, { optional: true });

    /**
     * Releases browser listeners when the service is destroyed.
     */
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Application configuration, falling back to the default settings.
     */
    private readonly config: UiThemeConfig =
        inject(UI_THEME_CONFIG, { optional: true }) ?? DEFAULT_UI_THEME_CONFIG;

    /**
     * Initial mode supplied by SSR when the server already knows the user's preference.
     */
    private readonly initialModeFromServer: ThemeMode | null =
        inject(UI_THEME_INITIAL_MODE, { optional: true }) ?? null;

    /**
     * Cookie header for the current server request.
     */
    private readonly serverCookieHeader =
        inject(UI_THEME_COOKIE_HEADER, { optional: true }) ?? null;

    /**
     * Guards browser-only work during server rendering.
     */
    private readonly isBrowserPlatform = isPlatformBrowser(this.platformId);

    /**
     * Gates DOM effects and cookie writes until startup finishes.
     */
    private readonly initializedSignal: WritableSignal<boolean> = signal(false);

    /**
     * The user's explicit choice of light, dark, or system.
     */
    private readonly selectedModeSignal: WritableSignal<ThemeMode> = signal(
        this.normalizeMode(this.config.defaultMode),
    );

    /**
     * Allow persistence after an explicit selection, even if the mode is unchanged. Reset suspends
     * writes so later mode or OS changes cannot recreate a deleted cookie.
     */
    private readonly persistSelectedModeSignal = signal(true);

    /**
     * Resolved system preference, either light or dark.
     */
    private readonly systemResolvedThemeSignal: WritableSignal<ResolvedTheme> = signal('light');

    /**
     * Share one temporary style across synchronous theme changes. Remove it on destruction even
     * when the pending task has yet to restore transitions.
     */
    private transitionSuppressionStyle: HTMLStyleElement | null = null;

    /**
     * A single browser task finishes the change after portal observers propagate updates. Clear
     * the timer when the service is destroyed.
     */
    private transitionSuppressionTimer: number | null = null;

    /**
     * Modes available in the current configuration. Use this list to populate a theme picker.
     */
    public readonly availableModes: readonly ThemeMode[] = Object.freeze(
        this.config.enableSystem
            ? (['system', 'dark', 'light'] as const)
            : (['dark', 'light'] as const),
    );

    /**
     * Read-only signal indicating that theme initialization has finished.
     */
    public readonly isInitialized: Signal<boolean> = this.initializedSignal.asReadonly();

    /**
     * Read-only signal for the selected mode.
     */
    public readonly mode: Signal<ThemeMode> = this.selectedModeSignal.asReadonly();

    /**
     * Current OS palette. Use this to show which theme system mode resolves to.
     */
    public readonly systemTheme: Signal<ResolvedTheme> =
        this.systemResolvedThemeSignal.asReadonly();

    /**
     * Resolves explicit light or dark choices directly and follows the OS for system mode. Ignore
     * the time of day so server rendering and hydration start consistently.
     */
    public readonly resolvedTheme: Signal<ResolvedTheme> = computed(() => {
        const selectedMode = this.selectedModeSignal();

        if (selectedMode === 'system' && this.config.enableSystem) {
            return this.systemResolvedThemeSignal();
        }

        return selectedMode === 'dark' ? 'dark' : 'light';
    });

    /**
     * Whether the active palette is dark.
     */
    public readonly isDarkTheme: Signal<boolean> = computed(() => {
        return this.resolvedTheme() === 'dark';
    });

    /**
     * Whether the active palette is light.
     */
    public readonly isLightTheme: Signal<boolean> = computed(() => {
        return this.resolvedTheme() === 'light';
    });

    /**
     * Whether the user selected system mode.
     */
    public readonly isSystemMode: Signal<boolean> = computed(() => {
        return this.selectedModeSignal() === 'system';
    });

    /**
     * Next mode for a control that cycles through light, dark, and optionally system.
     */
    public readonly nextModeInCycle: Signal<ThemeMode> = computed(() => {
        return this.getNextModeInCycle(this.selectedModeSignal());
    });

    /**
     * Synchronize the DOM after initialization. Persist the selected mode independently of the
     * resolved palette so an OS change cannot overwrite a preference saved in another tab.
     * Remove temporary styles on destruction.
     */
    public constructor() {
        this.destroyRef.onDestroy(() => {
            if (this.transitionSuppressionTimer !== null) {
                this.documentRef.defaultView?.clearTimeout(this.transitionSuppressionTimer);
                this.transitionSuppressionTimer = null;
            }
            this.transitionSuppressionStyle?.remove();
            this.transitionSuppressionStyle = null;
        });

        effect(() => {
            if (!this.initializedSignal()) {
                return;
            }

            this.applyThemeToDocument(this.selectedModeSignal(), this.resolvedTheme());
        });

        if (this.isBrowserPlatform) {
            effect(() => {
                if (this.initializedSignal() && this.persistSelectedModeSignal()) {
                    this.persistModeToCookie(this.selectedModeSignal());
                }
            });
        }
    }

    /**
     * Reads the system preference, starts browser observation, and resolves the initial mode from
     * cookies, the document, SSR, or configuration. Repeated calls leave the initialized service
     * intact.
     */
    public initialize(): void {
        if (this.initializedSignal()) {
            return;
        }

        if (this.isBrowserPlatform) {
            this.initializeSystemTheme();
        }

        this.selectedModeSignal.set(this.resolveInitialMode());
        this.initializedSignal.set(true);
    }

    /**
     * Selects a theme mode. An explicit choice resumes cookie persistence after a reset, even when
     * the mode stays the same.
     * @param mode Requested mode.
     */
    public setMode(mode: ThemeMode): void {
        this.persistSelectedModeSignal.set(true);
        this.selectedModeSignal.set(this.normalizeMode(mode));
    }

    /**
     * Switches to light mode.
     */
    public setLightMode(): void {
        this.setMode('light');
    }

    /**
     * Switches to dark mode.
     */
    public setDarkMode(): void {
        this.setMode('dark');
    }

    /**
     * Follows the system preference, falling back to light if system mode is disabled.
     */
    public setSystemMode(): void {
        this.setMode(this.config.enableSystem ? 'system' : 'light');
    }

    /**
     * Switches between light and dark. From system mode, choose the opposite of the currently
     * displayed palette.
     */
    public toggleBetweenLightAndDark(): void {
        this.setMode(this.isDarkTheme() ? 'light' : 'dark');
    }

    /**
     * Cycles from light to dark to system and back to light. Skip system when disabled.
     */
    public cycleMode(): void {
        this.setMode(this.getNextModeInCycle(this.selectedModeSignal()));
    }

    /**
     * Restores the configured default and deletes the preference cookie. OS changes leave it
     * deleted until the user explicitly chooses a mode, even the default.
     */
    public resetToDefaultMode(): void {
        this.persistSelectedModeSignal.set(false);
        this.clearPersistedMode();
        this.selectedModeSignal.set(this.normalizeMode(this.config.defaultMode));
    }

    /**
     * Reads a preference written to the cookie by other code and updates the reactive state.
     */
    public syncModeFromCookie(): void {
        const persistedMode = this.readPersistedModeFromCookie();

        if (!persistedMode) {
            return;
        }

        this.setMode(persistedMode);
    }

    /**
     * Removes the preference cookie without changing the current mode.
     */
    public clearPersistedMode(): void {
        if (!this.cookieService) {
            return;
        }

        this.cookieService.delete(this.config.cookieName, this.config.cookiePath);
    }

    /**
     * Reapplies the active theme to the document. Signals normally handle this automatically. Use
     * it to recover when external code changes root classes.
     */
    public reapplyThemeToDocument(): void {
        this.applyThemeToDocument(this.selectedModeSignal(), this.resolvedTheme());
    }

    /**
     * Picks the initial mode. In the browser, check the cookie, root data attributes, SSR mode,
     * then the configured default. On the server, check the SSR mode before the cookie and
     * default.
     * @returns Normalized initial mode.
     */
    private resolveInitialMode(): ThemeMode {
        if (this.isBrowserPlatform) {
            return this.normalizeMode(
                this.readPersistedModeFromCookie() ??
                this.readModeFromDocumentDataset() ??
                this.initialModeFromServer ??
                this.config.defaultMode,
            );
        }

        return this.normalizeMode(
            this.initialModeFromServer ??
            this.readPersistedModeFromCookie() ??
            this.config.defaultMode,
        );
    }

    /**
     * Read the browser preference once. If system mode is enabled, subscribe to the same
     * MediaQueryList. On destruction, unsubscribe with the matching modern or legacy API.
     */
    private initializeSystemTheme(): void {
        const mediaQueryList = this.mediaMatcher.matchMedia(ThemeService.SYSTEM_DARK_MEDIA_QUERY);
        this.systemResolvedThemeSignal.set(mediaQueryList.matches ? 'dark' : 'light');
        if (!this.config.enableSystem) {
            return;
        }

        /**
         * Updates the system palette without changing the user's mode.
         * @param event Media query result. A match indicates dark mode.
         */
        const onChange = (event: MediaQueryListEvent): void => {
            this.systemResolvedThemeSignal.set(event.matches ? 'dark' : 'light');
        };
        if (typeof mediaQueryList.addEventListener === 'function') {
            mediaQueryList.addEventListener('change', onChange);
            this.destroyRef.onDestroy(() => mediaQueryList.removeEventListener('change', onChange));
        } else {
            mediaQueryList.addListener(onChange);
            this.destroyRef.onDestroy(() => mediaQueryList.removeListener(onChange));
        }
    }

    /**
     * Updates the root dark class, color-scheme, data-theme-mode, data-theme, and any custom data
     * attribute. Flush updated styles before removing transition suppression. Server rendering
     * creates no extra elements.
     * @param selectedMode User preference.
     * @param resolvedTheme Palette to apply.
     */
    private applyThemeToDocument(
        selectedMode: ThemeMode,
        resolvedTheme: ResolvedTheme,
    ): void {
        const rootElement = this.documentRef.documentElement;

        if (!rootElement) {
            return;
        }

        rootElement.classList.toggle(this.config.darkClass, resolvedTheme === 'dark');
        rootElement.style.colorScheme = resolvedTheme;
        rootElement.setAttribute('data-theme-mode', selectedMode);
        rootElement.setAttribute('data-theme', resolvedTheme);

        if (this.config.dataAttribute) {
            rootElement.setAttribute(this.config.dataAttribute, resolvedTheme);
        }

        if (this.config.disableTransitionOnChange && this.isBrowserPlatform) {
            this.temporarilyDisableTransitions();
        }
    }

    /**
     * Suppress transitions and animations until the next browser task. Flush once after setting
     * theme attributes and again after observers and microtasks propagate colors through nested
     * portals. Share a single style and timer across repeated calls. Skip both on the server.
     */
    private temporarilyDisableTransitions(): void {
        const view = this.documentRef.defaultView;
        if (!view) {
            return;
        }
        const styleElement =
            this.transitionSuppressionStyle ?? this.documentRef.createElement('style');

        if (!this.transitionSuppressionStyle) {
            styleElement.textContent = `
                *, *::before, *::after {
                    transition: none !important;
                    animation: none !important;
                }
            `;

            this.transitionSuppressionStyle = styleElement;
            this.documentRef.head.appendChild(styleElement);
        }

        // Measuring before the theme changes would capture the old colors and start a transition
        // once the temporary style is removed.
        void this.documentRef.documentElement.offsetHeight;

        if (this.transitionSuppressionTimer !== null) {
            return;
        }

        this.transitionSuppressionTimer = view.setTimeout(() => {
            this.transitionSuppressionTimer = null;
            if (this.transitionSuppressionStyle !== styleElement) {
                return;
            }

            // Portals can update custom properties after the first layout read. Flush those values
            // before restoring transitions.
            void this.documentRef.documentElement.offsetHeight;
            styleElement.remove();
            this.transitionSuppressionStyle = null;
        }, 0);
    }

    /**
     * Falls back to the configured default, then to light if the default is invalid.
     * @param mode Mode to normalize.
     * @returns A valid theme mode.
     */
    private normalizeMode(mode: string | null | undefined): ThemeMode {
        return (
            parseThemeMode(mode, this.config.enableSystem) ??
            parseThemeMode(
                this.config.defaultMode,
                this.config.enableSystem,
            ) ??
            'light'
        );
    }

    /**
     * Reads the request cookie header on the server when available. Otherwise use CookieService.
     * @returns Stored mode, or null if unavailable.
     */
    private readPersistedModeFromCookie(): ThemeMode | null {
        if (!this.isBrowserPlatform && this.serverCookieHeader) {
            return readThemeModeFromCookie(
                this.serverCookieHeader,
                this.config.cookieName,
                this.config.enableSystem,
            );
        }

        if (!this.cookieService || !this.cookieService.check(this.config.cookieName)) {
            return null;
        }

        return parseThemeMode(
            this.cookieService.get(this.config.cookieName),
            this.config.enableSystem,
        );
    }

    /**
     * Persists the selected mode through CookieService. Keep the system setting even when it
     * currently resolves to light or dark.
     * @param mode User's selected mode.
     */
    private persistModeToCookie(mode: ThemeMode): void {
        if (!this.cookieService) {
            return;
        }

        this.cookieService.set(this.config.cookieName, mode, {
            expires: this.config.cookieMaxAgeDays,
            path: this.config.cookiePath,
            sameSite: 'Lax',
        });
    }

    /**
     * Reads the mode from the root element so an inline script can apply a theme before Angular
     * starts.
     * @returns Mode from the data attributes, or null.
     */
    private readModeFromDocumentDataset(): ThemeMode | null {
        const rootElement = this.documentRef.documentElement;

        if (!rootElement) {
            return null;
        }

        return parseThemeMode(
            rootElement.getAttribute('data-theme-mode'),
            this.config.enableSystem,
        );
    }

    /**
     * Finds the next enabled mode in the cycle.
     * @param currentMode Current selection.
     * @returns Next mode allowed by the configuration.
     */
    private getNextModeInCycle(currentMode: ThemeMode): ThemeMode {
        switch (currentMode) {
            case 'light':
                return 'dark';

            case 'dark':
                return this.config.enableSystem ? 'system' : 'light';

            case 'system':
            default:
                return 'light';
        }
    }
}

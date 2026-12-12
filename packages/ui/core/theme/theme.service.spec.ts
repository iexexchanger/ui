import { Component, PLATFORM_ID, inject } from '@angular/core';
import type { Provider } from '@angular/core';
import { MediaMatcher } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { CookieService } from 'ngx-cookie-service';

import {
    DEFAULT_UI_THEME_CONFIG,
    ThemeService,
    UI_THEME_CONFIG,
    UI_THEME_COOKIE_HEADER,
} from '@ui/core/theme';
import type { ThemeMode, UiThemeConfig } from '@ui/core/theme';

/**
 * Store cookies in memory at the service boundary. This isolates save and delete behavior from
 * jsdom's document.cookie limitations.
 */
class ThemeCookieStore implements Pick<CookieService, 'check' | 'get' | 'set' | 'delete'> {
    private readonly values = new Map<string, string>();
    readonly writtenModes: string[] = [];
    readonly removedNames: string[] = [];

    /**
     * Detect a saved preference, including an explicit choice of system mode.
     */
    check(name: string): boolean {
        return this.values.has(name);
    }

    /**
     * Read the preference in CookieService format.
     */
    get(name: string): string {
        return this.values.get(name) ?? '';
    }

    /**
     * Record each write so tests can inspect deferred effects.
     */
    set(name: string, value: string): void {
        this.values.set(name, value);
        this.writtenModes.push(value);
    }

    /**
     * Delete the preference. A later effect must not recreate it.
     */
    delete(name: string): void {
        this.values.delete(name);
        this.removedNames.push(name);
    }
}

/**
 * Delivers the fields of a MediaQueryListEvent through a real EventTarget without timers or
 * browser APIs missing in jsdom.
 */
class ThemeMediaQueryEvent extends Event implements MediaQueryListEvent {
    readonly media = '(prefers-color-scheme: dark)';

    /**
     * Creates a system preference change for synchronous delivery.
     */
    constructor(readonly matches: boolean) {
        super('change');
    }
}

/**
 * Models OS theme changes through the modern MediaQueryList API. Include legacy methods to satisfy
 * the full platform contract.
 */
class ThemeMediaQueryList extends EventTarget implements MediaQueryList {
    readonly media = '(prefers-color-scheme: dark)';
    matches = false;
    onchange: ((this: MediaQueryList, event: MediaQueryListEvent) => unknown) | null = null;

    /**
     * The service should choose EventTarget instead of this legacy subscription.
     */
    addListener(
        _callback: ((this: MediaQueryList, event: MediaQueryListEvent) => unknown) | null,
    ): void {}

    /**
     * Retained for compatibility with the MediaQueryList interface.
     */
    removeListener(
        _callback: ((this: MediaQueryList, event: MediaQueryListEvent) => unknown) | null,
    ): void {}

    /**
     * Dispatch an OS theme change independently of any user selection.
     */
    change(matches: boolean): void {
        this.matches = matches;
        this.dispatchEvent(new ThemeMediaQueryEvent(matches));
    }
}

/**
 * Bind the public signals to an Angular view so whenStable waits for zoneless DOM and persistence
 * updates without manual change detection.
 */
@Component({ template: '{{ theme.mode() }}:{{ theme.resolvedTheme() }}' })
class ThemeHost {
    readonly theme = inject(ThemeService);
}

/**
 * Options for an isolated browser, server, or cookie-free theme consumer.
 */
interface ThemeFixtureOptions {
    readonly config?: Partial<UiThemeConfig>;
    readonly platform?: 'browser' | 'server';
    readonly cookies?: ThemeCookieStore | null;
    readonly serverCookieHeader?: string;
}

/**
 * Create an isolated injector with controlled dependencies. The test triggers initialization
 * explicitly, as provideTheme does at startup.
 */
function createThemeFixture(options: ThemeFixtureOptions = {}): {
    readonly fixture: ComponentFixture<ThemeHost>;
    readonly cookies: ThemeCookieStore | null;
    readonly media: ThemeMediaQueryList;
} {
    const cookies = options.cookies === undefined ? new ThemeCookieStore() : options.cookies;
    const media = new ThemeMediaQueryList();
    const matcher: Pick<MediaMatcher, 'matchMedia'> = { matchMedia: () => media };
    const providers: Provider[] = [
        { provide: PLATFORM_ID, useValue: options.platform ?? 'browser' },
        {
            provide: UI_THEME_CONFIG,
            useValue: {
                ...DEFAULT_UI_THEME_CONFIG,
                disableTransitionOnChange: false,
                ...options.config,
            },
        },
        { provide: UI_THEME_COOKIE_HEADER, useValue: options.serverCookieHeader ?? null },
        { provide: CookieService, useValue: cookies },
        { provide: MediaMatcher, useValue: matcher },
    ];
    TestBed.configureTestingModule({ providers });
    return { fixture: TestBed.createComponent(ThemeHost), cookies, media };
}

describe('Resetting a saved ThemeService preference', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        document.documentElement.classList.remove('dark');
        document.documentElement.removeAttribute('data-theme-mode');
        document.documentElement.removeAttribute('data-theme');
        document.documentElement.style.removeProperty('color-scheme');
    });

    it('removes the cookie on reset to default and leaves it unset on the next effect', async () => {
        const cookies = new ThemeCookieStore();
        const { fixture } = createThemeFixture({ cookies });
        const theme = fixture.componentInstance.theme;
        theme.initialize();
        theme.setDarkMode();
        await fixture.whenStable();
        expect(cookies.get('theme')).toBe('dark');
        cookies.writtenModes.length = 0;

        theme.resetToDefaultMode();
        await fixture.whenStable();

        expect(theme.mode()).toBe('system');
        expect(document.documentElement.getAttribute('data-theme-mode')).toBe('system');
        expect(cookies.removedNames).toEqual(['theme']);
        expect(cookies.check('theme')).toBe(false);
        expect(cookies.writtenModes).toEqual([]);
    });

    it('leaves the system preference cleared when the OS theme changes', async () => {
        const cookies = new ThemeCookieStore();
        const { fixture, media } = createThemeFixture({ cookies });
        const theme = fixture.componentInstance.theme;
        theme.initialize();
        await fixture.whenStable();
        theme.resetToDefaultMode();
        await fixture.whenStable();
        cookies.writtenModes.length = 0;

        media.change(true);
        await fixture.whenStable();

        expect(theme.mode()).toBe('system');
        expect(theme.resolvedTheme()).toBe('dark');
        expect(document.documentElement.classList.contains('dark')).toBe(true);
        expect(cookies.check('theme')).toBe(false);
        expect(cookies.writtenModes).toEqual([]);
    });

    it('preserves another tab’s selection when the system color changes', async () => {
        const cookies = new ThemeCookieStore();
        const { fixture, media } = createThemeFixture({ cookies });
        const theme = fixture.componentInstance.theme;
        theme.initialize();
        await fixture.whenStable();
        cookies.set('theme', 'light');
        cookies.writtenModes.length = 0;

        media.change(true);
        await fixture.whenStable();

        expect(theme.resolvedTheme()).toBe('dark');
        expect(document.documentElement.dataset['theme']).toBe('dark');
        expect(cookies.get('theme')).toBe('light');
        expect(cookies.writtenModes).toEqual([]);
    });

    it('gets the initial color and subscribes with one MediaMatcher call', async () => {
        const { fixture, media } = createThemeFixture();
        const matchMedia = vi.spyOn(TestBed.inject(MediaMatcher), 'matchMedia');
        const theme = fixture.componentInstance.theme;
        media.matches = true;
        theme.initialize();
        theme.initialize();
        await fixture.whenStable();

        expect(theme.systemTheme()).toBe('dark');
        expect(matchMedia).toHaveBeenCalledTimes(1);
        TestBed.resetTestingModule();
        media.change(false);
        expect(theme.systemTheme()).toBe('dark');
    });

    it.each([
        ['setMode', (theme: ThemeService): void => theme.setMode('system'), 'system'],
        ['setLightMode', (theme: ThemeService): void => theme.setLightMode(), 'light'],
        ['setDarkMode', (theme: ThemeService): void => theme.setDarkMode(), 'dark'],
        ['setSystemMode', (theme: ThemeService): void => theme.setSystemMode(), 'system'],
        [
            'toggleBetweenLightAndDark',
            (theme: ThemeService): void => theme.toggleBetweenLightAndDark(),
            'dark',
        ],
        ['cycleMode', (theme: ThemeService): void => theme.cycleMode(), 'light'],
    ] as const)(
        'persists an explicit choice through %s after reset',
        async (_name, choose, expected) => {
            const cookies = new ThemeCookieStore();
            const { fixture } = createThemeFixture({ cookies });
            const theme = fixture.componentInstance.theme;
            theme.initialize();
            await fixture.whenStable();
            theme.resetToDefaultMode();
            await fixture.whenStable();
            cookies.writtenModes.length = 0;

            choose(theme);
            await fixture.whenStable();

            expect(theme.mode()).toBe(expected);
            expect(cookies.get('theme')).toBe(expected);
            expect(cookies.writtenModes).toEqual([expected]);
        },
    );

    it.each([
        [{ defaultMode: 'dark' }, 'dark'],
        [{ defaultMode: 'system', enableSystem: false }, 'light'],
    ] satisfies readonly [Partial<UiThemeConfig>, ThemeMode][])(
        'resets to normalized configuration %o',
        async (config, expected) => {
            const cookies = new ThemeCookieStore();
            const { fixture } = createThemeFixture({ config, cookies });
            const theme = fixture.componentInstance.theme;
            theme.initialize();
            theme.setLightMode();
            await fixture.whenStable();

            theme.resetToDefaultMode();
            await fixture.whenStable();

            expect(theme.mode()).toBe(expected);
            expect(cookies.check('theme')).toBe(false);
        },
    );

    it('keeps theme controls working without CookieService', async () => {
        const { fixture } = createThemeFixture({ cookies: null });
        const theme = fixture.componentInstance.theme;
        theme.initialize();
        theme.setDarkMode();
        await fixture.whenStable();
        theme.resetToDefaultMode();
        await fixture.whenStable();
        expect(theme.mode()).toBe('system');
        theme.setDarkMode();
        await fixture.whenStable();
        expect(theme.mode()).toBe('dark');
    });

    it('resumes persistence after explicit synchronization with an external cookie following reset', async () => {
        const cookies = new ThemeCookieStore();
        const { fixture, media } = createThemeFixture({ cookies });
        const theme = fixture.componentInstance.theme;
        theme.initialize();
        await fixture.whenStable();
        theme.resetToDefaultMode();
        await fixture.whenStable();
        cookies.set('theme', 'system');
        cookies.writtenModes.length = 0;

        theme.syncModeFromCookie();
        await fixture.whenStable();
        expect(cookies.writtenModes).toEqual(['system']);

        media.change(true);
        await fixture.whenStable();
        expect(theme.resolvedTheme()).toBe('dark');
        expect(cookies.get('theme')).toBe('system');
    });

    it('applies the SSR default without writing a cookie or changing system state', async () => {
        const cookies = new ThemeCookieStore();
        const { fixture, media } = createThemeFixture({
            platform: 'server',
            cookies,
            config: { defaultMode: 'light' },
            serverCookieHeader: 'theme=dark',
        });
        const theme = fixture.componentInstance.theme;
        theme.initialize();
        await fixture.whenStable();
        expect(theme.mode()).toBe('dark');

        theme.resetToDefaultMode();
        media.change(true);
        await fixture.whenStable();

        expect(theme.mode()).toBe('light');
        expect(theme.systemTheme()).toBe('light');
        expect(document.documentElement.getAttribute('data-theme')).toBe('light');
        expect(cookies.writtenModes).toEqual([]);
    });
});

/**
 * Wait for the theme task to finish after pending microtasks and DOM observers. This observes the
 * public effect independently of CSS animation timing.
 */
async function finishThemeTask(): Promise<void> {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
}

describe('ThemeService temporary transition style cleanup', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
        document.documentElement.classList.remove('dark');
        document.documentElement.removeAttribute('data-theme-mode');
        document.documentElement.removeAttribute('data-theme');
        document.documentElement.style.removeProperty('color-scheme');
    });

    it('batches synchronous theme updates and releases the style after each task', async () => {
        const { fixture } = createThemeFixture({
            config: { disableTransitionOnChange: true },
        });
        const theme = fixture.componentInstance.theme;
        theme.initialize();
        await fixture.whenStable();
        await finishThemeTask();
        const append = vi.spyOn(document.head, 'appendChild');

        theme.setDarkMode();
        theme.reapplyThemeToDocument();
        theme.reapplyThemeToDocument();
        theme.setLightMode();
        theme.reapplyThemeToDocument();

        const firstStyles = append.mock.calls
            .map(([node]) => node)
            .filter((node): node is HTMLStyleElement => node instanceof HTMLStyleElement);
        expect(firstStyles).toHaveLength(1);
        expect(firstStyles[0]?.isConnected).toBe(true);
        expect(document.documentElement.getAttribute('data-theme')).toBe('light');
        await fixture.whenStable();
        await finishThemeTask();
        expect(firstStyles.every((style) => !style.isConnected)).toBe(true);

        append.mockClear();
        theme.setDarkMode();
        theme.reapplyThemeToDocument();
        const nextStyles = append.mock.calls
            .map(([node]) => node)
            .filter((node): node is HTMLStyleElement => node instanceof HTMLStyleElement);
        expect(nextStyles).toHaveLength(1);
        expect(nextStyles[0]?.isConnected).toBe(true);
        expect(nextStyles[0]).not.toBe(firstStyles[0]);
        await fixture.whenStable();
        await finishThemeTask();
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
        expect(nextStyles.every((style) => !style.isConnected)).toBe(true);
    });

    it('removes the temporary style and cancels deferred completion on destroy', async () => {
        const { fixture } = createThemeFixture({
            config: { disableTransitionOnChange: true },
        });
        const theme = fixture.componentInstance.theme;
        theme.initialize();
        await fixture.whenStable();
        await finishThemeTask();
        const append = vi.spyOn(document.head, 'appendChild');
        const schedule = vi.spyOn(window, 'setTimeout');
        const cancel = vi.spyOn(window, 'clearTimeout');

        theme.reapplyThemeToDocument();
        const completionTimer = schedule.mock.results[0]?.value;
        expect(completionTimer).toBeDefined();
        // Destroy the environment injector that owns ThemeService as well as the host that
        // displays it.
        TestBed.resetTestingModule();

        const temporaryStyles = append.mock.calls
            .map(([node]) => node)
            .filter((node): node is HTMLStyleElement => node instanceof HTMLStyleElement);
        expect(temporaryStyles).toHaveLength(1);
        expect(temporaryStyles.every((style) => !style.isConnected)).toBe(true);
        expect(cancel).toHaveBeenCalledWith(completionTimer);
        await finishThemeTask();
        expect(temporaryStyles.every((style) => !style.isConnected)).toBe(true);
    });

    it('never creates a browser style during SSR, even on repeated theme updates', async () => {
        const { fixture } = createThemeFixture({
            platform: 'server',
            config: { disableTransitionOnChange: true },
        });
        const append = vi.spyOn(document.head, 'appendChild');
        const theme = fixture.componentInstance.theme;

        theme.initialize();
        theme.setDarkMode();
        await fixture.whenStable();
        theme.reapplyThemeToDocument();

        expect(append).not.toHaveBeenCalled();
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });
});

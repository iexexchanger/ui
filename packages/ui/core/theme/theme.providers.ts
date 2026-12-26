import {
    type EnvironmentProviders,
    importProvidersFrom,
    inject,
    makeEnvironmentProviders,
    provideAppInitializer,
} from '@angular/core';
import { LayoutModule } from '@angular/cdk/layout';

import { DEFAULT_UI_THEME_CONFIG } from './theme.config';
import { ThemeService } from './theme.service';
import { UI_THEME_CONFIG, UI_THEME_INITIAL_MODE } from './theme.tokens';
import type { ThemeMode, UiThemeConfig } from './theme.types';

/**
 * Theme options for app.config.ts. Override defaults or supply the initial mode selected during
 * server rendering.
 */
export interface ProvideThemeOptions {
    /**
     * Override individual settings such as the cookie name, dark class, system mode availability,
     * or theme data attribute.
     * @defaultValue Built-in theme settings
     */
    config?: Partial<UiThemeConfig>;

    /**
     * Initial mode supplied by the server, for example from a request cookie or a saved user
     * preference.
     * @defaultValue null
     */
    initialMode?: ThemeMode | null;
}

/**
 * Applies application overrides to the default theme settings.
 * @param partialConfig Settings to override.
 * @returns Complete theme configuration.
 */
function buildThemeConfig(partialConfig?: Partial<UiThemeConfig>): UiThemeConfig {
    return {
        ...DEFAULT_UI_THEME_CONFIG,
        ...(partialConfig ?? {}),
    };
}

/**
 * Registers CDK MediaMatcher, the resolved configuration, and any initial mode. Initializes
 * ThemeService at startup. Supply your own browser or SSR CookieService if the application needs
 * persistence.
 * @param options Theme settings and initial mode.
 * @returns Environment providers for the application.
 * @example provideTheme({ config: { defaultMode: 'light' } })
 */
export function provideTheme(options: ProvideThemeOptions = {}): EnvironmentProviders {
    return makeEnvironmentProviders([
        /**
         * Register CDK layout providers so ThemeService can inject MediaMatcher.
         */
        importProvidersFrom(LayoutModule),

        /**
         * Resolved theme configuration.
         */
        {
            provide: UI_THEME_CONFIG,
            useValue: buildThemeConfig(options.config),
        },

        /**
         * Initial mode supplied by the application.
         */
        {
            provide: UI_THEME_INITIAL_MODE,
            useValue: options.initialMode ?? null,
        },

        /**
         * Initialize early so the layout, header, and logo can read the resolved theme on their
         * first render.
         */
        provideAppInitializer(() => {
            inject(ThemeService).initialize();
        }),
    ]);
}

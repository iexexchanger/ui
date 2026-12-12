import { InjectionToken } from '@angular/core';

import type { ThemeMode, UiThemeConfig } from './theme.types';

export const UI_THEME_CONFIG = new InjectionToken<UiThemeConfig>('UI_THEME_CONFIG');

/**
 * Initial mode supplied by SSR. Pass light, dark, system, or null.
 */
export const UI_THEME_INITIAL_MODE = new InjectionToken<ThemeMode | null>(
    'UI_THEME_INITIAL_MODE',
);

/**
 * Cookie header scoped to the current SSR request. Browser CookieService cannot read incoming
 * request cookies on the server.
 */
export const UI_THEME_COOKIE_HEADER = new InjectionToken<string | null>(
    'UI_THEME_COOKIE_HEADER',
    {
        providedIn: 'root',
        factory: () => null,
    },
);

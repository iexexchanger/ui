import type { UiThemeConfig } from './theme.types';

export const DEFAULT_UI_THEME_CONFIG: UiThemeConfig = {
    cookieName: 'theme',
    cookieMaxAgeDays: 365,
    cookiePath: '/',
    darkClass: 'dark',
    defaultMode: 'system',
    enableSystem: true,
    disableTransitionOnChange: true,
    dataAttribute: 'data-theme',
};

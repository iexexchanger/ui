/**
 * User preference. ThemeMode records the selection, while ResolvedTheme describes the palette on
 * screen.
 */
export type ThemeMode = 'system' | 'light' | 'dark';

/**
 * Palette applied to the interface. System mode always resolves to light or dark.
 */
export type ResolvedTheme = 'light' | 'dark';

export interface UiThemeConfig {
    /**
     * Name of the cookie that stores the selected mode.
     */
    cookieName: string;

    /**
     * Cookie lifetime in days.
     */
    cookieMaxAgeDays: number;

    /**
     * Path on which the cookie is available.
     */
    cookiePath: string;

    /**
     * Class applied to the root element in dark mode.
     */
    darkClass: string;

    /**
     * Mode used when no preference is available.
     */
    defaultMode: ThemeMode;

    /**
     * Allow users to follow the system preference.
     */
    enableSystem: boolean;

    /**
     * Suppress transitions while switching themes.
     */
    disableTransitionOnChange: boolean;

    /**
     * Optional root data attribute for the resolved palette. Set to null to omit it.
     */
    dataAttribute: string | null;
}

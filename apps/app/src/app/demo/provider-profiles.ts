import type { UiOptions } from '@ui/components/drawer';
import { webViewHost } from '@ui/integrations/mobile-host';

/**
 * Each literal feeds both the live Select and the source example extracted during docs:build.
 * These are explicit policies for comparison. The default provider measures available space.
 */
export const PROVIDER_PROFILES = {
    Desktop: {
        adaptive: { families: { select: 'anchored' } },
        layout: { tabs: 'scroll' },
    },
    Mobile: {
        adaptive: { families: { select: 'drawer' } },
        layout: { tabs: 'select', touchTargets: 'comfortable' },
    },
    Tablet: {
        adaptive: { widthSource: 'container', breakpoint: 480 },
        layout: { navigation: 'rail' },
    },
    Editor: {
        locale: {
            locale: 'ru-RU',
            fallback: 'en',
            timezone: 'Europe/Moscow',
            currency: 'RUB',
            firstDayOfWeek: 1,
        },
        adaptive: { widthSource: 'container', breakpoint: 768 },
        layout: { navigation: 'auto', table: 'auto', touchTargets: 'auto' },
        shortcuts: { enabled: true, bindings: { 'mod+s': 'save', 'mod+k': 'search' } },
        forms: { protectUnsavedChanges: true, focusFirstError: true },
        persistence: { storage: 'session', version: 1 },
    },
    WebView: {
        host: () => webViewHost(),
        adaptive: { families: { select: 'fullscreen' } },
        layout: { touchTargets: 'comfortable' },
    },
} satisfies Record<string, UiOptions>;

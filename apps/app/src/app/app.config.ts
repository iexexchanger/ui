import type { ApplicationConfig } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, type Routes, withInMemoryScrolling } from '@angular/router';

import { provideUiAdaptiveControls } from '@ui/components/drawer';
import { provideUiLayout } from '@ui/core/behavior/layout';
import { provideUiPreferences } from '@ui/core/behavior/preferences';
import { provideTheme } from '@ui/core/theme';
import { provideUiDevtools } from '@ui/integrations/devtools';

import { routes } from './app.routes';

/**
 * Share navigation and rendering defaults between the showcase and SSR. Register only the
 * providers the shell uses so feature-specific services stay with their lazy examples.
 * @param pages Routes including the application-specific fallback.
 * @returns The same provider configuration for server rendering and hydration.
 */
export function showcaseConfig(pages: Routes): ApplicationConfig {
    return {
        providers: [
            provideUiDevtools(),
            provideUiAdaptiveControls(),
            provideUiLayout({ tabs: 'auto' }),
            provideUiPreferences({}),
            provideHttpClient(),
            provideRouter(
                pages,
                withInMemoryScrolling({
                    anchorScrolling: 'enabled',
                    scrollPositionRestoration: 'top',
                }),
            ),
            provideTheme({
                initialMode: 'light',
                config: {
                    defaultMode: 'light',
                    dataAttribute: 'data-theme',
                },
            }),
        ],
    };
}

export const appConfig = showcaseConfig(routes);

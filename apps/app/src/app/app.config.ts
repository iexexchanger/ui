import { provideUiDevtools } from '@ui/integrations/devtools';
import { provideUi } from '@ui/components/drawer';
import type { ApplicationConfig } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, type Routes, withInMemoryScrolling } from '@angular/router';

import { provideTheme } from '@ui/core/theme';

import { routes } from './app.routes';

/**
 * Shares navigation, adaptive controls and theming between the showcase and the documentation.
 * @param pages Routes including the application-specific fallback.
 * @returns The same provider configuration for server rendering and hydration.
 */
export function showcaseConfig(pages: Routes): ApplicationConfig {
    return {
        providers: [
            provideUi({ devtools: provideUiDevtools() }),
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

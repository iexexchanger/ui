import type { ApplicationConfig } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { provideTheme } from '@ui/core/theme';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
    providers: [
        provideHttpClient(),
        provideRouter(
            routes,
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

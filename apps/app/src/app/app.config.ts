import type { ApplicationConfig } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, type Routes, withInMemoryScrolling } from '@angular/router';

import { provideTheme } from '@ui/core/theme';

import { routes } from './app.routes';

/**
 * Настраивает общие навигацию и тему для витрины и сайта документации.
 * @param pages Маршруты конкретного приложения, включая его обработчик неизвестного адреса.
 * @returns Конфигурация с одинаковыми настройками на сервере и в браузере.
 */
export function showcaseConfig(pages: Routes): ApplicationConfig {
    return {
        providers: [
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

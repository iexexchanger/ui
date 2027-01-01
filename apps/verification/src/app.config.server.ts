import { mergeApplicationConfig, type ApplicationConfig } from '@angular/core';
import { RenderMode, provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';

/**
 * The server renders only the public component hydration fixtures. Contract and load tests run on
 * the client. Both platforms use the hydration providers in appConfig.
 */
const serverConfig: ApplicationConfig = {
    providers: [
        provideServerRendering(
            withRoutes([
                { path: 'mobile-workspace', renderMode: RenderMode.Server },
                { path: 'sidebar-navigation', renderMode: RenderMode.Server },
                { path: 'sdk-forms', renderMode: RenderMode.Server },
                { path: 'interaction-adapters', renderMode: RenderMode.Server },
                { path: 'sdk-text', renderMode: RenderMode.Server },
                { path: 'ssr', renderMode: RenderMode.Server },
                { path: 'code-block', renderMode: RenderMode.Server },
                { path: 'code-block-streaming', renderMode: RenderMode.Server },
                { path: 'table', renderMode: RenderMode.Server },
                { path: 'chart-carousel', renderMode: RenderMode.Server },
                { path: 'early-navigation', renderMode: RenderMode.Server },
                { path: 'early-input', renderMode: RenderMode.Server },
                { path: 'number-field', renderMode: RenderMode.Server },
                { path: 'attachment-trace', renderMode: RenderMode.Server },
                { path: 'virtual-lists', renderMode: RenderMode.Server },
                { path: 'select-virtual', renderMode: RenderMode.Server },
                { path: '**', renderMode: RenderMode.Client },
            ]),
        ),
    ],
};

export const serverAppConfig = mergeApplicationConfig(appConfig, serverConfig);

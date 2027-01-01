import type { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import {
    provideClientHydration,
    withEventReplay,
    withI18nSupport,
} from '@angular/platform-browser';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
    providers: [
        provideRouter(routes),
        provideClientHydration(withEventReplay(), withI18nSupport()),
    ],
};

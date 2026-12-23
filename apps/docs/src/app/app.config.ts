import {
    InjectionToken,
    TransferState,
    inject,
    makeStateKey,
    mergeApplicationConfig,
} from '@angular/core';
import {
    provideClientHydration,
    withEventReplay,
    withI18nSupport,
} from '@angular/platform-browser';
import { TitleStrategy } from '@angular/router';
import { READ_REFERENCE } from '@demo/reference-reader';
import { HYDRATE_SIDEBAR } from '../../../app/src/app/app.component';
import { showcaseConfig } from '../../../app/src/app/app.config';
import { pages } from './app.routes';
import { DocumentationTitle } from './metadata';

export const SERVER_REFERENCES = new InjectionToken<Readonly<Record<string, string>>>(
    'SSR references',
);

/**
 * Сохраняет только открытый справочник в состоянии конкретной страницы. При первой
 * подписке в браузере отдаёт тот же снимок без повторной загрузки файла.
 * @returns Чтение JSON по пути из каталога или null для перехода на обычный HTTP.
 */
function referenceReader(): (path: string) => string | null {
    const state = inject(TransferState);
    const references = inject(SERVER_REFERENCES, { optional: true });
    return (path: string): string | null => {
        const key = makeStateKey<string>(path);
        if (references) {
            const text = references['/' + path];
            if (!text) {
                throw new Error('Missing reference: ' + path);
            }
            state.set(key, text);
            return text;
        }
        const text = state.get(key, null);
        state.remove(key);
        return text;
    };
}

export const appConfig = mergeApplicationConfig(showcaseConfig(pages), {
    providers: [
        { provide: HYDRATE_SIDEBAR, useValue: true },
        { provide: READ_REFERENCE, useFactory: referenceReader },
        provideClientHydration(withEventReplay(), withI18nSupport()),
        { provide: TitleStrategy, useClass: DocumentationTitle },
    ],
});

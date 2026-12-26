import { ViewportScroller } from '@angular/common';
import {
    ApplicationRef,
    DOCUMENT,
    InjectionToken,
    TransferState,
    afterNextRender,
    inject,
    makeStateKey,
    mergeApplicationConfig,
    provideAppInitializer,
} from '@angular/core';
import {
    provideClientHydration,
    withEventReplay,
    withI18nSupport,
} from '@angular/platform-browser';
import { Router, TitleStrategy } from '@angular/router';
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

/**
 * The router skips its initial scroll during hydration, while manual history restoration
 * can leave a reloaded permalink at the top. WebKit can also focus the right section before
 * the final layout shifts its heading off screen. Respect any new scroll position or focus.
 */
function restoreInitialFragment(): void {
    const app = inject(ApplicationRef);
    const document = inject(DOCUMENT);
    const router = inject(Router);
    const scroller = inject(ViewportScroller);
    afterNextRender(async () => {
        const view = document.defaultView;
        if (!view?.location.hash) return;
        const initial = view.location.href;
        const interaction = new AbortController();
        /**
         * Native fragment navigation also emits scroll events. Only user input should
         * cancel alignment while WebKit is moving focus to the requested section.
         */
        const cancel = (): void => interaction.abort();
        for (const event of ['pointerdown', 'wheel', 'keydown', 'touchstart']) {
            view.addEventListener(event, cancel, { passive: true, signal: interaction.signal });
        }
        try {
            await app.whenStable();
            await document.fonts.ready;
            if (interaction.signal.aborted || app.destroyed || view.location.href !== initial)
                return;
        } finally {
            interaction.abort();
        }
        const navigation = router.lastSuccessfulNavigation();
        const fragment = navigation?.finalUrl?.fragment;
        if (!fragment || navigation.previousNavigation) return;
        const target = document.getElementById(fragment);
        const active = document.activeElement;
        if (!target) return;
        const untouched = view.scrollY === 0 && active === document.body;
        if (!untouched && active !== target) return;
        scroller.scrollToAnchor(fragment, { behavior: 'instant' });
    });
}

export const appConfig = mergeApplicationConfig(showcaseConfig(pages), {
    providers: [
        provideAppInitializer(restoreInitialFragment),
        { provide: HYDRATE_SIDEBAR, useValue: true },
        { provide: READ_REFERENCE, useFactory: referenceReader },
        provideClientHydration(withEventReplay(), withI18nSupport()),
        { provide: TitleStrategy, useClass: DocumentationTitle },
    ],
});

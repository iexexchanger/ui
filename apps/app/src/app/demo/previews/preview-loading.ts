import type { Type } from '@angular/core';
import { Observable, catchError, combineLatest, defer, map, of, startWith, switchMap } from 'rxjs';

export type PreviewLoader = () => Promise<Type<unknown>>;
export type PreviewLoaders = Readonly<Record<string, PreviewLoader>>;

export type PreviewLoadState =
    | { readonly status: 'idle' | 'loading' | 'error'; readonly component: null }
    | { readonly status: 'ready'; readonly component: Type<unknown> };

/**
 * A dynamic import cannot be canceled. switchMap stops listening to stale imports so only the
 * current family can update the preview. defer converts synchronous loader exceptions to the
 * same error state as rejected imports. Retrying starts a fresh import. Unknown names yield an
 * empty preview without an error.
 */
export function previewLoadingState(
    names: Observable<string>,
    attempts: Observable<number>,
    loaders: Readonly<Partial<PreviewLoaders>>,
): Observable<PreviewLoadState> {
    return combineLatest([names, attempts]).pipe(
        switchMap(([name]) => {
            // Object.hasOwn excludes inherited keys such as constructor and toString.
            const load = Object.hasOwn(loaders, name) ? loaders[name] : undefined;
            if (!load) {
                return of<PreviewLoadState>({ status: 'idle', component: null });
            }
            return defer(load).pipe(
                map((component): PreviewLoadState => ({ status: 'ready', component })),
                startWith<PreviewLoadState>({ status: 'loading', component: null }),
                catchError(() => of<PreviewLoadState>({ status: 'error', component: null })),
            );
        }),
    );
}

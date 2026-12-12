import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, defer, map, of, shareReplay, tap, throwError } from 'rxjs';
import type {
    DemoComponentReference,
    DemoMemberReference,
    DemoPartReference,
} from '../component-reference.types';
import { findComponent } from './catalog';
import { READ_REFERENCE } from './reference-reader';

/**
 * Narrows the value to a JSON object before validating individual required fields.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validates the entire public binding, including the set of allowed string kinds.
 */
function isMember(value: unknown): value is DemoMemberReference {
    if (!isRecord(value)) {
        return false;
    }
    const kind = value['kind'];
    return (
        (kind === 'input' || kind === 'model' || kind === 'output') &&
        typeof value['name'] === 'string' &&
        typeof value['binding'] === 'string' &&
        typeof value['valueType'] === 'string' &&
        typeof value['defaultValue'] === 'string'
    );
}

/**
 * Checks the name, selector, and every binding description for one component part.
 */
function isPart(value: unknown): value is DemoPartReference {
    return (
        isRecord(value) &&
        typeof value['name'] === 'string' &&
        typeof value['selector'] === 'string' &&
        Array.isArray(value['members']) &&
        value['members'].every(isMember)
    );
}

/**
 * Validates the entire resource against the requested component family's schema.
 * @param value Decoded JSON from the static file server.
 * @param name Component family name in the demo catalog.
 */
function isReference(value: unknown, name: string): value is DemoComponentReference {
    return (
        isRecord(value) &&
        value['name'] === name &&
        typeof value['example'] === 'string' &&
        (value['preview'] === null || typeof value['preview'] === 'string') &&
        Array.isArray(value['keys']) &&
        value['keys'].every((key: unknown) => typeof key === 'string') &&
        Array.isArray(value['parts']) &&
        value['parts'].length > 0 &&
        value['parts'].every(isPart)
    );
}

/**
 * Decodes a static resource before passing it to the page template.
 * @throws If the response lacks the requested component's API reference.
 */
function parseReference(text: string, name: string): DemoComponentReference {
    const value: unknown = JSON.parse(text);
    if (!isReference(value, name)) {
        throw new Error(`Invalid component reference: ${name}`);
    }
    return value;
}

/**
 * Открывает справку выбранного компонента, а исходники запрашивает по требованию.
 * Повторные подписки разделяют активный запрос. Неуспешные ответы не попадают в кеш.
 * При гидратации использует ту же версию данных, по которой построена страница.
 */
@Injectable({ providedIn: 'root' })
export class DemoAssetsService {
    private readonly readReference = inject(READ_REFERENCE, { optional: true });
    private readonly http = inject(HttpClient);
    private readonly document = inject(DOCUMENT);
    private readonly references = new Map<string, Observable<DemoComponentReference>>();
    private readonly sources = new Map<string, Observable<string>>();

    /**
     * Проверяет серверную и загруженную по HTTP справку по одной схеме.
     * @param name Публичное имя семейства из каталога.
     * @returns Поток описания API или ошибка для неизвестного имени и некорректного JSON.
     */
    reference(name: string): Observable<DemoComponentReference> {
        const entry = findComponent(name);
        if (!entry) {
            return throwError(() => new Error('Unknown component'));
        }
        const snapshot = this.readReference?.(entry.referenceAsset);
        if (snapshot != null) {
            return defer(() => of(parseReference(snapshot, name)));
        }
        return this.load(
            entry.referenceAsset,
            (text) => parseReference(text, name),
            this.references,
        );
    }

    /**
     * Fetches example source from the selected family's hashed path.
     * @param name Public name of the component whose source the user opened.
     * @returns Shared text stream that rejects empty responses and HTML error pages.
     */
    source(name: string): Observable<string> {
        const entry = findComponent(name);
        if (!entry) {
            return throwError(() => new Error('Unknown component'));
        }
        return this.load(
            entry.sourceAsset,
            (text) => {
                if (!text.trim() || /^\s*(?:<!doctype html|<html\b)/i.test(text)) {
                    throw new Error('Invalid example source');
                }
                return text;
            },
            this.sources,
        );
    }

    /**
     * Each subscription gets the cached response or current request for its catalog path.
     * During loading, shareReplay shares the request and cancels it when the last reader
     * leaves. The same stream supports another attempt after failure or cancellation.
     * @param path Hashed path relative to the site's baseURI.
     * @param decode Validates the response body and returns the value for the page.
     * @param resources Catalog cache for this resource type.
     */
    private load<T>(
        path: string,
        decode: (text: string) => T,
        resources: Map<string, Observable<T>>,
    ): Observable<T> {
        return defer(() => {
            const existing = resources.get(path);
            if (existing) {
                return existing;
            }
            const url = new URL(path, this.document.baseURI).href;
            const request = this.http.get(url, { responseType: 'text' }).pipe(
                map(decode),
                // Cache the response before notifying subscribers. take(1) can unsubscribe
                // synchronously before the HTTP stream completes.
                tap((value) => resources.set(path, of(value))),
                shareReplay({ bufferSize: 1, refCount: true }),
            );
            resources.set(path, request);
            return request;
        });
    }
}

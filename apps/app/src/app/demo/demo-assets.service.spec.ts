import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { retry } from 'rxjs';
import { findComponent } from './catalog';
import * as catalog from './catalog';
import { DemoAssetsService } from './demo-assets.service';

/** Exercises HTTP cancellation, caching, errors, and deployment under /demo/. */
describe('Demo page assets', () => {
    let service: DemoAssetsService;
    let http: HttpTestingController;
    const entry = findComponent('button')!;
    const base = 'https://example.test/demo/';

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                { provide: DOCUMENT, useValue: { baseURI: base } },
            ],
        });
        service = TestBed.inject(DemoAssetsService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        http.verify();
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    function reference(): string {
        return JSON.stringify({
            name: 'button',
            exampleRoute: 'foundations',
            exampleSource: 'button-examples.component.ts',
            example: '<button uiButton>Example</button>',
            preview: '<button uiButton>Button</button>',
            keys: [],
            parts: [
                {
                    name: 'UiButtonComponent',
                    selector: 'button[uiButton]',
                    source: 'button.ts',
                    members: [],
                },
            ],
        });
    }

    it('shares a request across subscribers and caches a successful response', () => {
        const first = vi.fn();
        const second = vi.fn();
        service.reference('button').subscribe(first);
        service.reference('button').subscribe(second);
        http.expectOne(base + entry.referenceAsset).flush(reference());
        expect(first).toHaveBeenCalledOnce();
        expect(second).toHaveBeenCalledOnce();
        service.reference('button').subscribe(first);
        http.expectNone(base + entry.referenceAsset);
        expect(first).toHaveBeenCalledTimes(2);
    });

    it('cancels a request when its last subscriber leaves and allows a new load', () => {
        const subscription = service.source('button').subscribe();
        const request = http.expectOne(base + entry.sourceAsset);
        subscription.unsubscribe();
        expect(request.cancelled).toBe(true);
        const result = vi.fn();
        service.source('button').subscribe(result);
        http.expectOne(base + entry.sourceAsset).flush('export class ButtonExamples {}');
        expect(result).toHaveBeenCalledWith('export class ButtonExamples {}');
    });

    it('joins an existing request for the same file when resubscribing after cancellation', () => {
        const source = service.source('button');
        const cancelled = source.subscribe();
        const url = base + entry.sourceAsset;
        const first = http.expectOne(url);
        cancelled.unsubscribe();
        expect(first.cancelled).toBe(true);

        const currentValue = vi.fn();
        const repeatedValue = vi.fn();
        service.source('button').subscribe(currentValue);
        source.subscribe(repeatedValue);
        http.expectOne(url).flush('export class SharedSource {}');
        expect(currentValue).toHaveBeenCalledWith('export class SharedSource {}');
        expect(repeatedValue).toHaveBeenCalledWith('export class SharedSource {}');
    });

    it('rejects JSON with a non-string binding kind', () => {
        const error = vi.fn();
        service.reference('button').subscribe({ error });
        http.expectOne(base + entry.referenceAsset).flush(
            JSON.stringify({
                name: 'button',
                example: '',
                preview: null,
                keys: [],
                parts: [
                    {
                        name: 'UiButton',
                        selector: 'button',
                        members: [
                            {
                                name: 'size',
                                binding: 'size',
                                kind: ['model'],
                                valueType: 'string',
                                defaultValue: '',
                            },
                        ],
                    },
                ],
            }),
        );
        expect(error).toHaveBeenCalledOnce();
    });

    it('lets a new reader join a retry in progress', () => {
        const first = vi.fn();
        const second = vi.fn();
        const url = base + entry.sourceAsset;
        service.source('button').pipe(retry(1)).subscribe(first);
        http.expectOne(url).flush('', { status: 503, statusText: 'Unavailable' });
        service.source('button').subscribe(second);
        http.expectOne(url).flush('export class Source {}');
        expect(first).toHaveBeenCalledWith('export class Source {}');
        expect(second).toHaveBeenCalledWith('export class Source {}');
    });

    it('caches neither HTTP errors nor malformed responses', () => {
        const error = vi.fn();
        service.reference('button').subscribe({ error });
        http.expectOne(base + entry.referenceAsset).flush('Unavailable', {
            status: 503,
            statusText: 'Unavailable',
        });
        service.reference('button').subscribe({ error });
        http.expectOne(base + entry.referenceAsset).flush(
            JSON.stringify({ name: 'card', parts: [] }),
        );
        expect(error).toHaveBeenCalledTimes(2);
        const result = vi.fn();
        service.reference('button').subscribe(result);
        http.expectOne(base + entry.referenceAsset).flush(reference());
        expect(result).toHaveBeenCalledOnce();
    });

    it('rejects SPA fallback HTML as TypeScript and skips requests for unknown names', () => {
        const error = vi.fn();
        service.source('button').subscribe({ error });
        http.expectOne(base + entry.sourceAsset).flush('<!doctype html><html></html>');
        service.reference('../unknown').subscribe({ error });
        expect(error).toHaveBeenCalledTimes(2);
        http.expectNone((request) => request.url.includes('unknown'));
    });

    it('reuses a shared source file across neighboring component families', () => {
        // Each family now has its own source file. Model a shared asset independently of the
        // generator to cover the cache contract.
        const sharedSource = 'examples/shared-source.test.txt';
        const first = { ...entry, name: 'first', sourceAsset: sharedSource };
        const second = { ...entry, name: 'second', sourceAsset: sharedSource };
        vi.spyOn(catalog, 'findComponent').mockImplementation((name) => {
            if (name === first.name) return first;
            if (name === second.name) return second;
            return undefined;
        });
        service.source(first.name).subscribe();
        http.expectOne(base + sharedSource).flush('export class SharedExamples {}');
        const result = vi.fn();
        service.source(second.name).subscribe(result);
        http.expectNone(base + sharedSource);
        expect(result).toHaveBeenCalledWith('export class SharedExamples {}');
    });
});

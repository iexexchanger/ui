import { deferred } from '../../../../tests/helpers/deferred';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import {
    provideUiLocale,
    provideUiProfile,
    injectUiResource,
    injectUiErrors,
    provideUiErrors,
    type UiOptionPage,
    type UiOptionRequest,
} from '@ui/core/behavior';

describe('Shared reads and local feedback', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('shares one read without allowing one consumer to cancel the other', async () => {
        const result = deferred<UiOptionPage<string>>();
        const loader = vi.fn((_request: UiOptionRequest) => result.promise);
        const options = { key: 'cities', loader, deduplicate: true, cacheTime: 30000 };
        const [left, right] = TestBed.runInInjectionContext(() => [
            injectUiResource(options),
            injectUiResource(options),
        ]);
        const pending = Promise.all([left.search('la'), right.search('la')]);
        await vi.waitFor(() => expect(loader).toHaveBeenCalledTimes(1));
        left.cancel();
        expect(loader.mock.calls[0]?.[0].signal.aborted).toBe(false);
        result.resolve({ items: ['Lagos'] });
        await pending;
        expect(left.status()).toBe('cancelled');
        expect(right.items()).toEqual(['Lagos']);
        await left.search('la');
        expect(left.items()).toEqual(['Lagos']);
        expect(loader).toHaveBeenCalledOnce();
    });

    it('shares the next page and its retry while keeping the cursor of each reader', async () => {
        const loader = vi
            .fn<(request: UiOptionRequest) => Promise<UiOptionPage<string>>>()
            .mockResolvedValueOnce({ items: ['first'], next: '' })
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValue({ items: ['last'] });
        const options = { key: 'cities', loader, deduplicate: true, cacheTime: 30000 };
        const [left, right] = TestBed.runInInjectionContext(() => [
            injectUiResource(options),
            injectUiResource(options),
        ]);
        await Promise.all([left.search('la'), right.search('la')]);
        await Promise.all([left.more(), right.more()]);
        expect(loader).toHaveBeenCalledTimes(2);
        expect([left.status(), right.status()]).toEqual(['error', 'error']);
        await Promise.all([left.retry(), right.retry()]);
        expect(loader.mock.calls.map(([request]) => request.cursor)).toEqual([null, '', '']);
        expect(left.items()).toEqual(['first', 'last']);
        expect(right.items()).toEqual(left.items());
    });

    it('reuses completed pages until a refresh replaces the same query and cursor', async () => {
        let version = 1;
        const loader = vi.fn(async ({ cursor }: UiOptionRequest) => ({
            items: [version],
            next: cursor === null ? 'next' : null,
        }));
        const source = TestBed.runInInjectionContext(() =>
            injectUiResource({ key: 'cities', loader, cacheTime: 30000 }),
        );
        await source.search('la');
        await source.more();
        version = 2;
        await source.search('la');
        await source.more();
        expect(source.items()).toEqual([1, 1]);
        expect(loader).toHaveBeenCalledTimes(2);
        await source.refresh();
        await source.more();
        expect(source.items()).toEqual([2, 2]);
        expect(loader).toHaveBeenCalledTimes(4);
    });

    it('discards later cached pages when the first page expires sooner', async () => {
        vi.useFakeTimers();
        try {
            let version = 1;
            const source = TestBed.runInInjectionContext(() =>
                injectUiResource({
                    key: 'cities',
                    cacheTime: 100,
                    loader: async ({ cursor }) => ({
                        items: [version],
                        next: cursor === null ? 'next' : null,
                    }),
                }),
            );
            await source.search('la');
            vi.advanceTimersByTime(60);
            await source.more();
            vi.advanceTimersByTime(40);
            version = 2;
            await source.search('la');
            await source.more();
            expect(source.items()).toEqual([2, 2]);
        } finally {
            vi.useRealTimers();
        }
    });

    it('shares a pending automatic retry until the last reader cancels', async () => {
        vi.useFakeTimers();
        try {
            const page = deferred<UiOptionPage<string>>();
            const loader = vi
                .fn<(request: UiOptionRequest) => Promise<UiOptionPage<string>>>()
                .mockRejectedValueOnce(new Error('offline'))
                .mockImplementation(() => page.promise);
            const options = { key: 'cities', loader, deduplicate: true, retry: 1 };
            const [left, right] = TestBed.runInInjectionContext(() => [
                injectUiResource(options),
                injectUiResource(options),
            ]);
            const pending = Promise.all([left.search('la'), right.search('la')]);
            await vi.advanceTimersByTimeAsync(150);
            expect(loader).toHaveBeenCalledTimes(2);
            const retry = loader.mock.calls[1]?.[0].signal;
            left.cancel();
            expect(retry?.aborted).toBe(false);
            right.cancel();
            expect(retry?.aborted).toBe(true);
            await pending;
            page.resolve({ items: ['late'] });
            expect(left.items()).toEqual([]);
            expect(right.items()).toEqual([]);
        } finally {
            vi.useRealTimers();
        }
    });

    it('refreshes a cached page without overwriting newer data when a late read finishes', async () => {
        const pending = deferred<UiOptionPage<string>>();
        const loader = vi
            .fn<(request: UiOptionRequest) => Promise<UiOptionPage<string>>>()
            .mockImplementationOnce(() => pending.promise)
            .mockResolvedValueOnce({ items: ['fresh'] })
            .mockResolvedValueOnce({ items: ['updated'] });
        const options = { key: 'cities', loader, deduplicate: true, cacheTime: 30000 };
        const [left, right] = TestBed.runInInjectionContext(() => [
            injectUiResource(options),
            injectUiResource(options),
        ]);
        const first = left.search('');
        await Promise.resolve();
        await right.refresh();
        expect(loader.mock.calls[0]?.[0].signal.aborted).toBe(false);
        pending.resolve({ items: ['old'] });
        await first;
        await left.search('');
        expect(left.items()).toEqual(['fresh']);
        await right.refresh();
        await left.search('');
        expect(left.items()).toEqual(['updated']);
        expect(loader).toHaveBeenCalledTimes(3);
    });

    it('drops a queued shared read before dispatch when the account switches', async () => {
        const account = signal<string | null>('first');
        TestBed.configureTestingModule({
            providers: [provideUiProfile({ application: 'test', account, storage: 'memory' })],
        });
        const loader = vi.fn(async () => ({ items: [account()] }));
        const options = { key: 'private', loader, deduplicate: true, cacheTime: 30000 };
        const [left, right] = TestBed.runInInjectionContext(() => [
            injectUiResource(options),
            injectUiResource(options),
        ]);
        TestBed.tick();
        const pending = Promise.all([left.search('private'), right.search('private')]);
        account.set('second');
        await pending;
        expect(loader).not.toHaveBeenCalled();
        expect(left.status()).toBe('cancelled');
        expect(right.query()).toBe('');
        await right.search('public');
        expect(right.items()).toEqual(['second']);
    });

    it('dispatches a queued page for a remaining reader in the original scope', async () => {
        const scope = signal('first');
        const loader = vi.fn(async () => ({ items: ['shared'] }));
        const options = { key: 'cities', loader, deduplicate: true };
        const [left, right] = TestBed.runInInjectionContext(() => [
            injectUiResource({ ...options, scope }),
            injectUiResource({ ...options, scope: signal('first') }),
        ]);
        const pending = Promise.all([left.search('la'), right.search('la')]);
        scope.set('second');
        await pending;
        expect(loader).toHaveBeenCalledOnce();
        expect(left.items()).toEqual([]);
        expect(right.items()).toEqual(['shared']);
    });

    it('keeps debounced input in its original scope even before effects run', async () => {
        vi.useFakeTimers();
        try {
            const scope = signal('first');
            const loader = vi.fn(async () => ({ items: [scope()] }));
            const source = TestBed.runInInjectionContext(() =>
                injectUiResource({ key: 'private', loader, scope, debounce: 20 }),
            );
            TestBed.tick();
            const pending = source.search('private');
            vi.advanceTimersByTime(20);
            scope.set('second');
            await pending;
            expect(loader).not.toHaveBeenCalled();
            expect(source.query()).toBe('');
        } finally {
            vi.useRealTimers();
        }
    });

    it('checks the scope after a retry delay before sending the previous query', async () => {
        vi.useFakeTimers();
        try {
            const scope = signal('first');
            const loader = vi.fn(async () => {
                throw new Error('offline');
            });
            const source = TestBed.runInInjectionContext(() =>
                injectUiResource({ key: 'private', loader, scope, retry: 1 }),
            );
            TestBed.tick();
            const pending = source.search('private');
            await vi.advanceTimersByTimeAsync(0);
            vi.advanceTimersByTime(150);
            scope.set('second');
            await pending;
            expect(loader).toHaveBeenCalledOnce();
            expect(source.issue()).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });

    it('clears account data and ignores late uncooperative loaders', async () => {
        const scope = signal('a');
        const slow = deferred<UiOptionPage<string>>();
        const resource = TestBed.runInInjectionContext(() =>
            injectUiResource({
                key: 'private',
                scope,
                loader: async ({ query }) =>
                    query === 'slow' ? slow.promise : { items: [scope()] },
            }),
        );
        await resource.search('');
        expect(resource.items()).toEqual(['a']);
        const pending = resource.search('slow');
        scope.set('b');
        TestBed.tick();
        slow.resolve({ items: ['a'] });
        await pending;
        expect(resource.items()).toEqual([]);
        await resource.search('');
        expect(resource.items()).toEqual(['b']);
    });

    it('hides the previous profile immediately and cannot reuse its cached page', async () => {
        const account = signal<string | null>('first');
        TestBed.configureTestingModule({
            providers: [provideUiProfile({ application: 'test', account, storage: 'memory' })],
        });
        const loader = vi.fn(async () => ({ items: [account()] }));
        const resource = TestBed.runInInjectionContext(() =>
            injectUiResource({ key: 'private', loader, cacheTime: 30000 }),
        );
        await resource.search('q');
        account.set('next');
        expect(resource.items()).toEqual([]);
        await resource.search('q');
        expect(resource.items()).toEqual(['next']);
        expect(loader).toHaveBeenCalledTimes(2);
    });

    it('aborts a scheduled retry when the consumer cancels', async () => {
        vi.useFakeTimers();
        try {
            const loader = vi.fn(async () => {
                throw new Error('unavailable');
            });
            const resource = TestBed.runInInjectionContext(() =>
                injectUiResource({ key: 'retry', loader, retry: 3 }),
            );
            const pending = resource.search('');
            await vi.advanceTimersByTimeAsync(151);
            expect(loader).toHaveBeenCalledTimes(2);
            resource.cancel();
            await vi.runAllTimersAsync();
            await pending;
            expect(loader).toHaveBeenCalledTimes(2);
            expect(resource.issue()).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });

    it('retains successful pages on error, retries the same cursor and refreshes', async () => {
        let failed = false;
        const data = TestBed.runInInjectionContext(() =>
            injectUiResource<string>({
                key: 'list',
                loader: async ({ cursor }) => {
                    if (cursor === null) return { items: ['first'], next: '' };
                    if (!failed) {
                        failed = true;
                        throw new Error('secret');
                    }
                    return { items: ['last'] };
                },
            }),
        );
        await data.search('');
        await data.more();
        expect(data.status()).toBe('error');
        expect(data.items()).toEqual(['first']);
        expect(data.issue()?.message).not.toContain('secret');
        await data.retry();
        expect(data.items()).toEqual(['first', 'last']);
        expect(data.issue()).toBeNull();
        const refresh = data.refresh();
        expect(data.status()).toBe('refreshing');
        expect(data.items()).toHaveLength(2);
        await refresh;
        expect(data.items()).toEqual(['first']);
    });

    it('updates an existing field error when the visible form language changes', () => {
        const locale = signal({ locale: 'en' });
        TestBed.configureTestingModule({ providers: [provideUiLocale(locale)] });
        const feedback = TestBed.runInInjectionContext(() => injectUiErrors());
        feedback.report(new Error('body'), 'field', 'name');
        expect(feedback.fields()['name']).toBe('Check this value.');
        locale.set({ locale: 'ru' });
        expect(feedback.fields()['name']).toBe('Проверьте значение.');
    });

    it('retries only an active failed read when the connection returns', async () => {
        const loader = vi
            .fn()
            .mockRejectedValueOnce(new Error('network'))
            .mockResolvedValue({ items: ['restored'] });
        const source = TestBed.runInInjectionContext(() =>
            injectUiResource({ key: 'venues', loader, reconnect: true }),
        );
        TestBed.tick();
        await source.search('');
        expect(source.status()).toBe('error');
        window.dispatchEvent(new Event('online'));
        await vi.waitFor(() => expect(source.items()).toEqual(['restored']));
        source.cancel();
        window.dispatchEvent(new Event('online'));
        expect(loader).toHaveBeenCalledTimes(2);
    });

    it('ignores reconnect events for a failed query from the previous account', async () => {
        const scope = signal('first');
        const loader = vi.fn(async () => {
            throw new Error('offline');
        });
        const source = TestBed.runInInjectionContext(() =>
            injectUiResource({ key: 'private', loader, scope, reconnect: true }),
        );
        TestBed.tick();
        await source.search('private');
        scope.set('second');
        window.dispatchEvent(new Event('online'));
        expect(loader).toHaveBeenCalledOnce();
        expect(source.status()).toBe('cancelled');
        TestBed.tick();
        await source.retry();
        expect(loader).toHaveBeenCalledOnce();
    });

    it('routes each failure once and keeps server details out of the view', () => {
        const notify = vi.fn();
        TestBed.configureTestingModule({ providers: [provideUiErrors({ notify })] });
        const feedback = TestBed.runInInjectionContext(() => injectUiErrors());
        const error = new Error('private');
        feedback.report(error, 'notification');
        feedback.report(error, 'notification');
        expect(notify).toHaveBeenCalledOnce();
        expect(JSON.stringify(notify.mock.calls)).not.toContain('private');
        feedback.report(error, 'field', 'team.title');
        expect(feedback.fields()['team.title']).toBeTruthy();
        expect(feedback.issue()).toBeNull();
        feedback.clear();
        expect(feedback.fields()).toEqual({});
        feedback.report(new DOMException('canceled', 'AbortError'), 'list');
        expect(feedback.issue()).toBeNull();
    });
});

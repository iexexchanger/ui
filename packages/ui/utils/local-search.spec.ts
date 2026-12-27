import { describe, expect, it, vi } from 'vitest';
import { createUiSearchSession, searchLocalRows } from './local-search';

/**
 * Records the posted rows and dispatches worker events on demand. Tests therefore control
 * cancellation and late delivery independently of operating system scheduling.
 */
class SearchWorker extends EventTarget {
    readonly postMessage = vi.fn();
    readonly terminate = vi.fn();
}

describe('Optional local search', () => {
    it('preserves original indices and normalizes equivalent Unicode on the main thread', async () => {
        const createWorker = vi.fn(() => new SearchWorker());
        const rows = ['Éclair', 'tea', 'E\u0301clair'];
        expect(await searchLocalRows(rows, '  é ', { createWorker })).toEqual([0, 2]);
        expect(await searchLocalRows(rows, '', { createWorker, workerThreshold: 4 })).toEqual([
            0, 1, 2,
        ]);
        expect(createWorker).not.toHaveBeenCalled();
    });

    it('rejects missing labels even when a blank query would otherwise return every index', async () => {
        const rows = new Array<string>(2);
        rows[1] = 'Record';
        await expect(searchLocalRows(rows, '  ')).rejects.toThrow(TypeError);
    });

    it('terminates a worker on cancellation, ignores late results and honors abort before work', async () => {
        const worker = new SearchWorker();
        const createWorker = vi.fn(() => worker);
        const controller = new AbortController();
        const options = { createWorker, workerThreshold: 1, signal: controller.signal };
        const result = searchLocalRows(['record'], 'record', options);
        controller.abort();
        worker.dispatchEvent(new MessageEvent('message', { data: [0] }));
        await expect(result).rejects.toMatchObject({ name: 'AbortError' });
        await expect(searchLocalRows(['record'], '', options)).rejects.toMatchObject({
            name: 'AbortError',
        });
        expect(createWorker).toHaveBeenCalledOnce();
        expect(worker.terminate).toHaveBeenCalledOnce();
    });

    it('checks positions before resolving and cleans up after worker errors', async () => {
        for (const message of [[1], [1, 1], [2], [-1], [1, 0], new Array<number>(1), null]) {
            const worker = new SearchWorker();
            const result = searchLocalRows(['tea', 'ice'], 'ice', {
                workerThreshold: 2,
                createWorker: () => worker,
            });
            worker.dispatchEvent(new MessageEvent('message', { data: message }));
            if (message?.length === 1 && message[0] === 1) {
                expect(await result).toEqual([1]);
            } else {
                await expect(result).rejects.toThrow(/invalid/i);
            }
            expect(worker.terminate).toHaveBeenCalledOnce();
        }
    });

    it.each(['error', 'messageerror'])('releases the worker on %s', async (type) => {
        const worker = new SearchWorker();
        const result = searchLocalRows(['text'], '', {
            workerThreshold: 1,
            createWorker: () => worker,
        });
        worker.dispatchEvent(new Event(type));
        await expect(result).rejects.toThrow(/failed|invalid/i);
        expect(worker.terminate).toHaveBeenCalledOnce();
    });

    it('rejects an invalid threshold even when the current list is small', async () => {
        await expect(
            searchLocalRows([], '', {
                workerThreshold: 1.5,
                createWorker: () => new SearchWorker(),
            }),
        ).rejects.toThrow(RangeError);
    });

    it('releases a worker even if the initial structured clone fails', async () => {
        const worker = new SearchWorker();
        worker.postMessage.mockImplementation(() => {
            throw new Error('Transfer failed.');
        });
        const result = searchLocalRows(['text'], '', {
            workerThreshold: 1,
            createWorker: () => worker,
        });
        await expect(result).rejects.toThrow('Transfer failed.');
        expect(worker.terminate).toHaveBeenCalledOnce();
    });
});

describe('Indexed search sessions', () => {
    it('releases a scheduled batch when new input invalidates a long scan', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const session = createUiSearchSession(Array<string>(100_000).fill('tea'));
        try {
            const pending = session.search('tea');
            await Promise.resolve();
            expect(vi.getTimerCount()).toBe(1);
            session.cancel();
            expect(vi.getTimerCount()).toBe(0);
            await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
            session.update(99_999, 'coffee');
            const next = session.search('coffee');
            await vi.runAllTimersAsync();
            expect(await next).toEqual([99_999]);
        } finally {
            session.dispose();
            vi.useRealTimers();
        }
    });

    it('leaves in-flight work alone for equivalent Unicode edits in both strategies', async () => {
        const worker = new SearchWorker();
        const options = { workerThreshold: 1, createWorker: () => worker };
        for (const policy of [{}, options]) {
            const session = createUiSearchSession(['Éclair'], policy);
            const result = session.search('É');
            session.update(0, 'E\u0301CLAIR');
            worker.dispatchEvent(new MessageEvent('message', { data: { id: 1, positions: [0] } }));
            expect(await result).toEqual([0]);
            session.dispose();
        }
        expect(worker.postMessage).toHaveBeenCalledTimes(2);
    });

    it('never transfers the snapshot when a worker factory aborts its own request', async () => {
        const worker = new SearchWorker();
        const controller = new AbortController();
        const session = createUiSearchSession(['tea'], {
            workerThreshold: 1,
            createWorker: () => {
                controller.abort('closed');
                return worker;
            },
        });
        await expect(session.search('tea', controller.signal)).rejects.toBe('closed');
        expect(worker.terminate).toHaveBeenCalledOnce();
        expect(worker.postMessage).not.toHaveBeenCalled();
        session.dispose();
    });

    it('owns a snapshot, narrows normalized results and invalidates them on an edit', async () => {
        const rows = ['Éclair', 'coffee', 'E\u0301clair', 'École'];
        const session = createUiSearchSession(rows);
        rows[0] = 'edited outside';
        expect(await session.search(' Éc ')).toEqual([0, 2, 3]);
        const first = await session.search('Écl');
        expect(first).toEqual([0, 2]);
        expect(Object.isFrozen(first)).toBe(true);
        expect(await session.search('E\u0301cl')).toBe(first);
        session.update(1, 'Éclair');
        expect(await session.search('écla')).toEqual([0, 1, 2]);
        expect(await session.search('é')).toEqual([0, 1, 2, 3]);
        session.update(2, '');
        expect(await session.search('é')).toEqual([0, 1, 3]);
        expect(await session.search(' ')).toEqual([0, 1, 2, 3]);
        session.dispose();
    });

    it('cancels superseded local work and rejects edits that would break row identities', async () => {
        expect(() => createUiSearchSession(new Array<string>(2))).toThrow(TypeError);
        const session = createUiSearchSession(['tea']);
        const pending = session.search('t');
        const next = session.search('tea');
        expect(() => session.update(1, 'ice')).toThrow(RangeError);
        expect(() => session.update(0.5, '')).toThrow(RangeError);
        await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
        expect(await next).toEqual([0]);
        const edited = session.search('ice');
        session.update(0, 'ice');
        await expect(edited).rejects.toMatchObject({ name: 'AbortError' });
        const closed = session.search('ice');
        session.dispose();
        await expect(closed).rejects.toMatchObject({ name: 'AbortError' });
        await expect(session.search('ice')).rejects.toThrow(/disposed/i);
        expect(() => session.update(0, 'tea')).toThrow(/disposed/i);
    });

    it('chooses the first sustained win on both timings and respects explicit thresholds', () => {
        const fast = { size: 1, localMs: 2, workerMs: 1.5, workerMainMs: 0.5 };
        const slow = { ...fast, size: 2, workerMs: 2 };
        const measurements = [fast, slow, { ...fast, size: 3 }, { ...fast, size: 4 }];
        const createWorker = vi.fn(() => new SearchWorker());
        const options = { createWorker, measurements };
        expect(
            createUiSearchSession(['a', 'b'], { createWorker, measurements: [fast, slow] })
                .strategy,
        ).toBe('local');
        expect(
            createUiSearchSession(['a'], {
                createWorker,
                measurements: [{ ...fast, workerMainMs: 2 }],
            }).strategy,
        ).toBe('local');
        expect(() => createUiSearchSession([], { measurements: [slow, fast] })).toThrow(RangeError);
        expect(() =>
            createUiSearchSession([], { measurements: [{ ...fast, workerMs: NaN }] }),
        ).toThrow(RangeError);
        expect(() => createUiSearchSession([], { workerThreshold: 0 })).toThrow(RangeError);
        expect(createUiSearchSession(['a', 'b'], options).strategy).toBe('local');
        expect(createUiSearchSession(['a', 'b', 'c'], options).strategy).toBe('worker');
        expect(createUiSearchSession(['a'], { ...options, workerThreshold: 1 }).strategy).toBe(
            'worker',
        );
        expect(createUiSearchSession(['a'], { createWorker }).strategy).toBe('local');
        expect(createUiSearchSession(['a', 'b', 'c'], { measurements }).strategy).toBe('local');
        expect(createWorker).not.toHaveBeenCalled();
    });

    it('reuses validated worker results for equivalent queries until a label changes', async () => {
        const worker = new SearchWorker();
        const session = createUiSearchSession(['Tea', 'Ice'], {
            workerThreshold: 1,
            createWorker: () => worker,
        });
        const pending = session.search('tea');
        worker.dispatchEvent(new MessageEvent('message', { data: { id: 1, positions: [0] } }));
        const first = await pending;
        expect(Object.isFrozen(first)).toBe(true);
        const cached = session.search(' ＴＥＡ ');
        expect(worker.postMessage).toHaveBeenCalledTimes(2);
        expect(await cached).toBe(first);
        const cancelled = session.search('tea');
        session.cancel();
        await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
        expect(worker.postMessage).toHaveBeenCalledTimes(2);
        session.update(1, 'Tea');
        const fresh = session.search('tea');
        expect(worker.postMessage).toHaveBeenLastCalledWith({
            type: 'search',
            id: 4,
            query: 'tea',
        });
        worker.dispatchEvent(new MessageEvent('message', { data: { id: 4, positions: [0, 1] } }));
        expect(await fresh).toEqual([0, 1]);
        session.dispose();
    });

    it('sends the snapshot once, patches individual rows and ignores stale responses', async () => {
        const worker = new SearchWorker();
        const createWorker = vi.fn(() => worker);
        const session = createUiSearchSession(['tea', 'ice'], { workerThreshold: 1, createWorker });
        const pending = session.search('t');
        const next = session.search('te');
        await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
        worker.dispatchEvent(new MessageEvent('message', { data: { id: 1, positions: [] } }));
        worker.dispatchEvent(new MessageEvent('message', { data: { id: 2, positions: [0] } }));
        expect(await next).toEqual([0]);
        expect(worker.postMessage.mock.calls).toEqual([
            [{ type: 'init', rows: ['tea', 'ice'] }],
            [{ type: 'search', id: 1, query: 't' }],
            [{ type: 'cancel', id: 1 }],
            [{ type: 'search', id: 2, query: 'te' }],
        ]);
        const edited = session.search('tea');
        session.update(1, 'tea');
        await expect(edited).rejects.toMatchObject({ name: 'AbortError' });
        expect(worker.postMessage).toHaveBeenLastCalledWith({
            type: 'update',
            index: 1,
            label: 'tea',
        });
        const refreshed = session.search('tea');
        session.update(1, 'tea');
        worker.dispatchEvent(new MessageEvent('message', { data: { id: 4, positions: [0, 1] } }));
        expect(await refreshed).toEqual([0, 1]);
        expect(createWorker).toHaveBeenCalledOnce();
        expect(worker.terminate).not.toHaveBeenCalled();
        session.dispose();
        session.dispose();
        expect(worker.terminate).toHaveBeenCalledOnce();
    });

    it('propagates abort reasons and releases a busy worker on disposal', async () => {
        const worker = new SearchWorker();
        const session = createUiSearchSession(['tea'], {
            workerThreshold: 1,
            createWorker: () => worker,
        });
        const controller = new AbortController();
        const result = session.search('t', controller.signal);
        controller.abort('hidden');
        await expect(result).rejects.toBe('hidden');
        await expect(session.search('early', controller.signal)).rejects.toBe('hidden');
        const cancelled = session.search('te');
        session.cancel();
        await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
        const pending = session.search('tea');
        session.dispose();
        await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
        worker.dispatchEvent(new Event('error'));
        expect(worker.terminate).toHaveBeenCalledOnce();
    });

    it.each(['error', 'messageerror', 'invalid', 'clone'])(
        'recovers after %s with the latest snapshot',
        async (failure) => {
            const worker = new SearchWorker();
            const replacement = new SearchWorker();
            const createWorker = vi.fn(() => replacement).mockReturnValueOnce(worker);
            const session = createUiSearchSession(['tea'], { workerThreshold: 1, createWorker });
            session.update(0, 'ice');
            if (failure === 'clone') {
                worker.postMessage.mockImplementation(() => {
                    throw new Error('Clone failed.');
                });
            }
            const result = session.search('ice');
            if (failure === 'invalid') {
                worker.dispatchEvent(
                    new MessageEvent('message', { data: { id: 1, positions: [1] } }),
                );
            } else if (failure !== 'clone') {
                worker.dispatchEvent(new Event(failure));
            }
            await expect(result).rejects.toThrow(/failed|invalid/i);
            expect(worker.terminate).toHaveBeenCalledOnce();
            const retry = session.search('ice');
            expect(replacement.postMessage).toHaveBeenCalledWith({ type: 'init', rows: ['ice'] });
            worker.dispatchEvent(new Event('error'));
            replacement.dispatchEvent(
                new MessageEvent('message', { data: { id: 2, positions: [0] } }),
            );
            expect(await retry).toEqual([0]);
            session.dispose();
            expect(replacement.terminate).toHaveBeenCalledOnce();
        },
    );
});

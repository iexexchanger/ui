import { describe, expect, it, vi } from 'vitest';
import { searchLocalRows } from './local-search';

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

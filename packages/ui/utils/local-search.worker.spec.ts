import { expect, it, vi } from 'vitest';
import { createUiSearchSession } from './local-search';

/**
 * Connect both installed entry points through isolated message targets. Cloning each message
 * keeps a host-side edit from accidentally updating the worker's snapshot by reference.
 */
it('keeps the worker protocol in sync with the session across edits and cancellation', async () => {
    const channel = new EventTarget();
    const worker = Object.assign(new EventTarget(), {
        postMessage: vi.fn((message: unknown): void => {
            channel.dispatchEvent(new MessageEvent('message', { data: structuredClone(message) }));
        }),
        terminate: vi.fn(),
    });
    const respond = vi.fn((message: unknown): void => {
        worker.dispatchEvent(new MessageEvent('message', { data: structuredClone(message) }));
    });
    vi.stubGlobal('addEventListener', channel.addEventListener.bind(channel));
    vi.stubGlobal('postMessage', respond);
    const session = createUiSearchSession(['Éclair', 'Tea', 'École'], {
        createWorker: () => worker,
        workerThreshold: 1,
    });
    try {
        await import('./local-search.worker');
        expect(await session.search(' e\u0301c ')).toEqual([0, 2]);
        const pending = session.search('écl');
        session.update(1, 'Éclair');
        await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
        expect(await session.search('écla')).toEqual([0, 1]);
        expect(await session.search('')).toEqual([0, 1, 2]);
        expect(respond).toHaveBeenCalledTimes(3);
    } finally {
        session.dispose();
        vi.unstubAllGlobals();
    }
    expect(worker.terminate).toHaveBeenCalledOnce();
});

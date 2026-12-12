import type { Type } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { PREVIEW_LOADERS } from '@demo/previews/preview-loaders';
import {
    previewLoadingState,
    type PreviewLoaders,
    type PreviewLoadState,
} from '@demo/previews/preview-loading';

class FirstPreview {}
class SecondPreview {}

/** Control response order to reproduce a race between requests without timers. */
function pendingImport() {
    let resolve!: (component: Type<unknown>) => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<Type<unknown>>((success, failure) => {
        resolve = success;
        reject = failure;
    });
    return { promise, resolve, reject };
}

function observe(loaders: PreviewLoaders) {
    const names = new BehaviorSubject('first');
    const attempts = new BehaviorSubject(0);
    const states: PreviewLoadState[] = [];
    const subscription = previewLoadingState(names, attempts, loaders).subscribe((state) =>
        states.push(state),
    );
    return { names, attempts, states, subscription };
}

describe('Lazy component previews', () => {
    it.each(Object.keys(PREVIEW_LOADERS))('resolves a runnable component for %s', async (name) => {
        const load = PREVIEW_LOADERS[name];
        expect(load).toBeDefined();
        const component = await load!();
        const expectedName = name
            .split('-')
            .map((part) => part[0]!.toUpperCase() + part.slice(1))
            .join('');
        expect(component.name).toBe(`${expectedName}PreviewComponent`);
        expect(Reflect.get(component, 'ɵcmp')).toBeDefined();
    });

    it('calls only the loader for the selected family', async () => {
        const first = vi.fn().mockResolvedValue(FirstPreview);
        const second = vi.fn().mockResolvedValue(SecondPreview);
        const result = observe({ first, second });
        await Promise.resolve();
        expect(first).toHaveBeenCalledTimes(1);
        expect(second).not.toHaveBeenCalled();
        expect(result.states.at(-1)).toEqual({ status: 'ready', component: FirstPreview });
        result.subscription.unsubscribe();
    });

    it('ignores a late import for the previous preview', async () => {
        const first = pendingImport();
        const second = pendingImport();
        const result = observe({ first: () => first.promise, second: () => second.promise });
        result.names.next('second');
        second.resolve(SecondPreview);
        await Promise.resolve();
        first.resolve(FirstPreview);
        await Promise.resolve();
        expect(result.states.filter((state) => state.status === 'ready')).toEqual([
            { status: 'ready', component: SecondPreview },
        ]);
        result.subscription.unsubscribe();
    });

    it('offers a retry after a loading error and starts a fresh import', async () => {
        const first = pendingImport();
        const load = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValueOnce(FirstPreview);
        const result = observe({ first: load });
        first.reject(new Error('Chunk unavailable'));
        await Promise.resolve();
        expect(result.states.at(-1)).toEqual({ status: 'error', component: null });
        result.attempts.next(1);
        expect(result.states.at(-1)).toEqual({ status: 'loading', component: null });
        await Promise.resolve();
        expect(load).toHaveBeenCalledTimes(2);
        expect(result.states.at(-1)).toEqual({ status: 'ready', component: FirstPreview });
        result.subscription.unsubscribe();
    });

    it('handles synchronous exceptions and unknown names without accessing prototype keys', () => {
        const result = observe({
            first: () => {
                throw new Error('Invalid import');
            },
        });
        expect(result.states.at(-1)).toEqual({ status: 'error', component: null });
        result.names.next('constructor');
        expect(result.states.at(-1)).toEqual({ status: 'idle', component: null });
        result.subscription.unsubscribe();
    });

    it('discards responses after the subscriber is destroyed', async () => {
        const first = pendingImport();
        const result = observe({ first: () => first.promise });
        result.subscription.unsubscribe();
        first.resolve(FirstPreview);
        await Promise.resolve();
        expect(result.states).toEqual([{ status: 'loading', component: null }]);
    });
});

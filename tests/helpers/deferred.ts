/**
 * Release a pending operation explicitly without timers or newer Promise APIs.
 */
export function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
    let complete: ((value: T) => void) | undefined;
    const promise = new Promise<T>((resolve) => {
        complete = resolve;
    });
    return { promise, resolve: (value: T) => complete?.(value) };
}

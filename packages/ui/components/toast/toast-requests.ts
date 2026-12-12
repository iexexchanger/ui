import type {
    UiToastId,
    UiToastPromiseMessages,
    UiToastPromiseRenderer,
    UiToastUpdate,
} from './toast.types';

/**
 * Deferred formatting for a single outcome. Both title and description callbacks can dismiss a
 * toast, so verify ownership before each step.
 */
interface ToastCompletion {
    readonly type: 'success' | 'error';
    readonly title: () => string | null;
    readonly description: () => string | null;
    readonly duration: () => number;
}

/**
 * Formats an asynchronous result with the caller's template. An omitted description explicitly
 * clears the loading text.
 */
function renderMessage<T>(
    renderer: UiToastPromiseRenderer<T> | null | undefined,
    value: T,
): string | null {
    return typeof renderer === 'function' ? renderer(value) : (renderer ?? null);
}

/**
 * Associates asynchronous operations with the current toasts in one service. Stopping observation
 * leaves the external operation and its result unchanged. Reusing an ID prevents the old request
 * from updating the card or running remaining formatters.
 */
export class ToastRequests {
    private readonly active = new Map<UiToastId, symbol>();

    /**
     * Connects completion handlers to queue operations without retaining entries.
     * @param update Publishes successfully formatted content.
     * @param dismiss Removes the card if a caller-supplied formatter throws.
     */
    constructor(
        private readonly update: (id: UiToastId, patch: UiToastUpdate) => void,
        private readonly dismiss: (id: UiToastId) => void,
    ) {}

    /**
     * Stops updates when a card closes or is replaced.
     */
    detach(id: UiToastId): void {
        this.active.delete(id);
    }

    /**
     * Revokes all associations when the queue is cleared or the application is destroyed.
     */
    clear(): void {
        this.active.clear();
    }

    /**
     * Starts the factory in a microtask so a synchronous throw becomes a rejection. Separate
     * `then` handlers prevent a second formatting attempt if the success handler throws. Stale
     * requests skip formatting entirely.
     *
     * @param id ID of the toast already displaying the loading state.
     * @param operation External task or factory that starts it.
     * @param messages Text and caller-supplied formatters.
     * @param duration Reads the current channel's duration on completion.
     * @returns A promise preserving the external operation's result or rejection reason.
     */
    track<T>(
        id: UiToastId,
        operation: Promise<T> | (() => Promise<T>),
        messages: UiToastPromiseMessages<T>,
        duration: () => number,
    ): Promise<T> {
        const request = Symbol();
        this.active.set(id, request);
        const promise = typeof operation === 'function' ? Promise.resolve().then(operation) : operation;
        return promise.then(
            (value) => {
                this.finish(id, request, {
                    type: 'success',
                    title: () => renderMessage(messages.success, value),
                    description: () => renderMessage(messages.successDescription, value),
                    duration,
                });
                return value;
            },
            (error: unknown) => {
                this.finish(id, request, {
                    type: 'error',
                    title: () => renderMessage(messages.error, error),
                    description: () => renderMessage(messages.errorDescription, error),
                    duration,
                });
                throw error;
            },
        );
    }

    /**
     * Rechecks ownership after each caller-supplied function. Replacing the card in the title
     * callback also skips the description callback. A formatting error propagates to the caller
     * after the loading state is cleared.
     *
     * @param id Reusable toast ID.
     * @param request Unique key of the completing operation.
     * @param completion Deferred work valid only while this request owns the card.
     */
    private finish(id: UiToastId, request: symbol, completion: ToastCompletion): void {
        if (this.active.get(id) !== request) return;
        try {
            const title = completion.title();
            if (this.active.get(id) !== request) return;
            const description = completion.description();
            if (this.active.get(id) !== request) return;
            const duration = completion.duration();
            if (this.active.get(id) === request) {
                this.update(id, { type: completion.type, title, description, duration });
            }
        } catch (error: unknown) {
            if (this.active.get(id) === request) this.dismiss(id);
            throw error;
        } finally {
            if (this.active.get(id) === request) this.detach(id);
        }
    }
}

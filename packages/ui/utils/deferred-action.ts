import { isPlatformBrowser } from '@angular/common';
import {
    DestroyRef,
    Injector,
    PLATFORM_ID,
    PendingTasks,
    afterNextRender,
    inject,
} from '@angular/core';
import type { AfterRenderRef } from '@angular/core';

/**
 * Tracks a pending action and the resources to release when it completes or is canceled.
 */
interface PendingDeferredAction {
    timer: ReturnType<typeof setTimeout> | null;
    render: AfterRenderRef | null;
    readonly complete: () => void;
}

/**
 * Defers a UI action until click dispatch and bound input updates finish. Construct this in a
 * component or directive injection context. A microtask can run between browser listeners, before
 * an ancestor calls preventDefault, so wait for the next task. Angular tracks the wait through
 * PendingTasks. One destroy callback clears the queue. Server rendering schedules no timers.
 */
export class UiDeferredActionScheduler {
    private readonly destroyRef = inject(DestroyRef);
    private readonly injector = inject(Injector);
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly pendingTasks = inject(PendingTasks);
    private readonly actions = new Set<PendingDeferredAction>();

    /**
     * Register one cleanup callback for the entire queue instead of one per click.
     */
    constructor() {
        this.destroyRef.onDestroy(() => this.cancelPending());
    }

    /**
     * Schedules an action and rechecks cancellation after dispatch and rendering. Read the latest
     * disabled state and other inputs inside the callback.
     * @param event Native event whose cancellation vetoes the action.
     * @param action Model update. Release the pending task even if the update throws.
     */
    schedule(event: Event, action: () => void): void {
        if (!this.browser || event.defaultPrevented || this.destroyRef.destroyed) {
            return;
        }
        const pending: PendingDeferredAction = {
            timer: null,
            render: null,
            complete: this.pendingTasks.add(),
        };
        this.actions.add(pending);
        /**
         * Reads the latest inputs after Angular renders and releases the task.
         */
        const activate = (): void => {
            pending.render = null;
            try {
                if (!event.defaultPrevented && !this.destroyRef.destroyed) {
                    action();
                }
            } finally {
                this.complete(pending);
            }
        };
        pending.timer = setTimeout((): void => {
            pending.timer = null;
            if (event.defaultPrevented || this.destroyRef.destroyed) {
                this.complete(pending);
                return;
            }
            try {
                pending.render = afterNextRender(activate, {
                    injector: this.injector,
                    manualCleanup: true,
                });
            } catch (error: unknown) {
                this.complete(pending);
                throw error;
            }
        }, 0);
    }

    /**
     * Cancels queued actions without changing the application model.
     */
    cancelPending(): void {
        for (const pending of this.actions) {
            this.complete(pending);
        }
    }

    /**
     * Releases the timer, render hook, and pending task. Repeated calls are safe.
     * @param pending Task owned by this instance, possibly already canceled.
     */
    private complete(pending: PendingDeferredAction): void {
        if (!this.actions.delete(pending)) {
            return;
        }
        if (pending.timer !== null) {
            clearTimeout(pending.timer);
            pending.timer = null;
        }
        pending.render?.destroy();
        pending.render = null;
        pending.complete();
    }
}

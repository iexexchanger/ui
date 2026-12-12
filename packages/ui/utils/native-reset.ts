import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
    DestroyRef,
    Injector,
    PLATFORM_ID,
    PendingTasks,
    afterNextRender,
    afterRenderEffect,
    inject,
} from '@angular/core';
import type { AfterRenderRef, ElementRef, Signal, WritableSignal } from '@angular/core';

/**
 * Boolean control that owns a native input and restores its interaction state. Checkbox also
 * restores indeterminate.
 */
interface NativeCheckedControl {
    readonly checked: WritableSignal<boolean>;
    readonly defaultChecked: Signal<boolean>;
    readonly form: Signal<string | null>;
    /**
     * Clear touched state and update the DOM to reflect the final model value.
     */
    reset(): void;
}

/**
 * Captures the initial check before the first render, once input bindings and the value accessor
 * are available.
 * @param control Control that supplies the native defaultChecked value.
 * @param controlled Whether checked was supplied, even as false, or a form controls the model.
 * @returns Initial value for a standalone native reset.
 */
export function initializeNativeChecked(
    control: NativeCheckedControl,
    controlled: boolean,
): boolean {
    if (!controlled && control.defaultChecked()) {
        control.checked.set(true);
    }
    return control.checked();
}

/**
 * Binds the control to its actual form after rendering. Rebind when the form attribute changes.
 * Read the current value accessor mode after the browser and parent form finish resetting.
 * @param control Model and control-specific state.
 * @param inputRef Native input query used to identify the form owner.
 * @param standaloneDefault Initial checked state for a standalone control, or undefined when bound
 *   to a form.
 */
export function bindNativeCheckedReset(
    control: NativeCheckedControl,
    inputRef: Signal<ElementRef<HTMLInputElement> | undefined>,
    standaloneDefault: () => boolean | undefined,
): void {
    const scheduler = new UiNativeResetScheduler();
    afterRenderEffect((cleanup) => {
        control.form();
        cleanup(
            scheduler.bind(
                () => inputRef()?.nativeElement.form,
                () => {
                    const initial = standaloneDefault();
                    if (initial !== undefined) {
                        control.checked.set(initial);
                    }
                    control.reset();
                },
            ),
        );
    });
}

/**
 * A reset task owns the timer first and then the browser render hook. One Angular pending task
 * covers both stages.
 */
interface PendingNativeReset {
    readonly binding: symbol | null;
    timer: ReturnType<typeof setTimeout> | null;
    render: AfterRenderRef | null;
    readonly complete: () => void;
}

/**
 * Restores a control after native form reset. Construct in the owner's injection context. Wait
 * until the next task so every listener can cancel the reset before the browser acts. A trusted
 * click can run microtasks between listeners. Then wait for Angular to render any bindings changed
 * in that turn. Canceling or destroying the owner releases the timer, render hook, and pending
 * task together.
 */
export class UiNativeResetScheduler {
    private readonly destroyRef = inject(DestroyRef);
    private readonly injector = inject(Injector);
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly pendingTasks = inject(PendingTasks);
    private readonly documentRef = inject(DOCUMENT);
    private readonly pendingResets = new Set<PendingNativeReset>();
    private readonly bindings = new Set<() => void>();

    /**
     * Cancel outstanding restores when Angular destroys the owner.
     */
    constructor() {
        this.destroyRef.onDestroy(() => {
            for (const release of this.bindings) {
                release();
            }
            this.cancelPending();
        });
    }

    /**
     * Tracks the current form without watching DOM moves. Capture on the document and local tree
     * handles changes of form owner. A local listener covers the original detached form. Rebind
     * after moving to a different document or shadow root.
     * @param resolveForm Finds the control's current form.
     * @param restore Reconciles model and DOM after the browser's default action.
     * @param eventRoot Control root when the form is initially missing. Defaults to the original
     *   form's tree.
     * @returns Idempotent cleanup for listeners and queued restores.
     */
    bind(
        resolveForm: () => HTMLFormElement | null | undefined,
        restore: () => void,
        eventRoot?: Node,
    ): () => void {
        if (this.destroyRef.destroyed) {
            return (): void => {};
        }
        const binding = Symbol();
        const initialForm = resolveForm();
        const documentRef = initialForm?.ownerDocument ?? this.documentRef;
        const treeRoot = eventRoot ?? initialForm?.getRootNode();
        const captureRoot =
            treeRoot && treeRoot !== documentRef && treeRoot !== initialForm ? treeRoot : null;
        const capturedEvents = new WeakSet<Event>();
        /**
         * Check form ownership at dispatch and again before restoring. Moving a control in between
         * must never reset its new form.
         */
        const handleReset = (event: Event): void => {
            const form = resolveForm();
            if (!form || event.target !== form) {
                return;
            }
            this.scheduleReset(event, (): void => {
                // A user handler may have blocked the local listener. Clear the marker before a
                // later dispatch reuses the same event object.
                capturedEvents.delete(event);
                if (resolveForm() === form) {
                    restore();
                }
            }, binding);
        };
        /**
         * Mark the event before the local listener runs. A WeakSet survives a browser microtask
         * checkpoint between capture and the form handler.
         */
        const captureReset = (event: Event): void => {
            if (event.target === resolveForm() && !capturedEvents.has(event)) {
                capturedEvents.add(event);
                handleReset(event);
            }
        };
        /**
         * Handle detached forms and shadow roots. Skip events already handled during capture on
         * the document or tree root.
         */
        const localReset = (event: Event): void => {
            if (capturedEvents.delete(event)) {
                return;
            }
            handleReset(event);
        };
        documentRef.addEventListener('reset', captureReset, true);
        captureRoot?.addEventListener('reset', captureReset, true);
        initialForm?.addEventListener('reset', localReset);
        let released = false;
        /**
         * Remove every listener, including after a move, and cancel pending writes.
         */
        const release = (): void => {
            if (released) {
                return;
            }
            released = true;
            documentRef.removeEventListener('reset', captureReset, true);
            captureRoot?.removeEventListener('reset', captureReset, true);
            initialForm?.removeEventListener('reset', localReset);
            this.bindings.delete(release);
            for (const pending of this.pendingResets) {
                if (pending.binding === binding) this.completeReset(pending);
            }
        };
        this.bindings.add(release);
        return release;
    }

    /**
     * Runs after the browser's default action and Angular rendering. On the server, finish without
     * installing a browser render hook.
     * @param event Reset event with its final defaultPrevented state.
     * @param restore Reconciles model and DOM after checking the current form owner.
     */
    schedule(event: Event, restore: () => void): void {
        this.scheduleReset(event, restore, null);
    }

    /**
     * Tracks ownership through both the timer and render hook so disposing a binding cancels only
     * its own tasks.
     * @param event Reset event that a later listener may still cancel.
     * @param restore Reconciles the control with the completed native reset.
     * @param binding Binding identifier, or null for a direct schedule call.
     */
    private scheduleReset(event: Event, restore: () => void, binding: symbol | null): void {
        if (event.defaultPrevented || this.destroyRef.destroyed) {
            return;
        }
        const pending: PendingNativeReset = {
            binding,
            timer: null,
            render: null,
            complete: this.pendingTasks.add(),
        };
        this.pendingResets.add(pending);
        /**
         * Check for late cancellation after Angular updates bound inputs. Always release the task,
         * even if restoration throws.
         */
        const restoreAfterRender = (): void => {
            pending.render = null;
            try {
                if (!event.defaultPrevented && !this.destroyRef.destroyed) {
                    restore();
                }
            } finally {
                this.completeReset(pending);
            }
        };
        pending.timer = setTimeout((): void => {
            pending.timer = null;
            if (event.defaultPrevented || this.destroyRef.destroyed) {
                this.completeReset(pending);
                return;
            }
            if (!this.browser) {
                restoreAfterRender();
                return;
            }
            try {
                // Registering the hook wakes the Angular scheduler even with no other dirty
                // signals. No manual tick is needed.
                pending.render = afterNextRender(restoreAfterRender, {
                    injector: this.injector,
                    manualCleanup: true,
                });
            } catch (error: unknown) {
                this.completeReset(pending);
                throw error;
            }
        }, 0);
    }

    /**
     * Cancels pending resets when the form changes or the listener is removed. Repeated cleanup
     * cannot complete an Angular task twice.
     */
    cancelPending(): void {
        for (const pending of this.pendingResets) {
            this.completeReset(pending);
        }
    }

    /**
     * Releases the active restore stage. A finally block after synchronous destruction can safely
     * call this again.
     * @param pending Reset task created by this scheduler.
     */
    private completeReset(pending: PendingNativeReset): void {
        if (!this.pendingResets.delete(pending)) {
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

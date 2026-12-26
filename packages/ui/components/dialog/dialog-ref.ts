import type {OverlayRef} from '@angular/cdk/overlay';
import {ReplaySubject, Subject, type Observable, type Subscription} from 'rxjs';

/**
 * Common interface for dialogs with different result types. Bulk dismissal accepts no result
 * because only the caller holding the `UiDialogRef` returned by `open()` knows its type.
 */
export interface UiDialogHandle {
    readonly id: string;
    readonly data: unknown;
    readonly closeRequested$: Observable<unknown>;
    close(): void;
    dispose(): void;
    isClosed(): boolean;
    afterClosed(): Observable<unknown>;
}

/**
 * Handle to a dialog opened by `UiDialogService`. Lets content request dismissal, read the result,
 * and check whether closing has finished. Input data and results have independent types.
 */
export class UiDialogRef<TResult = unknown, TData = unknown> implements UiDialogHandle {
    /**
     * Internal stream of close requests. The container starts its exit animation and waits for it
     * to finish before calling `finishClose()`.
     */
    private readonly closeRequestedSubject = new Subject<TResult | undefined>();

    /**
     * The final result remains available after the stream completes.
     */
    private readonly closedSubject = new ReplaySubject<TResult | undefined>(1);

    /**
     * Whether the dialog has finished closing.
     */
    private closed = false;
    private closing = false;
    private requestedResult: TResult | undefined;
    private previousFocus: Element | null;
    /**
     * Capture the document before external CDK disposal. The `overlayElement` may already be gone
     * when `detachments` completes and finalizes this reference.
     */
    private readonly documentRef: Document;
    /**
     * Cleanup may still need to unsubscribe when an already closed overlay completes synchronously.
     */
    private detachSubscription: Subscription | null = null;

    /**
     * Captures focus and ties CDK disposal to the dialog lifecycle.
     *
     * @param overlayRef Handle to the new CDK overlay.
     * @param id Stable dialog ID.
     * @param data Caller-supplied dialog data.
     * @param restoreFocus Whether to restore focus held by the dialog after closing.
     * @param releaseResources Releases the dialog's own dependency scope.
     * @param focusOwnership Checks the exact panel and its logical child portals.
     */
    public constructor(
        private readonly overlayRef: OverlayRef,
        public readonly id: string,

        /**
         * Caller-supplied data. The reference always has a `data` property whose value is
         * `undefined` when omitted. This keeps the contract compatible with
         * `exactOptionalPropertyTypes`.
         */
        public readonly data: TData | undefined,
        private readonly restoreFocus = true,
        // The injector creates this service. Release it on every close path, including external
        // disposal and CDK navigation.
        private readonly releaseResources?: () => void,
        private readonly focusOwnership?: (node: Node | null) => boolean,
        private readonly deferClose?: (close: () => void) => boolean,
    ) {
        this.documentRef = overlayRef.overlayElement.ownerDocument;
        this.previousFocus = this.documentRef.activeElement;
        this.detachSubscription = overlayRef.detachments().subscribe({
            next: () => this.finishClose(),
            complete: () => this.finishClose(),
        });
    }

    /**
     * Stream of close requests consumed by the container.
     */
    public get closeRequested$(): Observable<TResult | undefined> {
        return this.closeRequestedSubject.asObservable();
    }

    /**
     * Requests an animated close.
     *
     * @param result Value to emit through `afterClosed()`.
     */
    public close(result?: TResult): void {
        if (this.closed || this.closing) {
            return;
        }

        if (this.deferClose?.(() => this.commitClose(result))) return;
        this.commitClose(result);
    }

    /**
     * Ignore confirmation results after CDK disposal or another completed close.
     */
    private commitClose(result?: TResult): void {
        if (this.closed || this.closing) return;
        // Preserve the first close reason even if navigation or external disposal interrupts the
        // animation. Repeated clicks cannot change the result.
        this.closing = true;
        this.requestedResult = result;
        this.closeRequestedSubject.next(result);
    }

    /**
     * Emits the result after releasing the overlay and dialog dependencies.
     */
    public afterClosed(): Observable<TResult | undefined> {
        return this.closedSubject.asObservable();
    }

    /**
     * Whether the dialog has finished closing.
     */
    public isClosed(): boolean {
        return this.closed;
    }

    /**
     * Disposes of the overlay immediately, skipping exit animation on emergency dismissal or owner
     * teardown.
     *
     * @param result Value to return on close.
     */
    public dispose(result?: TResult): void {
        this.finishClose(result);
    }

    /**
     * Finalizes dismissal after the container's exit animation. Restore previous focus only if the
     * dialog held it or the browser returned it to the document. Closing a lower layer preserves
     * focus in another dialog or on an external element the user selected.
     *
     * @param result Final dialog result.
     */
    public finishClose(result: TResult | undefined = this.requestedResult): void {
        if (this.closed) {
            return;
        }

        // Set the flag first. CDK disposal completes `detachments`, and `afterClosed` subscribers
        // can call `close` or `dispose` again during finalization.
        this.closed = true;
        this.detachSubscription?.unsubscribe();
        this.detachSubscription = null;
        const target = this.previousFocus;
        this.previousFocus = null;
        this.requestedResult = undefined;
        // External CDK disposal clears the pane before `detachments` completes. A missing pane does
        // not imply ownership of external focus. The user may have focused an application button.
        // Restore only from a remaining panel or when focus fell back to the document.
        const pane: HTMLElement | null = this.overlayRef.overlayElement;
        const documentRef = this.documentRef;
        const active = documentRef.activeElement;
        const focusResetToDocument = active === documentRef.body || active === documentRef.documentElement;
        const ownedFocus =
            focusResetToDocument ||
            (this.focusOwnership?.(active) ?? (pane !== null && pane.contains(active)));

        try {
            this.overlayRef.dispose();
            if (this.restoreFocus && ownedFocus && target?.isConnected && !target.closest('[inert]')
                && 'focus' in target && typeof target.focus === 'function') {
                target.focus({ preventScroll: true });
            }
        } finally {
            try {
                this.releaseResources?.();
            } finally {
                // Even if a user `ngOnDestroy` throws, release subscriptions and remove the service
                // entry. Late subscribers still receive the same result.
                this.closeRequestedSubject.complete();
                this.closedSubject.next(result);
                this.closedSubject.complete();
            }
        }
    }
}

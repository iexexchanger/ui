export type UiCollapsibleChangeReason = 'trigger-press' | 'none';
export type UiCollapsibleTransitionStatus = 'starting' | 'ending' | 'idle';

/**
 * Describes a state change request and supports cancellation. Carries the original DOM event or
 * `null` for programmatic requests. The component retains no reference after the request.
 */
export class UiCollapsibleChangeEvent {
    private canceled = false;

    /**
     * Captures immutable request details. `trigger` identifies the initiating element only for user
     * activation.
     */
    constructor(
        readonly open: boolean,
        readonly reason: UiCollapsibleChangeReason,
        readonly event: Event | null,
        readonly trigger: HTMLElement | null,
    ) {}

    /**
     * Reports whether any caller canceled the request. Checked before updating state or emitting
     * `openChange`.
     */
    get isCanceled(): boolean {
        return this.canceled;
    }

    /**
     * Cancels the state change without stopping other DOM handlers. Repeated calls preserve the
     * first cancellation.
     */
    cancel(): void {
        this.canceled = true;
    }
}

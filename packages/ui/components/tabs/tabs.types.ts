/**
 * Tab keys preserve type and case. A `null` value means no selection. The number `1` and the
 * string `"1"` identify different tabs.
 */
export type UiTabsValue = string | number | null;
export type UiTabsOrientation = 'horizontal' | 'vertical';
export type UiTabsListVariant = 'default' | 'line';
export type UiTabsListJustify = 'start' | 'center' | 'end' | 'stretch';
export type UiTabsTriggerAlign = 'start' | 'center' | 'end';
export type UiTabsNavigation = 'prev' | 'next' | 'first' | 'last';
export type UiTabsActivationDirection = 'left' | 'right' | 'up' | 'down' | 'none';
export type UiTabsChangeReason = 'none' | 'initial' | 'disabled' | 'missing';

/**
 * Reports the reason for a selection before `valueChange` is emitted.
 *
 * User requests can be canceled. As in Base UI, automatic recovery after a tab is removed or
 * disabled always proceeds.
 */
export class UiTabsChangeEvent {
    private canceled = false;

    /**
     * Captures a single change without retaining the event in the component. For automatic or
     * programmatic selection, `event` is `null`.
     */
    constructor(
        readonly value: UiTabsValue,
        readonly reason: UiTabsChangeReason,
        readonly event: Event | null,
    ) {}

    /**
     * Reports whether the request was canceled. Automatic changes are always allowed.
     */
    get isCanceled(): boolean {
        return this.canceled;
    }

    /**
     * Rejects only user requests and leaves the original DOM event untouched.
     */
    cancel(): void {
        if (this.reason === 'none') {
            this.canceled = true;
        }
    }
}

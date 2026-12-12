/**
 * Switch sizes use a 32 px default track or a 24 px compact track. Height and thumb diameter scale
 * with width.
 */
export type UiSwitchSize = 'sm' | 'default';

/**
 * Standard ARIA error states for the focusable switch.
 */
export type UiSwitchAriaInvalid = boolean | 'true' | 'false' | 'grammar' | 'spelling';

/**
 * Cancelable toggle request issued before the model and form update. The component releases the
 * event after the synchronous handler returns.
 */
export class UiSwitchChangeEvent {
    private canceled = false;

    /**
     * Captures the requested state and original native event.
     */
    constructor(readonly checked: boolean, readonly event: Event) {}

    /**
     * Lets the switch check for rejection before committing a new value.
     */
    get isCanceled(): boolean {
        return this.canceled;
    }

    /**
     * Rejects the toggle. The switch restores the previous `checked` state in the DOM.
     */
    cancel(): void {
        this.canceled = true;
    }
}

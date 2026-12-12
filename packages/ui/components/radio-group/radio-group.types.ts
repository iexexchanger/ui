/**
 * Radio group layout orientation.
 */
export type UiRadioGroupOrientation = 'vertical' | 'horizontal';

/**
 * Standard ARIA error states shared by the group and its options.
 */
export type UiRadioGroupAriaInvalid = boolean | 'true' | 'false' | 'grammar' | 'spelling';

/**
 * Cancelable request issued before committing a user selection. The group releases the request
 * after handling the DOM event.
 */
export class UiRadioGroupChangeEvent {
    private canceled = false;

    /**
     * Captures the requested value and native event for the caller's handler.
     */
    constructor(readonly value: string, readonly event: Event) {}

    /**
     * Reports whether the request was rejected before updating the model and notifying the form.
     */
    get isCanceled(): boolean {
        return this.canceled;
    }

    /**
     * Rejects the selection. The group restores `checked` on all its native radios.
     */
    cancel(): void {
        this.canceled = true;
    }
}

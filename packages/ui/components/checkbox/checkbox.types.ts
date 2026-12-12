/**
 * Boolean shared by standalone checkboxes and Angular Forms. The mixed state is stored separately
 * and preserves the form value's type.
 */
export type UiCheckboxValue = boolean;

/**
 * Legacy visual value type for existing iEX UI clients. `data-state` uses the separate string type
 * `UiCheckboxState`.
 */
export type UiCheckboxVisualState = UiCheckboxValue | 'indeterminate';

/**
 * Visual states shared by the checkbox square, indicator, and custom CSS selectors.
 */
export type UiCheckboxState = 'checked' | 'unchecked' | 'indeterminate';

/**
 * Restricts invalid states to supported ARIA values. Boolean false serializes to `"false"` without
 * enabling error styles.
 */
export type UiCheckboxAriaInvalid = boolean | 'true' | 'false' | 'grammar' | 'spelling';

/**
 * Cancelable request for one user toggle. The component discards it after processing the change.
 */
export class UiCheckboxChangeEvent {
    private canceled = false;

    /**
     * Captures the requested value and native event before updating `checked` or invoking the
     * ControlValueAccessor callback.
     */
    constructor(readonly checked: boolean, readonly event: Event) {}

    /**
     * Reports whether a handler canceled the request. Cancellation restores the input's `checked`
     * and `indeterminate` properties.
     */
    get isCanceled(): boolean {
        return this.canceled;
    }

    /**
     * Rejects the change without dispatching another click or change. The bound model and Angular
     * Forms state stay intact.
     */
    cancel(): void {
        this.canceled = true;
    }
}

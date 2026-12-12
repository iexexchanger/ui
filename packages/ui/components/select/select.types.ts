/**
 * Value of a single-select control.
 */
export type UiSelectSingleValue = string | null;

/**
 * Value of a multiple-select control.
 */
export type UiSelectMultiValue = string[];

/**
 * Value accepted by either selection mode.
 */
export type UiSelectValue = UiSelectSingleValue | UiSelectMultiValue;

/**
 * Side on which the select panel opens.
 */
export type UiSelectPhysicalSide = 'top' | 'bottom' | 'left' | 'right';

/**
 * Logical directions mirror automatically in RTL layouts.
 */
export type UiSelectSide = UiSelectPhysicalSide | 'inline-start' | 'inline-end';

/**
 * Alignment of the select panel relative to its trigger.
 */
export type UiSelectAlign = 'start' | 'center' | 'end';

/**
 * Cancelable user selection request. Handlers inspect the event synchronously before allowing a
 * write to the model and form.
 */
export class UiSelectChangeEvent {
    private canceled = false;

    /**
     * Captures the strongly typed value and the original user action.
     */
    constructor(
        readonly value: UiSelectValue,
        readonly event: Event | null,
    ) {}

    /**
     * Reports the consumer's decision before state changes.
     */
    get isCanceled(): boolean {
        return this.canceled;
    }

    /**
     * Keeps the previous value and leaves the list open.
     */
    cancel(): void {
        this.canceled = true;
    }
}

/**
 * Option metadata makes labels available before the portal mounts, including during SSR. String
 * values remain compatible with forms and FormData serialization.
 */
export interface UiSelectOption {
    readonly value: string;
    readonly label: string;
    /**
     * Excludes the option from selection and keyboard navigation in a data-backed list.
     */
    readonly disabled?: boolean;
}

/**
 * Complete virtual list entry with a stable value-based DOM association that survives CDK view
 * mounting and recycling.
 */
export interface UiSelectVirtualOption extends UiSelectOption {
    readonly id: string;
}

/**
 * Connects logical navigation to the browser's virtual viewport. Each request mounts the row before
 * optionally moving focus.
 */
export interface UiSelectVirtualController {
    /**
     * Reveals a logical option while preserving search focus when `focus=false`.
     * @param id Stable option ID from the full collection.
     * @param focus Whether to focus the viewport once the row mounts.
     */
    scrollToItem(id: string, focus: boolean): void;
}

/**
 * Provides a custom selected-value template with the model and resolved labels without requiring
 * access to internal list components.
 */
export interface UiSelectValueContext {
    readonly $implicit: UiSelectValue;
    readonly labels: readonly string[];
}

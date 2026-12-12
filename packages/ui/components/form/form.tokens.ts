import { InjectionToken } from '@angular/core';

/**
 * Normalized form state that custom Angular controls can pass to their internal focus target.
 */
export interface UiFormControlState {
    /**
     * Resolved ID for the control.
     */
    readonly id: string;

    /**
     * IDs referenced by `aria-describedby`.
     */
    readonly describedBy: string | null;

    /**
     * Label for a composite control that cannot use native `label[for]`. Optional for compatibility
     * with existing bridges.
     */
    readonly labelledBy?: string | null;

    /**
     * Whether validation failed.
     */
    readonly invalid: boolean;

    /**
     * Whether the field is required.
     */
    readonly required: boolean;

    /**
     * Whether the field is disabled.
     */
    readonly disabled: boolean;
}

/**
 * Connects custom controls to form metadata. `ui-select` and `ui-text-input` forward it through
 * their templates. Native controls bind directly to the host. `uiFormControl` offers a DOM fallback
 * for simple wrappers. Composite controls with multiple focus targets must implement the bridge
 * explicitly.
 */
export interface UiFormControlBridge {
    /**
     * Applies form state to the inner control. A null value removes the association.
     *
     * @param state Current control metadata or null.
     */
    setUiFormControlState(state: UiFormControlState | null): void;
}

/**
 * Injection token for the form control bridge.
 */
export const UI_FORM_CONTROL_BRIDGE = new InjectionToken<UiFormControlBridge>(
    'UI_FORM_CONTROL_BRIDGE',
);

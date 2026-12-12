import { InjectionToken } from '@angular/core';

/**
 * Context shared by the one-time code input and its children.
 */
export interface UiInputOtpContext {
    /**
     * Returns the current one-time code.
     */
    getValue(): string;

    /**
     * Returns the maximum code length.
     */
    getMaxLength(): number;

    /**
     * Returns the character at the given index.
     *
     * @param index Index of this slot.
     */
    getCharAt(index: number): string;

    /**
     * Whether this slot is active.
     *
     * @param index Index of this slot.
     */
    isSlotActive(index: number): boolean;

    /**
     * Whether this slot contains a character.
     *
     * @param index Index of this slot.
     */
    isSlotFilled(index: number): boolean;

    /**
     * Whether this slot should display the simulated caret.
     *
     * @param index Index of this slot.
     */
    hasFakeCaret(index: number): boolean;

    /**
     * Focuses the root input and activates the slot.
     *
     * @param index Index of this slot.
     */
    focusSlot(index: number): void;

    /**
     * Whether the one-time code input is disabled.
     */
    isDisabled(): boolean;

    /**
     * Whether the one-time code input is invalid.
     */
    isInvalid(): boolean;
}

/**
 * Injection token for the one-time code input context.
 */
export const UI_INPUT_OTP_CONTEXT = new InjectionToken<UiInputOtpContext>(
    'UI_INPUT_OTP_CONTEXT',
);

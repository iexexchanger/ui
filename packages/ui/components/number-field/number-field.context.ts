import { InjectionToken } from '@angular/core';
import type { Signal } from '@angular/core';
import type { UiInputSize } from '../input/input.types';
import type { UiNumberFieldChangeSource } from './number-field.types';

/**
 * Connects one native editor and its buttons to the nearest NumberField. The parts share its
 * numeric model and create no additional CVAs.
 */
export interface UiNumberFieldContext {
    readonly size: Signal<UiInputSize>;
    readonly inputId: Signal<string>;
    readonly displayValue: Signal<string>;
    readonly ariaValue: Signal<number | null>;
    readonly ariaValueText: Signal<string | null>;
    readonly minimum: Signal<number | undefined>;
    readonly maximum: Signal<number | undefined>;
    readonly isDisabled: Signal<boolean>;
    readonly readonly: Signal<boolean>;
    readonly isRequired: Signal<boolean>;
    readonly isInvalid: Signal<boolean>;
    readonly describedBy: Signal<string | null>;
    readonly labelledBy: Signal<string | null>;
    readonly ariaLabel: Signal<string | null>;
    readonly formId: Signal<string | null>;
    readonly placeholder: Signal<string>;
    readonly autocomplete: Signal<string | null>;
    readonly inputMode: Signal<'decimal' | 'numeric'>;
    readonly incrementLabel: Signal<string>;
    readonly decrementLabel: Signal<string>;
    readonly localizedIncrement?: Signal<string>;
    readonly localizedDecrement?: Signal<string>;
    readonly validationMessage: Signal<string>;
    readonly canIncrement: Signal<boolean>;
    readonly canDecrement: Signal<boolean>;
    /**
     * Registers the focusable input and returns a matching cleanup function.
     */
    registerInput(element: HTMLInputElement): () => void;
    /**
     * Accepts typed text and retains incomplete drafts.
     */
    handleInput(event: Event): void;
    /**
     * Tracks IME start and end without parsing unfinished composition.
     */
    handleComposition(composing: boolean, event: CompositionEvent): void;
    /**
     * Switches to the full-precision editing format on focus.
     */
    handleInputFocus(): void;
    /**
     * Reconciles draft and display format on editor blur.
     */
    handleInputBlur(event: FocusEvent): void;
    /**
     * Applies a keyboard change or leaves native editing intact.
     */
    handleKeydown(event: KeyboardEvent): void;
    /**
     * Moves the model by an allowed step and records the source for the typed output.
     */
    stepValue(
        direction: 1 | -1,
        source: UiNumberFieldChangeSource,
        event: Event | null,
        count?: number,
    ): void;
    /**
     * Defers a button action until dispatch ends. A form reset or write cancels stale requests.
     */
    requestStep(direction: 1 | -1, event: MouseEvent): void;
    /**
     * Focuses the native editor directly without focusing its wrapper.
     */
    focus(options?: FocusOptions): void;
}

/**
 * Context for composed number fields. Each nested NumberField isolates its own parts.
 */
export const UI_NUMBER_FIELD = new InjectionToken<UiNumberFieldContext>('UI_NUMBER_FIELD');

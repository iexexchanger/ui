import { InjectionToken } from '@angular/core';
import type { ElementRef } from '@angular/core';
import type {
    UiQuestionnaireAnswer,
    UiQuestionnaireItemDefinition,
    UiQuestionnaireShortcutMode,
    UiQuestionnaireStatus,
} from './questionnaire.types';

/**
 * The choice contract keeps the root independent of each option's template and styles.
 * Registration retains the native input for focus management and standard `FormData` entries.
 */
export interface UiQuestionnaireChoiceControl {
    readonly value: () => string;
    readonly disabled: () => boolean;
    readonly input: () => HTMLInputElement;
}

/**
 * Question context shared by choices, free-text input, and accessible labels.
 */
export interface UiQuestionnaireItemContext {
    readonly name: () => string;
    readonly element: HTMLFieldSetElement;
    readonly multiple: () => boolean;
    readonly isDisabled: () => boolean;
    readonly isRequired: () => boolean;
    readonly isInvalid: () => boolean;
    readonly active: () => boolean;
    readonly answer: () => UiQuestionnaireAnswer;
    readonly descriptionId: () => string | null;
    readonly errorId: () => string | null;
    readonly titleId: string;
    registerChoice(control: UiQuestionnaireChoiceControl): () => void;
    registerInput(element: HTMLInputElement, disabled: () => boolean): () => void;
    setDescription(id: string | null): void;
    setError(id: string | null): void;
    select(value: string, checked: boolean): void;
    setText(text: string): void;
    shortcut(value: string): string | null;
}

/**
 * Root contract available to all parts without circular component imports.
 */
export interface UiQuestionnaireContext {
    readonly activeName: () => string | null;
    readonly current: () => number;
    readonly total: () => number;
    readonly first: () => boolean;
    readonly last: () => boolean;
    readonly disabled: () => boolean;
    readonly shortcuts: () => UiQuestionnaireShortcutMode | null;
    definition(name: string): UiQuestionnaireItemDefinition | undefined;
    answer(name: string): UiQuestionnaireAnswer;
    status(name: string): UiQuestionnaireStatus;
    error(name: string): string | null;
    attempted(name: string): boolean;
    update(name: string, answer: UiQuestionnaireAnswer): void;
    previous(): void;
    next(): boolean;
    skip(): boolean;
    canSkip(): boolean;
    canAdvance(): boolean;
    submit(): boolean;
}

export const UI_QUESTIONNAIRE = new InjectionToken<UiQuestionnaireContext>('UI_QUESTIONNAIRE');
export const UI_QUESTIONNAIRE_ITEM = new InjectionToken<UiQuestionnaireItemContext>('UI_QUESTIONNAIRE_ITEM');

/**
 * Lets the question track projected option order without importing the child component.
 */
export const UI_QUESTIONNAIRE_CHOICE_ELEMENT = new InjectionToken<ElementRef<HTMLElement>>(
    'UI_QUESTIONNAIRE_CHOICE_ELEMENT',
);

/**
 * An immutable empty answer lets callers read unanswered steps without adding placeholder
 * entries to the user's controlled model.
 */
export const UI_QUESTIONNAIRE_EMPTY_ANSWER: UiQuestionnaireAnswer = Object.freeze({
    choices: Object.freeze([]),
    input: '',
    inputSelected: false,
    skipped: false,
});

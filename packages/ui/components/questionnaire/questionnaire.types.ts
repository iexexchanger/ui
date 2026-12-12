/**
 * An answer stores choice IDs and a free-text draft. In single-choice mode, `inputSelected`
 * distinguishes an active response from a saved draft.
 */
export interface UiQuestionnaireAnswer {
    readonly choices: readonly string[];
    readonly input: string;
    readonly inputSelected: boolean;
    readonly skipped: boolean;
}

/**
 * Responses are keyed by stable question names. The model serializes to JSON so drafts can be
 * saved and restored across visits.
 */
export type UiQuestionnaireAnswers = Readonly<Record<string, UiQuestionnaireAnswer>>;
export type UiQuestionnaireStatus = 'unanswered' | 'answered' | 'skipped';
export type UiQuestionnaireShortcutMode = 'letters' | 'numbers';

/**
 * Step metadata available before the view registers. Defines order, required status, and
 * disabled options so progress can render on the server.
 */
export interface UiQuestionnaireItemDefinition {
    readonly name: string;
    readonly required?: boolean;
    readonly disabled?: boolean;
    readonly choices?: readonly { readonly value: string; readonly disabled?: boolean }[];
}

/**
 * A validator for one response returns an error message or `null`. All answers are available
 * for dependent questions and cross-step validation.
 */
export type UiQuestionnaireValidator = (
    name: string,
    answer: UiQuestionnaireAnswer,
    answers: UiQuestionnaireAnswers,
) => string | null;

/**
 * A completed questionnaire provides a snapshot of responses and standard `FormData`. The
 * caller decides how and when to send them to the server.
 */
export interface UiQuestionnaireSubmitEvent {
    readonly value: UiQuestionnaireAnswers;
    readonly formData: FormData;
}

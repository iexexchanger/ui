# Questionnaire

A step-by-step questionnaire based on [shadcn/ui Questionnaire](https://ui.shadcn.com/docs/components/base/questionnaire) and the [source for the React primitive](https://github.com/shadcn-ui/ui/tree/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/packages/react/src/questionnaire). The Angular version uses signals, native form/fieldset/legend elements, radio buttons, checkboxes, and inputs.

```html
<form uiQuestionnaire [(value)]="answers" (submitted)="save($event)" shortcuts="letters">
    <ui-questionnaire-progress />
    <fieldset uiQuestionnaireItem name="role" required>
        <legend uiQuestionnaireTitle>What do you do?</legend>
        <ui-questionnaire-description>Choose an option or enter your own.</ui-questionnaire-description>
        <ui-questionnaire-choices>
            <ui-questionnaire-choice value="developer">Development</ui-questionnaire-choice>
            <ui-questionnaire-choice value="designer">Design</ui-questionnaire-choice>
        </ui-questionnaire-choices>
        <input uiQuestionnaireInput aria-label="Other specialty" />
        <ui-questionnaire-error />
    </fieldset>
    <button uiQuestionnairePrevious>Back</button>
    <button uiQuestionnaireSkip>Skip</button>
    <button uiQuestionnaireNext>Next</button>
    <button uiQuestionnaireSubmit>Send</button>
</form>
```

As an alternative to `form[uiQuestionnaire]`, use `<ui-questionnaire>` to create a dedicated form. Keep this wrapper outside other forms.

## Model and steps

`UiQuestionnaireAnswers` is an immutable map keyed by unique question names. Each answer contains `{ choices: readonly string[], input: string, inputSelected: boolean, skipped: boolean }`. Store this map to save a draft and restore it through value/defaultValue. `item`/`defaultItem` set the active question. The optional `items` input defines the order and metadata `{ name, required?, disabled?, choices? }`. Use a standard `@if` for conditional steps.

Item exposes `name`, `multiple`, `required`, `disabled`, `invalid`, and `statusChange`. In single-choice mode, selecting a radio option deselects the free-text answer and preserves the draft. Multiple-choice mode allows several choices alongside a free-text answer. Use one `uiQuestionnaireInput` field per step.

Inactive steps stay hidden and inert. Their controls remain enabled and retain their values. Disabled steps are excluded from navigation and submission. Removing a conditional step keeps its answer in the model for later restoration and excludes it from FormData.

## Validation and submission

Use Skip to leave an optional question unanswered. Next stays enabled and shows an error when pressed. Required questions cannot be skipped. Submit validates **all** enabled questions and returns to the first invalid one. Validation checks for an answer, an external invalid state, and native constraints on the selected input (such as type=email or pattern), then runs the optional `validate(name, answer, answers): string | null`.

`submitted` emits `{ value, formData }` only after successful validation. For multiple choices, FormData contains several values under the same name. It excludes disabled choices and disabled free-text inputs, skipped steps, and removed steps. Your application handles persistence and network requests.

Set initial answers with `defaultChecked` on Choice, `defaultValue` on Input, and defaultValue on the root. An external model takes precedence. Native reset restores the initial snapshot, step, errors, and statuses. Cancel reset with preventDefault to keep the current answers. `resetValue` reports the restored model.

## Keyboard controls and styling

`shortcuts="letters" | "numbers"` assigns consecutive shortcuts to enabled choices, skipping disabled options. ArrowUp/Down move between answer controls, Enter advances an answered step, and Ctrl/Cmd+Enter starts validation from an input. Text editing, IME, and system shortcuts keep their native behavior. Focus moves after rendering. Teardown cancels pending focus changes.

Available parts include Title, Description, Error, Choices, ChoiceDescription, Action, Progress, and four navigation buttons. Buttons accept variant/size/class/disabled. Previous is hidden on the first step. Submit replaces Next on the last step. Optional steps show Skip. Built-in styles support larger hit targets, wrapping text, RTL, and narrow containers. Supply your own classes for transition animations. The example respects reduced motion.

See `/forms#questionnaire-examples` for examples. Questionnaire uses signals and validates steps in sequence. It does not implement FormValueControl or replace Angular FormGroup.

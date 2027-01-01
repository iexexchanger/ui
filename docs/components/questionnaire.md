# Questionnaire

Collect responses to a series of questions.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add questionnaire` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add questionnaire` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add questionnaire` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add questionnaire` | `bun install` |

Import from `@ui/components/questionnaire`.

## Anatomy

- `fieldset[uiQuestionnaireItem]` → [`UiQuestionnaireItemDirective`](../../packages/ui/components/questionnaire/questionnaire-item.directive.ts)
- `ui-questionnaire, form[uiQuestionnaire]` → [`UiQuestionnaireComponent`](../../packages/ui/components/questionnaire/questionnaire.component.ts)
- `ui-questionnaire-actions` → [`UiQuestionnaireActionsComponent`](../../packages/ui/components/questionnaire/questionnaire-actions.component.ts)
- `ui-questionnaire-choice-description` → [`UiQuestionnaireChoiceDescriptionComponent`](../../packages/ui/components/questionnaire/questionnaire-choice-description.component.ts)
- `ui-questionnaire-choice` → [`UiQuestionnaireChoiceComponent`](../../packages/ui/components/questionnaire/questionnaire-choice.component.ts)
- `ui-questionnaire-choices` → [`UiQuestionnaireChoicesComponent`](../../packages/ui/components/questionnaire/questionnaire-choices.component.ts)
- `input[uiQuestionnaireInput]` → [`UiQuestionnaireInputDirective`](../../packages/ui/components/questionnaire/questionnaire-input.directive.ts)
- `button[uiQuestionnaireNext]` → [`UiQuestionnaireNextComponent`](../../packages/ui/components/questionnaire/questionnaire-next.component.ts)
- `button[uiQuestionnairePrevious]` → [`UiQuestionnairePreviousComponent`](../../packages/ui/components/questionnaire/questionnaire-previous.component.ts)
- `button[uiQuestionnaireSkip]` → [`UiQuestionnaireSkipComponent`](../../packages/ui/components/questionnaire/questionnaire-skip.component.ts)
- `button[uiQuestionnaireSubmit]` → [`UiQuestionnaireSubmitComponent`](../../packages/ui/components/questionnaire/questionnaire-submit.component.ts)
- `legend[uiQuestionnaireTitle]` → [`UiQuestionnaireTitleDirective`](../../packages/ui/components/questionnaire/questionnaire-title.directive.ts)
- `ui-questionnaire-description` → [`UiQuestionnaireDescriptionComponent`](../../packages/ui/components/questionnaire/questionnaire-description.component.ts)
- `ui-questionnaire-error` → [`UiQuestionnaireErrorComponent`](../../packages/ui/components/questionnaire/questionnaire-error.component.ts)
- `ui-questionnaire-progress` → [`UiQuestionnaireProgressComponent`](../../packages/ui/components/questionnaire/questionnaire-progress.component.ts)

## API

### UiQuestionnaireItemDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| name | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| multiple | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| statusChange | output | import("@angular/core").OutputEmitterRef&lt;UiQuestionnaireStatus&gt; |  |

### UiQuestionnaireComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;Readonly&lt;Record&lt;string, UiQuestionnaireAnswer&gt;&gt;&gt; | The response model supports drafts and conditional steps. `item` identifies the current question. `items` establishes the order before the view exists. |
| defaultValue | input | import("@angular/core").InputSignal&lt;Readonly&lt;Record&lt;string, UiQuestionnaireAnswer&gt;&gt;&gt; |  |
| item | model | import("@angular/core").ModelSignal&lt;string \| null&gt; |  |
| defaultItem | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| items | input | import("@angular/core").InputSignal&lt;readonly UiQuestionnaireItemDefinition[]&gt; |  |
| shortcuts | input | import("@angular/core").InputSignal&lt;UiQuestionnaireShortcutMode \| null&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| validate | input | import("@angular/core").InputSignal&lt;UiQuestionnaireValidator \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| submitted | output | import("@angular/core").OutputEmitterRef&lt;UiQuestionnaireSubmitEvent&gt; |  |
| resetValue | output | import("@angular/core").OutputEmitterRef&lt;Readonly&lt;Record&lt;string, UiQuestionnaireAnswer&gt;&gt;&gt; |  |

### UiQuestionnaireActionsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireChoiceDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireChoiceComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| defaultChecked | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| checked | model | import("@angular/core").ModelSignal&lt;boolean \| undefined&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireChoicesComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireInputDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| uiSize | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| value | model | import("@angular/core").ModelSignal&lt;string \| undefined&gt; |  |
| defaultValue | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireNextComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| variant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnairePreviousComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| variant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireSkipComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| variant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireSubmitComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| variant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireTitleDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireErrorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiQuestionnaireProgressComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| aria-label | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `Enter`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/questionnaire-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid min-w-0 gap-8 lg:grid-cols-2">
    <section class="min-w-0 space-y-4 rounded-xl border p-4 sm:p-6">
        <h3 class="font-medium">Project questionnaire</h3>
        <form
            uiQuestionnaire
            #survey="uiQuestionnaire"
            class="animated-survey"
            [(value)]="answers"
            [items]="definitions"
            shortcuts="letters"
            [validate]="validateEmail"
            (submitted)="showResult($event)"
        >
            <ui-questionnaire-progress dir="ltr">
                {{ survey.current() }} / {{ survey.total() }} — project setup
            </ui-questionnaire-progress>
            <fieldset uiQuestionnaireItem name="role" required>
                <legend uiQuestionnaireTitle>What do you do?</legend>
                <ui-questionnaire-description>
                    Choose an option or enter your own. Press A or B to select an answer.
                </ui-questionnaire-description>
                <ui-questionnaire-choices>
                    <ui-questionnaire-choice value="developer">
                        Development
                        <ui-questionnaire-choice-description>
                            Interfaces and applications
                        </ui-questionnaire-choice-description>
                    </ui-questionnaire-choice>
                    <ui-questionnaire-choice value="designer">
                        Design
                        <ui-questionnaire-choice-description>
                            Components and visual system
                        </ui-questionnaire-choice-description>
                    </ui-questionnaire-choice>
                    <ui-questionnaire-choice value="unavailable" disabled>
                        Other department — unavailable
                    </ui-questionnaire-choice>
                </ui-questionnaire-choices>
                <input
                    uiQuestionnaireInput
                    placeholder="Custom specialization"
                    aria-label="Custom specialization"
                />
                <ui-questionnaire-error />
            </fieldset>
            @if (isDeveloper()) {
                <fieldset uiQuestionnaireItem name="stack" required>
                    <legend uiQuestionnaireTitle>What is your main technology?</legend>
                    <ui-questionnaire-description>
                        This question appears only for developers.
                    </ui-questionnaire-description>
                    <ui-questionnaire-choices>
                        <ui-questionnaire-choice value="angular">Angular</ui-questionnaire-choice>
                        <ui-questionnaire-choice value="other">Other</ui-questionnaire-choice>
                    </ui-questionnaire-choices>
                    <ui-questionnaire-error />
                </fieldset>
            }
            <fieldset uiQuestionnaireItem name="features" multiple required>
                <legend uiQuestionnaireTitle>What does your project need?</legend>
                <ui-questionnaire-description>
                    Select multiple options and add a note.
                </ui-questionnaire-description>
                <ui-questionnaire-choices>
                    <ui-questionnaire-choice value="forms">Forms</ui-questionnaire-choice>
                    <ui-questionnaire-choice value="overlays">Overlays</ui-questionnaire-choice>
                    <ui-questionnaire-choice value="data">Tables and data</ui-questionnaire-choice>
                </ui-questionnaire-choices>
                <input
                    uiQuestionnaireInput
                    placeholder="Additional feature"
                    aria-label="Additional feature"
                />
                <ui-questionnaire-error />
            </fieldset>
            <fieldset uiQuestionnaireItem name="note">
                <legend uiQuestionnaireTitle>Additional comment</legend>
                <ui-questionnaire-description>
                    Optional questions can be skipped explicitly.
                </ui-questionnaire-description>
                <input uiQuestionnaireInput placeholder="Comment" aria-label="Project comment" />
                <ui-questionnaire-error />
            </fieldset>
            <fieldset uiQuestionnaireItem name="email" required>
                <legend uiQuestionnaireTitle>Where should we send the result?</legend>
                <ui-questionnaire-description>
                    Use an example.com address in this demo.
                </ui-questionnaire-description>
                <input
                    uiQuestionnaireInput
                    type="email"
                    placeholder="name@example.com"
                    aria-label="Email address"
                />
                <ui-questionnaire-error />
            </fieldset>
            <ui-questionnaire-actions>
                <button uiQuestionnairePrevious></button>
                <button uiQuestionnaireSkip></button>
                <button uiQuestionnaireNext></button>
                <button uiQuestionnaireSubmit></button>
            </ui-questionnaire-actions>
            <button uiButton type="reset" variant="link" size="sm" class="justify-self-start">
                Start over
            </button>
        </form>
    </section>
    <section class="min-w-0 space-y-4 rounded-xl border p-4 sm:p-6">
        <h3 class="font-medium">Resume a saved questionnaire</h3>
        <ui-questionnaire
            defaultItem="notifications"
            [defaultValue]="savedAnswers"
            shortcuts="numbers"
            (submitted)="showResult($event)"
        >
            <ui-questionnaire-progress />
            <fieldset uiQuestionnaireItem name="language" required>
                <legend uiQuestionnaireTitle>Interface language</legend>
                <ui-questionnaire-choices>
                    <ui-questionnaire-choice value="ru">Russian</ui-questionnaire-choice>
                    <ui-questionnaire-choice value="en">English</ui-questionnaire-choice>
                </ui-questionnaire-choices>
                <ui-questionnaire-error />
            </fieldset>
            <fieldset uiQuestionnaireItem name="notifications">
                <legend uiQuestionnaireTitle>Receive notifications?</legend>
                <ui-questionnaire-description>
                    Your first answer is saved. You can go back.
                </ui-questionnaire-description>
                <ui-questionnaire-choices>
                    <ui-questionnaire-choice value="yes">Yes</ui-questionnaire-choice>
                    <ui-questionnaire-choice value="no">No</ui-questionnaire-choice>
                </ui-questionnaire-choices>
                <ui-questionnaire-error />
            </fieldset>
            <ui-questionnaire-actions>
                <button uiQuestionnairePrevious></button>
                <button uiQuestionnaireSkip></button>
                <button uiQuestionnaireNext></button>
                <button uiQuestionnaireSubmit></button>
            </ui-questionnaire-actions>
        </ui-questionnaire>
        <ui-dialog>
            <button uiButton uiDialogTrigger type="button" variant="outline">
                Questionnaire in a dialog
            </button>
            <ui-dialog-content>
                <ui-dialog-header>
                    <ui-dialog-title>Quick survey</ui-dialog-title>
                </ui-dialog-header>
                <ui-questionnaire class="p-4" (submitted)="showResult($event)">
                    <fieldset uiQuestionnaireItem name="rating" required>
                        <legend uiQuestionnaireTitle>How do you like the new system?</legend>
                        <ui-questionnaire-choices>
                            <ui-questionnaire-choice value="good">
                                Comfortable
                            </ui-questionnaire-choice>
                            <ui-questionnaire-choice value="improve">
                                I have ideas for improvement
                            </ui-questionnaire-choice>
                        </ui-questionnaire-choices>
                        <ui-questionnaire-error />
                    </fieldset>
                    <ui-questionnaire-actions>
                        <button uiQuestionnaireSubmit></button>
                    </ui-questionnaire-actions>
                </ui-questionnaire>
            </ui-dialog-content>
        </ui-dialog>
        @if (result(); as result) {
            <div role="status" class="rounded-lg bg-muted p-3">
                <p class="mb-2 text-sm font-medium">Answers submitted</p>
                <pre class="overflow-x-auto text-xs">{{ result | json }}</pre>
            </div>
        }
    </section>
</div>
```

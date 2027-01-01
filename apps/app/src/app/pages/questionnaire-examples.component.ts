import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import {
    UiQuestionnaireComponent,
    UiQuestionnaireItemDirective,
    UiQuestionnaireTitleDirective,
    UiQuestionnaireInputDirective,
    UiQuestionnaireChoiceComponent,
    UiQuestionnaireChoiceDescriptionComponent,
    UiQuestionnaireDescriptionComponent,
    UiQuestionnaireChoicesComponent,
    UiQuestionnaireErrorComponent,
    UiQuestionnaireActionsComponent,
    UiQuestionnaireProgressComponent,
    UiQuestionnaireNextComponent,
    UiQuestionnairePreviousComponent,
    UiQuestionnaireSkipComponent,
    UiQuestionnaireSubmitComponent,
} from '@ui/components/questionnaire';
import type {
    UiQuestionnaireAnswers,
    UiQuestionnaireItemDefinition,
    UiQuestionnaireSubmitEvent,
    UiQuestionnaireValidator,
} from '@ui/components/questionnaire';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDialogComponent,
    UiDialogTriggerDirective,
    UiDialogContentComponent,
    UiDialogTitleComponent,
    UiDialogHeaderComponent,
} from '@ui/components/dialog';

/**
 * Covers required and optional answers, free text, skipping, conditional steps, model
 * restoration, schema validation, animation, and embedding a questionnaire in a dialog.
 */
@Component({
    selector: 'iex-questionnaire-examples',
    imports: [
        JsonPipe,
        UiButtonComponent,
        UiDialogComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogHeaderComponent,
        UiQuestionnaireComponent,
        UiQuestionnaireItemDirective,
        UiQuestionnaireTitleDirective,
        UiQuestionnaireInputDirective,
        UiQuestionnaireChoiceComponent,
        UiQuestionnaireChoiceDescriptionComponent,
        UiQuestionnaireDescriptionComponent,
        UiQuestionnaireChoicesComponent,
        UiQuestionnaireErrorComponent,
        UiQuestionnaireActionsComponent,
        UiQuestionnaireProgressComponent,
        UiQuestionnaireNextComponent,
        UiQuestionnairePreviousComponent,
        UiQuestionnaireSkipComponent,
        UiQuestionnaireSubmitComponent,
    ],
    template: `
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
                                <ui-questionnaire-choice value="angular">
                                    Angular
                                </ui-questionnaire-choice>
                                <ui-questionnaire-choice value="other">
                                    Other
                                </ui-questionnaire-choice>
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
                            <ui-questionnaire-choice value="overlays">
                                Overlays
                            </ui-questionnaire-choice>
                            <ui-questionnaire-choice value="data">
                                Tables and data
                            </ui-questionnaire-choice>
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
                        <input
                            uiQuestionnaireInput
                            placeholder="Comment"
                            aria-label="Project comment"
                        />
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
                    <button
                        uiButton
                        type="reset"
                        variant="link"
                        size="sm"
                        class="justify-self-start"
                    >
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
                                <legend uiQuestionnaireTitle>
                                    How do you like the new system?
                                </legend>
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
    `,
    styles: [
        `
            .animated-survey [data-slot='questionnaire-item'][data-active] {
                animation: questionnaire-example-enter 160ms ease-out;
            }
            @keyframes questionnaire-example-enter {
                from {
                    opacity: 0;
                    transform: translateY(4px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }
            @media (prefers-reduced-motion: reduce) {
                .animated-survey [data-slot='questionnaire-item'][data-active] {
                    animation: none;
                }
            }
        `,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionnaireExamplesComponent {
    protected readonly answers = signal<UiQuestionnaireAnswers>({});
    protected readonly isDeveloper = computed(
        () => this.answers()['role']?.choices.includes('developer') ?? false,
    );
    protected readonly definitions: readonly UiQuestionnaireItemDefinition[] = [
        { name: 'role', required: true },
        { name: 'stack', required: true },
        { name: 'features', required: true },
        { name: 'note' },
        { name: 'email', required: true },
    ];
    protected readonly savedAnswers: UiQuestionnaireAnswers = {
        language: { choices: ['ru'], input: '', inputSelected: false, skipped: false },
    };
    protected readonly result = signal<readonly (readonly [string, FormDataEntryValue])[] | null>(
        null,
    );

    /**
     * Adds a domain rule to native email validation. The affected step displays an error and
     * blocks submission until the answer is corrected.
     */
    protected readonly validateEmail: UiQuestionnaireValidator = (name, answer) =>
        name === 'email' && !answer.input.toLowerCase().endsWith('@example.com')
            ? 'Enter an example.com address for this demo'
            : null;

    /**
     * Saves FormData locally for review without making a network request.
     */
    protected showResult(event: UiQuestionnaireSubmitEvent): void {
        this.result.set(Array.from(event.formData.entries()));
    }
}

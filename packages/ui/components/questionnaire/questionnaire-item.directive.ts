import { injectUiText } from '../../utils/locale';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    booleanAttribute,
    computed,
    contentChildren,
    forwardRef,
    inject,
    input,
    output,
    effect,
    signal,
} from '@angular/core';
import {
    UI_QUESTIONNAIRE,
    UI_QUESTIONNAIRE_CHOICE_ELEMENT,
    UI_QUESTIONNAIRE_ITEM,
} from './questionnaire.tokens';
import type {
    UiQuestionnaireChoiceControl,
    UiQuestionnaireItemContext,
} from './questionnaire.tokens';
import type { UiQuestionnaireStatus } from './questionnaire.types';
import { cn } from '../../utils';
import { snapshotItemsInDomOrder } from '../../utils/snapshot-items-in-dom-order';

/**
 * Native fieldset for one step. Inactive steps are hidden and inert, but their fields retain
 * values and participate in `FormData`. Disabled steps are excluded. A required question
 * accepts either a choice or a free-text response, independently of any native constraints on
 * individual options.
 */
@Component({
    selector: 'fieldset[uiQuestionnaireItem]',
    providers: [
        {
            provide: UI_QUESTIONNAIRE_ITEM,
            useExisting: forwardRef(() => UiQuestionnaireItemDirective),
        },
    ],
    exportAs: 'uiQuestionnaireItem',
    template: `
        <ng-content />
        @if (isRequired()) {
            <span [id]="requiredDescriptionId" hidden>{{ uiRequiredDescriptionText() }}</span>
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'data-slot': 'questionnaire-item',
        tabindex: '-1',
        '[class]': 'hostClass()',
        '[hidden]': '!active()',
        '[attr.inert]': 'active() ? null : ""',
        '[disabled]': 'isDisabled()',
        '[attr.aria-invalid]': 'isInvalid() ? "true" : null',
        '[attr.aria-describedby]': 'describedBy()',
        '[attr.data-active]': 'active() ? "" : null',
        '[attr.data-status]': 'status()',
        '[attr.data-multiple]': 'multiple() ? "" : null',
    },
})
export class UiQuestionnaireItemDirective implements UiQuestionnaireItemContext {
    private readonly translateUi = injectUiText();
    protected readonly uiRequiredDescriptionText = computed(() => this.translateUi('ui.questionnaire.requiredDescription', $localize`:@@ui.questionnaire.requiredDescription:Обязательный вопрос`, 'Required question'));
    protected readonly root = inject(UI_QUESTIONNAIRE);
    readonly element = inject<ElementRef<HTMLFieldSetElement>>(ElementRef).nativeElement;
    readonly titleId = inject(UiIdGenerator).getId('ui-questionnaire-title-');
    protected readonly requiredDescriptionId = `${this.titleId}-required`;
    readonly name = input.required<string>();
    readonly multiple = input(false, { transform: booleanAttribute });
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly required = input(false, { transform: booleanAttribute });
    readonly invalid = input(false, { transform: booleanAttribute });
    readonly className = input('', { alias: 'class' });
    readonly statusChange = output<UiQuestionnaireStatus>();
    readonly choices = signal<readonly UiQuestionnaireChoiceControl[]>([]);
    private readonly projectedChoices = contentChildren(UI_QUESTIONNAIRE_CHOICE_ELEMENT, {
        descendants: true,
    });
    /**
     * The Angular query tracks reordering, including reused `@for` views. Registration also
     * supports choices inside nested custom components.
     */
    readonly orderedChoices = computed(() => {
        this.projectedChoices();
        const choices = this.choices();
        return snapshotItemsInDomOrder(choices, this.element, (choice) => choice.input()) ?? choices;
    });
    private readonly shortcutsByValue = computed(() => {
        const shortcuts = new Map<string, string>();
        const mode = this.root.shortcuts();
        if (!mode) {
            return shortcuts;
        }
        const limit = mode === 'letters' ? 26 : 9;
        for (const choice of this.orderedChoices()) {
            if (choice.disabled()) {
                continue;
            }
            const index = shortcuts.size;
            const shortcut = mode === 'letters' ? String.fromCharCode(65 + index) : String(index + 1);
            shortcuts.set(choice.value(), shortcut);
            if (shortcuts.size === limit) {
                break;
            }
        }
        return shortcuts;
    });
    private readonly freeInput = signal<{
        element: HTMLInputElement;
        disabled: () => boolean;
    } | null>(null);
    readonly descriptionId = signal<string | null>(null);
    readonly errorId = signal<string | null>(null);
    readonly active = computed(() => this.root.activeName() === this.name() && !this.isDisabled());
    readonly isDisabled = computed(
        () =>
            this.root.disabled() ||
            this.disabled() ||
            this.root.definition(this.name())?.disabled === true,
    );
    readonly isRequired = computed(
        () => this.required() || this.root.definition(this.name())?.required === true,
    );
    readonly answer = computed(() => this.root.answer(this.name()));
    protected readonly status = computed(() => this.root.status(this.name()));
    readonly isInvalid = computed(
        () =>
            this.invalid() ||
            (this.root.attempted(this.name()) &&
                (!!this.root.error(this.name()) || this.status() === 'unanswered')),
    );
    protected readonly describedBy = computed(
        () =>
            [
                this.descriptionId(),
                this.isRequired() ? this.requiredDescriptionId : null,
                this.isInvalid() ? this.errorId() : null,
            ]
                .filter(Boolean)
                .join(' ') || null,
    );
    protected readonly hostClass = computed(() =>
        cn(
            'm-0 flex min-w-0 flex-col gap-4 border-0 p-0 outline-none [&[hidden]]:hidden',
            this.className(),
        ),
    );

    /**
     * Notifies the caller only when the answer status changes. Angular disposes of the
     * directive's effect when the step is destroyed.
     */
    constructor() {
        effect(() => this.statusChange.emit(this.status()));
    }

    /**
     * Counts only enabled choices and an active, nonempty free-text response. A saved draft no
     * longer counts once the user selects a different radio option.
     */
    isAnswered(): boolean {
        const answer = this.answer();
        const choices = this.choices();
        return (
            answer.choices.some((value) =>
                choices.some((choice) => choice.value() === value && !choice.disabled()),
            ) ||
            this.hasSelectedInput()
        );
    }

    /**
     * Checks whether the free-text field participates in submission. A draft retained by the
     * model must stay out of `FormData` after its input is disabled or removed.
     */
    hasSelectedInput(): boolean {
        const input = this.freeInput();
        return (
            !!input &&
            !input.disabled() &&
            this.answer().inputSelected &&
            !!this.answer().input.trim()
        );
    }

    /**
     * Registers an option in DOM order and returns its cleanup callback.
     */
    registerChoice(control: UiQuestionnaireChoiceControl): () => void {
        this.choices.update((choices) => [...choices, control]);
        return () =>
            this.choices.update((choices) => choices.filter((choice) => choice !== control));
    }

    /**
     * Connects the free-text input for answer validation and keyboard navigation.
     */
    registerInput(element: HTMLInputElement, disabled: () => boolean): () => void {
        this.freeInput.set({ element, disabled });
        return () => {
            if (this.freeInput()?.element === element) {
                this.freeInput.set(null);
            }
        };
    }

    /**
     * Associates the description with the native fieldset and its free-text input.
     */
    setDescription(id: string | null): void {
        this.descriptionId.set(id);
    }

    /**
     * Registers the error ID only while the error exists.
     */
    setError(id: string | null): void {
        this.errorId.set(id);
    }

    /**
     * In single-choice mode, selecting an option deactivates the free-text response but keeps
     * the draft. In multiple-choice mode, only the activated, enabled option changes.
     */
    select(value: string, checked: boolean): void {
        if (this.isDisabled()) {
            return;
        }
        const current = this.answer();
        const choices = this.multiple()
            ? checked
                ? [...new Set([...current.choices, value])]
                : current.choices.filter((choice) => choice !== value)
            : checked
              ? [value]
              : [];
        this.root.update(this.name(), {
            ...current,
            choices,
            inputSelected: this.multiple() && current.inputSelected,
            skipped: false,
        });
    }

    /**
     * Entering nonempty text activates the free-text response. In single-choice mode, this
     * clears the radio selection. Clearing the text leaves the question unanswered.
     */
    setText(text: string): void {
        if (this.isDisabled()) {
            return;
        }
        const current = this.answer();
        this.root.update(this.name(), {
            ...current,
            input: text,
            inputSelected: !!text.trim(),
            choices: this.multiple() ? current.choices : [],
            skipped: false,
        });
    }

    /**
     * Assigns consecutive shortcuts to enabled choices, skipping disabled options.
     */
    shortcut(value: string): string | null {
        return this.shortcutsByValue().get(value) ?? null;
    }

    /**
     * Returns native fields in document order for arrow-key navigation and focus on validation
     * errors.
     */
    controls(): HTMLInputElement[] {
        return Array.from(
            this.element.querySelectorAll<HTMLInputElement>('input[data-questionnaire-control]'),
        ).filter((element) => !element.disabled);
    }

    /**
     * Validates the active free-text response against `type`, `pattern`, and `min`/`max`
     * constraints.
     */
    inputValidationMessage(): string | null {
        const input = this.freeInput();
        return this.answer().inputSelected &&
            input &&
            !input.disabled() &&
            !input.element.validity.valid
            ? input.element.validationMessage
            : null;
    }
}

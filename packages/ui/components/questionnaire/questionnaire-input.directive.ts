import { bindUiDraftText } from '../../utils/draft-value.directive';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    DestroyRef,
    Directive,
    ElementRef,
    booleanAttribute,
    computed,
    inject,
    input,
    model,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { UI_QUESTIONNAIRE_ITEM } from './questionnaire.tokens';
import { UiQuestionnaireComponent } from './questionnaire.component';
import { inputVariants } from '../input/input.variants';
import type { UiInputSize } from '../input';
import { cn } from '../../utils';

/**
 * Native free-text response. In a single-choice question, typing clears the radio selection.
 * Selecting a radio button again preserves the draft but excludes it from `FormData`.
 */
@Directive({
    selector: 'input[uiQuestionnaireInput]',
    host: {
        'data-slot': 'questionnaire-input',
        'data-questionnaire-control': '',
        '[id]': 'id() ?? fallbackId',
        '[class]': 'hostClass()',
        '[attr.value]': 'item.answer().input',
        '[disabled]': 'isDisabled()',
        '[attr.name]': 'item.answer().inputSelected ? item.name() : null',
        '[attr.form]': 'item.answer().inputSelected ? null : ""',
        '[attr.aria-invalid]': 'item.isInvalid() ? "true" : null',
        '[attr.aria-describedby]': 'describedBy()',
        '(input)': 'onInput($event)',
    },
})
export class UiQuestionnaireInputDirective implements OnInit, OnChanges {
    protected readonly item = inject(UI_QUESTIONNAIRE_ITEM);
    private readonly root = inject(UiQuestionnaireComponent);
    private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
    private readonly destroyRef = inject(DestroyRef);
    protected readonly fallbackId = inject(UiIdGenerator).getId('ui-questionnaire-input-');
    readonly id = input<string | null>(null);
    readonly className = input('', { alias: 'class' });
    readonly uiSize = input<UiInputSize>('default');
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly value = model<string | undefined>(undefined);
    readonly defaultValue = input('');
    protected readonly isDisabled = computed(() => this.disabled() || this.item.isDisabled());
    protected readonly describedBy = computed(
        () =>
            [this.item.descriptionId(), this.item.isInvalid() ? this.item.errorId() : null]
                .filter(Boolean)
                .join(' ') || null,
    );
    protected readonly hostClass = computed(() =>
        inputVariants({ size: this.uiSize(), className: cn('max-sm:min-h-11', this.className()) }),
    );

    /**
     * Keep an early free-text response available for replay, including a deliberate clear.
     */
    constructor() {
        bindUiDraftText(this.element, () => this.item.answer().input);
    }

    /**
     * Connects the field to its question and applies the initial text after neighboring options
     * register. A restored root model takes precedence.
     */
    ngOnInit(): void {
        this.destroyRef.onDestroy(this.item.registerInput(this.element, () => this.isDisabled()));
        queueMicrotask(() => {
            const text = this.value() ?? this.defaultValue();
            if (!this.destroyRef.destroyed && text) {
                this.root.seed(this.item.name(), (answer) => ({
                    ...answer,
                    input: text,
                    inputSelected: !!text.trim(),
                    choices: this.item.multiple() ? answer.choices : [],
                    skipped: false,
                }));
            }
        });
    }

    /**
     * Applies an external free-text value without emitting a matching input event.
     */
    ngOnChanges(changes: SimpleChanges): void {
        if (changes['value'] && !changes['value'].firstChange && this.value() !== undefined) {
            this.item.setText(this.value() ?? '');
        }
    }

    /**
     * Saves the current text, activates the response, and updates the field model.
     */
    protected onInput(event: Event): void {
        if (!this.isDisabled() && event.target instanceof HTMLInputElement) {
            this.item.setText(event.target.value);
            this.value.set(event.target.value);
        }
    }
}

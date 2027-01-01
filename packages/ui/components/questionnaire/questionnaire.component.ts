import { isUiReplay, preventUiDefault } from '../../utils/activation';
import { injectUiText } from '../../utils/locale';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Injector,
    afterNextRender,
    booleanAttribute,
    computed,
    contentChildren,
    forwardRef,
    inject,
    input,
    model,
    output,
    signal,
} from '@angular/core';
import type { AfterRenderRef, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { UI_QUESTIONNAIRE, UI_QUESTIONNAIRE_EMPTY_ANSWER } from './questionnaire.tokens';
import type { UiQuestionnaireContext } from './questionnaire.tokens';
import type {
    UiQuestionnaireAnswer,
    UiQuestionnaireAnswers,
    UiQuestionnaireItemDefinition,
    UiQuestionnaireShortcutMode,
    UiQuestionnaireStatus,
    UiQuestionnaireSubmitEvent,
    UiQuestionnaireValidator,
} from './questionnaire.types';
import { UiQuestionnaireItemDirective } from './questionnaire-item.directive';
import { cn } from '../../utils';

/**
 * Step-by-step questionnaire with serializable responses and validation across all steps.
 * Attaches to a native form or creates one inside `ui-questionnaire`. Navigation changes which
 * fieldset is active, keeping hidden responses in the form.
 */
@Component({
    selector: 'ui-questionnaire, form[uiQuestionnaire]',
    imports: [NgTemplateOutlet],
    template: `
        @if (nativeForm) {
            <ng-container [ngTemplateOutlet]="content" />
        } @else {
            <form novalidate class="flex min-w-0 flex-col gap-4">
                <ng-container [ngTemplateOutlet]="content" />
            </form>
        }
        <ng-template #content><ng-content /></ng-template>
    `,
    providers: [{ provide: UI_QUESTIONNAIRE, useExisting: forwardRef(() => UiQuestionnaireComponent) }],
    host: {
        'data-slot': 'questionnaire',
        '[class]': 'hostClass()',
        '[attr.novalidate]': 'nativeForm ? "" : null',
        '(submit)': 'onSubmit($event)',
        '(reset)': 'onReset($event)',
        '(keydown)': 'onKeydown($event)',
    },
    exportAs: 'uiQuestionnaire',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnaireComponent implements UiQuestionnaireContext, OnInit, OnChanges {
    private readonly translateUi = injectUiText();
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly injector = inject(Injector);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly nativeForm = this.element.tagName === 'FORM';
    private readonly registeredItems = contentChildren(UiQuestionnaireItemDirective, { descendants: true });
    private readonly attempts = signal<ReadonlySet<string>>(new Set());
    private readonly errors = signal<ReadonlyMap<string, string>>(new Map());
    private focusRender: AfterRenderRef | null = null;
    private initialValue: UiQuestionnaireAnswers = {};
    private valueProvided = false;
    private initialItem: string | null = null;
    private readonly defaults = new Map<string, UiQuestionnaireAnswer>();

    /**
     * The response model supports drafts and conditional steps. `item` identifies the current
     * question. `items` establishes the order before the view exists.
     */
    readonly value = model<UiQuestionnaireAnswers>({});
    readonly defaultValue = input<UiQuestionnaireAnswers>({});
    readonly item = model<string | null>(null);
    readonly defaultItem = input<string | null>(null);
    readonly items = input<readonly UiQuestionnaireItemDefinition[]>([]);
    readonly shortcuts = input<UiQuestionnaireShortcutMode | null>(null);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly validate = input<UiQuestionnaireValidator | null>(null);
    readonly className = input('', { alias: 'class' });
    readonly submitted = output<UiQuestionnaireSubmitEvent>();
    readonly resetValue = output<UiQuestionnaireAnswers>();
    protected readonly hostClass = computed(() => cn('flex w-full min-w-0 flex-col gap-4', this.className()));
    private readonly registeredByName = computed(
        () => new Map(this.registeredItems().map((item) => [item.name(), item])),
    );
    private readonly definitionsByName = computed(
        () => new Map(this.items().map((definition) => [definition.name, definition])),
    );
    private readonly enabledItems = computed(() => {
        const definitions = this.items();
        if (!definitions.length) {
            return this.registeredItems().filter((item) => !item.isDisabled());
        }
        const registered = this.registeredByName();
        const ordered: UiQuestionnaireItemDirective[] = [];
        for (const definition of definitions) {
            const item = registered.get(definition.name);
            if (item && !item.isDisabled()) {
                ordered.push(item);
            }
        }
        return ordered;
    });
    readonly activeName = computed(() => {
        const items = this.enabledItems();
        const wanted = this.item() ?? this.defaultItem();
        return items.find((item) => item.name() === wanted)?.name() ?? items[0]?.name() ?? null;
    });
    readonly total = computed(() => this.enabledItems().length);
    readonly current = computed(
        () => this.enabledItems().findIndex((item) => item.name() === this.activeName()) + 1,
    );
    readonly first = computed(() => this.current() <= 1);
    readonly last = computed(() => this.current() >= this.total());

    /**
     * Cancels a scheduled focus change if the questionnaire closes before rendering.
     */
    constructor() {
        this.destroyRef.onDestroy(() => this.focusRender?.destroy());
    }

    /**
     * Uses the restored model and applies initial answers only when the root is empty. Saves a
     * snapshot for native form reset.
     */
    ngOnInit(): void {
        if (!this.valueProvided) {
            this.value.set(this.defaultValue());
        }
        this.initialValue = this.value();
        this.initialItem = this.item() ?? this.defaultItem();
    }

    /**
     * An explicitly supplied empty object is still the caller's model. Preserve it on first
     * render even when `defaultValue` is available.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.valueProvided ||= !!changes['value'];
    }

    /**
     * Returns the server metadata for a step without modifying its definition.
     */
    definition(name: string): UiQuestionnaireItemDefinition | undefined {
        return this.definitionsByName().get(name);
    }

    /**
     * Reads only the model's own properties. A question name may match a prototype property
     * such as `constructor` or `__proto__`.
     */
    answer(name: string): UiQuestionnaireAnswer {
        return Object.hasOwn(this.value(), name)
            ? (this.value()[name] ?? UI_QUESTIONNAIRE_EMPTY_ANSWER)
            : UI_QUESTIONNAIRE_EMPTY_ANSWER;
    }

    /**
     * Determines status from the fields currently available. Explicitly skipping an optional
     * step marks it complete without adding a response to `FormData`.
     */
    status(name: string): UiQuestionnaireStatus {
        const item = this.registeredByName().get(name);
        if (this.answer(name).skipped && !item?.isRequired()) {
            return 'skipped';
        }
        return item?.isAnswered() ? 'answered' : 'unanswered';
    }

    /**
     * Returns the latest validation result for the selected question.
     */
    error(name: string): string | null {
        return this.errors().get(name) ?? null;
    }

    /**
     * Distinguishes an untouched question from one where the user has already tried to
     * continue.
     */
    attempted(name: string): boolean {
        return this.attempts().has(name);
    }

    /**
     * Replaces the answer with an immutable snapshot and clears that step's stale error. Reuses
     * the other answers and validation results.
     */
    update(name: string, answer: UiQuestionnaireAnswer): void {
        this.value.update((answers) => ({
            ...answers,
            [name]: { ...answer, choices: [...new Set(answer.choices)] },
        }));
        this.errors.update((errors) => {
            if (!errors.has(name)) {
                return errors;
            }
            const next = new Map(errors);
            next.delete(name);
            return next;
        });
    }

    /**
     * Adds `defaultChecked` and `defaultValue` to a step's initial answers. Sibling controls
     * can contribute while the answer contains only local defaults. Once the owner edits or
     * removes the entry, further defaults update only the reset snapshot.
     * @param name Question name shared by its options and text field.
     * @param answer Initial answer or an addition to the defaults collected so far.
     */
    seed(
        name: string,
        answer: UiQuestionnaireAnswer | ((previous: UiQuestionnaireAnswer) => UiQuestionnaireAnswer),
    ): void {
        const previous = this.defaults.get(name);
        const next = typeof answer === 'function'
            ? answer(previous ?? UI_QUESTIONNAIRE_EMPTY_ANSWER)
            : answer;
        const current = this.value();
        const usesLocalDefaults = previous === undefined
            ? !Object.hasOwn(current, name)
            : current[name] === previous;
        if (!Object.hasOwn(this.initialValue, name) && usesLocalDefaults) {
            this.update(name, next);
            this.defaults.set(name, this.answer(name));
        } else {
            this.defaults.set(name, next);
        }
    }

    /**
     * Returns to the previous available step and preserves all responses.
     */
    previous(): void {
        if (!this.disabled()) {
            this.go(this.enabledItems()[this.current() - 2]);
        }
    }

    /**
     * Advancing requires an answer or an explicit skip. The final question triggers validation
     * of every step, including the current fieldset.
     */
    next(): boolean {
        if (this.disabled()) {
            return false;
        }
        if (this.last()) {
            return this.submit();
        }
        const active = this.enabledItems()[this.current() - 1];
        if (!active) {
            return false;
        }
        if (this.validateItems([active])) {
            this.go(active, true);
            return false;
        }
        this.go(this.enabledItems()[this.current()]);
        return true;
    }

    /**
     * Skipping clears the active response and records an explicit `skipped` state. Required
     * questions and disabled questionnaires cannot be skipped.
     */
    skip(): boolean {
        const active = this.enabledItems()[this.current() - 1];
        if (!active || !this.canSkip()) {
            return false;
        }
        this.update(active.name(), { ...UI_QUESTIONNAIRE_EMPTY_ANSWER, skipped: true });
        return this.next();
    }

    /**
     * Exposes skip availability to the button and custom navigation controls.
     */
    canSkip(): boolean {
        const active = this.enabledItems()[this.current() - 1];
        return !this.disabled() && !!active && !active.isRequired();
    }

    /**
     * Reports whether the step is ready without running validation or changing its touched
     * state.
     */
    canAdvance(): boolean {
        const active = this.enabledItems()[this.current() - 1];
        return (
            !this.disabled() && !!active && !active.invalid() && this.status(active.name()) !== 'unanswered'
        );
    }

    /**
     * Validates all available steps, focuses the first error, and returns `FormData` to the
     * caller only when the questionnaire is complete and valid.
     */
    submit(): boolean {
        if (this.disabled() || !this.total()) {
            return false;
        }
        const invalid = this.validateItems(this.enabledItems());
        if (invalid) {
            this.go(invalid, true);
            return false;
        }
        const form = this.nativeForm ? this.element : this.element.querySelector('form');
        if (!(form instanceof HTMLFormElement)) {
            return false;
        }
        const data = new FormData(form);
        for (const item of this.registeredItems()) {
            data.delete(item.name());
        }
        for (const item of this.enabledItems()) {
            const answer = this.answer(item.name());
            if (answer.skipped) {
                continue;
            }
            const selected = new Set(answer.choices);
            for (const choice of item.orderedChoices()) {
                if (!choice.disabled() && selected.has(choice.value())) {
                    data.append(item.name(), choice.value());
                }
            }
            if (item.hasSelectedInput()) {
                data.append(item.name(), answer.input);
            }
        }
        this.submitted.emit({ value: this.value(), formData: data });
        return true;
    }

    /**
     * Validates steps in display order and publishes all errors in one pass.
     * @param items Questions available for the current transition or full submission.
     * @returns The first invalid step to focus, if any.
     */
    private validateItems(
        items: readonly UiQuestionnaireItemDirective[],
    ): UiQuestionnaireItemDirective | undefined {
        const attempts = new Set(this.attempts());
        const errors = new Map(this.errors());
        let firstInvalid: UiQuestionnaireItemDirective | undefined;
        for (const item of items) {
            const name = item.name();
            attempts.add(name);
            const message = this.validationMessage(item);
            if (message === null) {
                errors.delete(name);
            } else {
                errors.set(name, message);
                firstInvalid ??= item;
            }
        }
        this.attempts.set(attempts);
        this.errors.set(errors);
        return firstInvalid;
    }

    /**
     * Checks required status, external errors, native constraints, and the form schema
     * together.
     * @returns An error message for the question, or `null` if the answer is valid.
     */
    private validationMessage(item: UiQuestionnaireItemDirective): string | null {
        const name = item.name();
        const status = this.status(name);
        if (status === 'skipped') {
            return null;
        }
        if (item.invalid()) {
            return this.translateUi('ui.questionnaire.invalid', $localize`:@@ui.questionnaire.invalid:Проверьте ответ на этот вопрос`, 'Check your answer');
        }
        if (status === 'unanswered') {
            return item.isRequired()
                ? this.translateUi('ui.questionnaire.required', $localize`:@@ui.questionnaire.required:Ответьте на обязательный вопрос`, 'Answer this required question')
                : this.translateUi('ui.questionnaire.empty', $localize`:@@ui.questionnaire.empty:Выберите ответ или пропустите вопрос`, 'Choose an answer or skip this question');
        }
        return (
            item.inputValidationMessage() ??
            this.validate()?.(name, this.answer(name), this.value()) ??
            null
        );
    }

    /**
     * Moves focus once `hidden` and `inert` are removed. A subsequent transition cancels the
     * pending focus change so focus never jumps between steps.
     */
    private go(item: UiQuestionnaireItemDirective | undefined, invalid = false): void {
        if (!item) {
            return;
        }
        this.item.set(item.name());
        this.focusRender?.destroy();
        this.focusRender = afterNextRender(
            () => {
                this.focusRender = null;
                const controls = item.controls();
                const target = invalid
                    ? (controls.find((control) => control.checked) ?? controls[0] ?? item.element)
                    : item.element;
                target.focus({ preventScroll: true });
            },
            { injector: this.injector },
        );
    }

    /**
     * Handles native submission without network navigation. The caller can still cancel the
     * action with `preventDefault`.
     */
    protected onSubmit(event: Event): void {
        if (event.defaultPrevented) {
            return;
        }
        event.preventDefault();
        this.submit();
    }

    /**
     * Restores answers and the initial step after the browser's default reset action. Checks
     * for cancellation and component destruction before writing.
     */
    protected onReset(event: Event): void {
        this.nativeReset.schedule(event, () => {
            this.value.set({ ...Object.fromEntries(this.defaults), ...this.initialValue });
            this.errors.set(new Map());
            this.attempts.set(new Set());
            this.item.set(this.initialItem);
            this.resetValue.emit(this.value());
        });
    }

    /**
     * Questionnaire shortcuts preserve text editing and native button behavior. Arrow keys move
     * between responses, letters and digits select choices, and Ctrl/Cmd+Enter validates the
     * step from any field. Let the native change carry a radio arrow that the browser
     * handled while loading the application.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || this.disabled()) {
            return;
        }
        const active = this.enabledItems()[this.current() - 1];
        if (!active) {
            return;
        }
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            preventUiDefault(event);
            this.next();
            return;
        }
        if (event.ctrlKey || event.metaKey) {
            return;
        }
        const target = event.target;
        const nativeInput = target instanceof HTMLInputElement ? target : null;
        if (isUiReplay(event) && nativeInput?.type === 'radio' && event.key.startsWith('Arrow')) {
            return;
        }
        const isText = !!nativeInput && nativeInput.type !== 'radio' && nativeInput.type !== 'checkbox';
        const isButton =
            target instanceof Element && !!target.closest('button, a, textarea, [contenteditable="true"]');
        if (isButton) {
            return;
        }
        if (event.key === 'Enter') {
            preventUiDefault(event);
            if (this.canAdvance()) {
                this.next();
            }
            return;
        }
        if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !(isText && nativeInput?.value)) {
            const controls = active.controls();
            const current = nativeInput ? controls.indexOf(nativeInput) : -1;
            const step = event.key === 'ArrowDown' ? 1 : -1;
            const index =
                current < 0
                    ? step > 0
                        ? 0
                        : controls.length - 1
                    : (current + step + controls.length) % controls.length;
            const next = controls[index];
            if (next) {
                preventUiDefault(event);
                next.focus({ preventScroll: true });
                if (next.type === 'radio') {
                    next.click();
                }
            }
            return;
        }
        if (isText) {
            return;
        }
        if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && nativeInput?.type !== 'radio') {
            preventUiDefault(event);
            const rtl =
                this.element.ownerDocument.defaultView?.getComputedStyle(this.element).direction === 'rtl';
            if (event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) {
                this.previous();
            } else if (this.canAdvance()) {
                this.next();
            }
            return;
        }
        const choice = active
            .choices()
            .find(
                (choice) =>
                    !choice.disabled() &&
                    active.shortcut(choice.value())?.toLowerCase() === event.key.toLowerCase(),
            );
        if (choice) {
            preventUiDefault(event);
            choice.input().focus({ preventScroll: true });
            choice.input().click();
        }
    }
}

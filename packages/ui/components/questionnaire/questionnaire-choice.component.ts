import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    booleanAttribute,
    computed,
    inject,
    input,
    model,
    viewChild,
} from '@angular/core';
import type { AfterViewInit, OnChanges, SimpleChanges } from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import { Check } from '@lucide/icons';
import { UI_QUESTIONNAIRE_CHOICE_ELEMENT, UI_QUESTIONNAIRE_ITEM } from './questionnaire.tokens';
import { UiQuestionnaireComponent } from './questionnaire.component';
import { cn } from '../../utils';

/**
 * Choice card with a native radio button or checkbox covering the entire clickable area. The
 * visible indicator is decorative. The input owns the accessible name, selection, and
 * `FormData` entry.
 */
@Component({
    selector: 'ui-questionnaire-choice',
    providers: [{ provide: UI_QUESTIONNAIRE_CHOICE_ELEMENT, useExisting: ElementRef }],
    imports: [UiDraftValueDirective, UiIconComponent],
    template: `
        <label
            [class]="choiceClass()"
            [attr.data-checked]="isChecked() ? '' : null"
            [attr.data-disabled]="isDisabled() ? '' : null"
            [attr.data-invalid]="item.isInvalid() ? '' : null"
            [attr.data-type]="item.multiple() ? 'checkbox' : 'radio'"
            data-slot="questionnaire-choice"
        >
            <input
                #control
                data-questionnaire-control
                data-slot="questionnaire-choice-input"
                class="absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0"
                [type]="item.multiple() ? 'checkbox' : 'radio'"
                [name]="item.name()"
                [value]="value()"
                [uiDraftValue]="isChecked()"
                [disabled]="isDisabled()"
                [attr.aria-invalid]="item.isInvalid() ? 'true' : null"
                [attr.aria-keyshortcuts]="item.shortcut(value())"
                (change)="onChange($event)"
            />
            <span aria-hidden="true" [class]="indicatorClass()">
                @if (isChecked()) {
                    @if (item.multiple()) {
                        <ui-icon [icon]="checkIcon" class="inline-flex leading-none [&>svg]:size-3!" />
                    } @else {
                        <span class="size-2 rounded-full bg-current"></span>
                    }
                }
            </span>
            <span
                data-slot="questionnaire-choice-label"
                class="flex min-w-0 flex-1 flex-col gap-0.5 leading-snug [overflow-wrap:anywhere]"
            >
                <ng-content />
            </span>
            @if (item.shortcut(value()); as shortcut) {
                <span
                    aria-hidden="true"
                    data-slot="questionnaire-choice-shortcut"
                    class="pointer-events-none ms-auto inline-flex size-5 shrink-0 items-center justify-center rounded-md border bg-background font-mono text-[10px] font-medium text-muted-foreground"
                >
                    {{ shortcut }}
                </span>
            }
        </label>
    `,
    host: { class: 'block min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnaireChoiceComponent implements AfterViewInit, OnChanges {
    protected readonly item = inject(UI_QUESTIONNAIRE_ITEM);
    private readonly root = inject(UiQuestionnaireComponent);
    private readonly destroyRef = inject(DestroyRef);
    private readonly control = viewChild.required<ElementRef<HTMLInputElement>>('control');
    protected readonly checkIcon = Check;
    readonly value = input.required<string>();
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly defaultChecked = input(false, { transform: booleanAttribute });
    readonly checked = model<boolean | undefined>(undefined);
    readonly className = input('', { alias: 'class' });
    protected readonly isDisabled = computed(
        () =>
            this.disabled() ||
            this.item.isDisabled() ||
            this.root
                .definition(this.item.name())
                ?.choices?.some((choice) => choice.value === this.value() && choice.disabled) === true,
    );
    protected readonly isChecked = computed(() => this.item.answer().choices.includes(this.value()));
    protected readonly choiceClass = computed(() =>
        cn(
            'group/questionnaire-choice relative flex min-h-11 min-w-0 cursor-pointer items-start gap-2.5 rounded-lg border border-input bg-transparent px-3 py-2.5 text-start text-sm outline-none select-none transition-colors hover:bg-muted/50 has-[>input:focus-visible]:border-ring has-[>input:focus-visible]:ring-3 has-[>input:focus-visible]:ring-ring/50 data-[invalid]:border-destructive data-[checked]:border-primary/40 data-[checked]:bg-muted data-[disabled]:pointer-events-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 dark:bg-input/20 dark:data-[checked]:bg-muted motion-reduce:transition-none',
            this.className(),
        ),
    );
    protected readonly indicatorClass = computed(() =>
        cn(
            'pointer-events-none mt-0.5 inline-flex size-4 shrink-0 items-center justify-center border border-input leading-none',
            this.item.multiple() ? 'rounded-[4px]' : 'rounded-full',
            this.isChecked() ? 'border-primary bg-primary text-primary-foreground' : 'dark:bg-input/30',
        ),
    );

    /**
     * An individual `checked` binding stays in sync with the shared model. New questionnaires
     * can use a single serializable `value` on the root instead.
     */
    ngOnChanges(changes: SimpleChanges): void {
        if (changes['checked'] && !changes['checked'].firstChange && this.checked() !== undefined) {
            this.item.select(this.value(), this.checked() === true);
        }
    }

    /**
     * Registers the native control once its template exists. Deferring the initial write leaves
     * the parent fieldset's previously checked bindings intact.
     */
    ngAfterViewInit(): void {
        const release = this.item.registerChoice({
            value: () => this.value(),
            disabled: () => this.isDisabled(),
            input: () => this.control().nativeElement,
        });
        this.destroyRef.onDestroy(release);
        queueMicrotask(() => {
            if (!this.destroyRef.destroyed && (this.checked() ?? this.defaultChecked())) {
                this.root.seed(this.item.name(), (current) => ({
                    ...current,
                    choices: this.item.multiple()
                        ? [...new Set([...current.choices, this.value()])]
                        : [this.value()],
                    inputSelected: this.item.multiple() && current.inputSelected,
                    skipped: false,
                }));
            }
        });
    }

    /**
     * Records the native selection and notifies the individual `checked` binding.
     */
    protected onChange(event: Event): void {
        if (!this.isDisabled() && event.target instanceof HTMLInputElement) {
            this.item.select(this.value(), event.target.checked);
            this.checked.set(event.target.checked);
        }
    }
}

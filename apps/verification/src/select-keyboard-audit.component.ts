import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    computed,
    signal,
} from '@angular/core';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectOption, UiSelectValue } from '@ui/components/select';

/**
 * Selects one native Tab boundary without hidden duplicate tab stops.
 */
type KeyboardAuditCase = 'editing' | 'excluded' | 'collapse' | 'override' | 'positive';

/**
 * Exercises Select keyboard navigation with data, projected content, and adjacent native controls.
 * Tests observe selection, open state, and focus through fields, models, Content, and DOM
 * attributes without accessing the internal registry.
 */
@Component({
    selector: 'verification-select-keyboard-audit',
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <main
            id="select-keyboard-audit"
            [attr.data-ready]="ready() ? 'ready' : 'pending'"
            class="grid max-w-2xl gap-8 p-6"
        >
            <h1>Итоговая клавиатура Select</h1>
            <section class="grid gap-3">
                <h2>Поиск и закрытый typeahead</h2>
                <label>
                    <input
                        id="keyboard-virtual"
                        type="checkbox"
                        [checked]="virtual()"
                        (change)="changeVirtual($event)"
                    />
                    Virtual
                </label>
                <label>
                    <input
                        id="keyboard-multiple"
                        type="checkbox"
                        [checked]="multiple()"
                        (change)="changeMultiple($event)"
                    />
                    Multiple
                </label>
                <ui-select
                    searchable
                    [virtualScroll]="virtual()"
                    [multiple]="multiple()"
                    [items]="options"
                    [(value)]="value"
                >
                    <ui-select-trigger id="keyboard-search-trigger" aria-label="Проверяемый Select">
                        <ui-select-value />
                    </ui-select-trigger>
                    <ui-select-content [alignItemWithTrigger]="false">
                        @if (!virtual()) {
                            @for (option of options; track option.value) {
                                <ui-select-item
                                    [value]="option.value"
                                    [disabled]="option.disabled === true"
                                >
                                    {{ option.label }}
                                </ui-select-item>
                            }
                        }
                    </ui-select-content>
                </ui-select>
                <span id="keyboard-value" role="status">{{ serializedValue() }}</span>
            </section>
            <section class="grid gap-3">
                <h2>Нативные остановки формы</h2>
                <label for="keyboard-case">Граница Tab</label>
                <select id="keyboard-case" (change)="changeCase($event)">
                    <option value="editing">Editing hosts</option>
                    <option value="excluded">Explicit negative tabindex</option>
                    <option value="collapse">Visibility collapse</option>
                    <option value="override">Visible child of hidden parent</option>
                    <option value="positive">Positive tabindex</option>
                </select>
                <div id="keyboard-navigation" [attr.data-case]="caseKind()" class="grid gap-3">
                    @if (caseKind() === 'editing') {
                        <div
                            id="keyboard-before"
                            contenteditable="true"
                            role="textbox"
                            aria-label="Редактор перед Select"
                            class="border p-2"
                        >
                            Before editor
                        </div>
                    } @else {
                        <button
                            id="keyboard-before"
                            type="button"
                            [attr.tabindex]="caseKind() === 'positive' ? 1 : 0"
                        >
                            Before
                        </button>
                    }
                    <ui-select virtualScroll [items]="options" [(value)]="navigationValue">
                        <ui-select-trigger
                            id="keyboard-navigation-trigger"
                            aria-label="Навигационный Select"
                        >
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content [alignItemWithTrigger]="false" />
                    </ui-select>
                    @switch (caseKind()) {
                        @case ('editing') {
                            <div
                                id="keyboard-target"
                                contenteditable="plaintext-only"
                                role="textbox"
                                aria-label="Редактор после Select"
                                class="border p-2"
                            >
                                After editor
                            </div>
                        }
                        @case ('excluded') {
                            <div
                                id="keyboard-target"
                                contenteditable="true"
                                tabindex="-1"
                                role="textbox"
                                aria-label="Только программный фокус"
                                class="border p-2"
                            >
                                Excluded editor
                            </div>
                        }
                        @case ('collapse') {
                            <button
                                id="keyboard-target"
                                type="button"
                                tabindex="0"
                                style="visibility: collapse"
                            >
                                Collapsed target
                            </button>
                        }
                        @case ('override') {
                            <div style="visibility: hidden">
                                <button
                                    id="keyboard-target"
                                    type="button"
                                    tabindex="0"
                                    style="visibility: visible"
                                >
                                    Visible target
                                </button>
                            </div>
                        }
                        @case ('positive') {
                            <div
                                id="keyboard-target"
                                contenteditable="true"
                                role="textbox"
                                aria-label="Редактор нулевого порядка"
                                class="border p-2"
                            >
                                Zero order editor
                            </div>
                        }
                    }
                    <button
                        id="keyboard-after"
                        type="button"
                        [attr.tabindex]="caseKind() === 'positive' ? 3 : 0"
                    >
                        After
                    </button>
                </div>
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectKeyboardAuditComponent {
    protected readonly ready = signal(false);
    protected readonly virtual = signal(true);
    protected readonly multiple = signal(false);
    protected readonly value = signal<UiSelectValue>('alpha');
    protected readonly navigationValue = signal<UiSelectValue>('alpha');
    protected readonly serializedValue = computed(() => JSON.stringify(this.value()));
    protected readonly caseKind = signal<KeyboardAuditCase>('editing');
    protected readonly options: readonly UiSelectOption[] = [
        { value: 'blocked', label: 'Alpha blocked', disabled: true },
        { value: 'alpha', label: 'Alpha available' },
        { value: 'zebra', label: 'Zebra available' },
    ];

    /**
     * Lets browser tests start after Angular’s initial render.
     */
    constructor() {
        afterNextRender(() => this.ready.set(true));
    }

    /**
     * Switches the public renderer while keeping the full data set.
     *
     * @param event Native change event from the Virtual checkbox.
     */
    protected changeVirtual(event: Event): void {
        if (event.target instanceof HTMLInputElement) this.virtual.set(event.target.checked);
    }

    /**
     * Aligns the model type with single or multiple selection mode.
     *
     * @param event Native change event from the Multiple checkbox.
     */
    protected changeMultiple(event: Event): void {
        if (!(event.target instanceof HTMLInputElement)) return;
        this.multiple.set(event.target.checked);
        this.value.set(event.target.checked ? [] : null);
    }

    /**
     * Selects a predefined set of neighbors without building arbitrary selectors.
     *
     * @param event Native select event from a fixed set of options.
     */
    protected changeCase(event: Event): void {
        if (!(event.target instanceof HTMLSelectElement)) return;
        const value = event.target.value;
        if (
            value === 'editing' ||
            value === 'excluded' ||
            value === 'collapse' ||
            value === 'override' ||
            value === 'positive'
        ) {
            this.caseKind.set(value);
        }
    }
}

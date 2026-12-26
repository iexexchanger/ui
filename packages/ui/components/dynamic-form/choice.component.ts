import { NgComponentOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    afterRenderEffect,
    computed,
    inject,
    input,
    untracked,
} from '@angular/core';
import { injectUiResource } from '../../core/behavior/resource';
import { injectUiText } from '../../utils/locale';
import { UiNativeSelectDirective } from '../native-select/native-select.directive';
import { UiInputDirective } from '../input/input.directive';
import { UiButtonComponent } from '../button/button.component';
import { UI_FORM_PICKERS, uiChoiceValues, validDate, type UiPickerContext } from './picker';
import { validChoices } from './schema';
import type { UiDynamicFieldContext, UiDynamicOption, UiFieldSource } from './dynamic-form.types';
import type { FormRow } from './form-state';

/**
 * Own one remote session per row so removal cancels its request without disturbing
 * siblings. Optional picker components can replace the native renderer after installation.
 * @internal
 */
@Component({
    selector: 'ui-dynamic-choice',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [NgComponentOutlet, UiNativeSelectDirective, UiInputDirective, UiButtonComponent],
    templateUrl: './choice.component.html',
    host: { class: 'block min-w-0' },
})
export class UiDynamicChoiceComponent {
    private readonly pickers = inject(UI_FORM_PICKERS, { optional: true });
    protected readonly text = injectUiText();
    /**
     * A stable repeat key owns the session even when the numeric index changes.
     */
    readonly row = input.required<Extract<FormRow, { kind: 'editor' }>>();
    /**
     * The form supplies a checked update callback and the label's target ID.
     */
    readonly context = input.required<UiDynamicFieldContext>();
    /**
     * Only registered loaders are callable by a remote schema.
     */
    readonly sources = input.required<Readonly<Record<string, UiFieldSource>>>();
    private readonly source = computed(() => {
        const field = this.row().field;
        return 'source' in field ? field.source : undefined;
    });
    private readonly requestKey = computed(() =>
        JSON.stringify([this.source(), this.row().inputs]),
    );
    private readonly loader = computed(() => {
        const name = this.source();
        return name ? this.sources()[name] : undefined;
    });
    protected readonly remote = injectUiResource<UiDynamicOption>({
        key: 'form-options',
        reloadOnScopeChange: true,
        loader: async ({ signal }) => {
            const loader = this.loader();
            if (!loader) throw new Error('Unknown option source.');
            const items = await loader(this.row().inputs, signal);
            if (!validChoices(items, 200)) throw new Error('Invalid option response.');
            return { items };
        },
    });
    protected readonly options = computed(() => {
        const field = this.row().field;
        if (this.source()) return this.remote.items();
        return 'options' in field ? (field.options ?? []) : [];
    });
    protected readonly chosen = computed(() => new Set(uiChoiceValues(this.row().value) ?? []));
    protected readonly dates = computed(() => this.row().value.split('/'));
    protected readonly custom = computed(() => this.pickers?.[this.row().field.type] ?? null);
    protected readonly picker = computed<UiPickerContext>(() => ({
        ...this.context(),
        field: this.row().field,
        options: this.options(),
        required: this.row().required,
        disabled: this.context().disabled || this.remote.loading(),
    }));
    protected readonly bindings = computed(() => ({ context: this.picker() }));

    /**
     * Trigger reads only after hydration and when the declared dependencies change.
     */
    constructor() {
        afterRenderEffect(() => {
            const key = this.requestKey();
            const name = this.source();
            this.loader();
            untracked(() => {
                if (name) void this.remote.search(key);
                else if (this.remote.status() !== 'idle') this.remote.cancel();
            });
        });
    }

    /**
     * Validate the current row against the loaded choices before forwarding it.
     */
    valid(): boolean {
        const { value, field, required } = this.row();
        if (field.type === 'date') return !value || validDate(value);
        if (field.type === 'date-range') {
            if (!value) return !required;
            const [from, to, ...extra] = this.dates();
            return !extra.length && validDate(from) && validDate(to) && from <= to;
        }
        if (!value) return !required;
        if (
            this.source() &&
            (this.remote.query() !== this.requestKey() || this.remote.status() !== 'ready')
        )
            return false;
        const values = field.type === 'multi-select' ? uiChoiceValues(value) : [value];
        const allowed = new Set(this.options().map((option) => option.value));
        return (
            values !== null &&
            (!required || values.length > 0) &&
            values.every((id) => allowed.has(id))
        );
    }

    /**
     * Native and custom multiple selections use the same stable wire representation.
     */
    protected select(element: HTMLSelectElement): void {
        const values = Array.from(element.selectedOptions, (option) => option.value);
        this.context().update(element.multiple ? JSON.stringify(values) : element.value);
    }

    /**
     * Keep partial ranges editable until validation. An empty pair clears the draft.
     */
    protected range(start: string, end: string): void {
        this.context().update(start || end ? start + '/' + end : '');
    }
}

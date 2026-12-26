import { ChangeDetectionStrategy, Component, computed, input, type Provider } from '@angular/core';
import { parseDate } from '@internationalized/date';
import type { UiCalendarSelection } from '../../components/calendar/calendar.types';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectContentComponent,
    UiSelectValueComponent,
} from '../../components/select';
import {
    UiComboboxComponent,
    UiComboboxInputComponent,
    UiComboboxListComponent,
    UiComboboxContentComponent,
} from '../../components/combobox';
import { UiDatePickerComponent } from '../../components/date-picker/date-picker.component';
import {
    UI_FORM_PICKERS,
    uiChoiceValues,
    type UiPickerContext,
} from '../../components/dynamic-form/picker';

/**
 * Use the same registered overlay and form controls as a hand-written form.
 * Keep picker state in the control across changes of presentation.
 */
@Component({
    selector: 'ui-form-list-editor',
    imports: [
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiSelectContentComponent,
        UiComboboxComponent,
        UiComboboxInputComponent,
        UiComboboxContentComponent,
        UiComboboxListComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @let editor = context();
        @if (editor.field.type === 'combobox') {
            <ui-combobox
                virtualScroll
                [items]="editor.options"
                [value]="selection()"
                (valueChange)="commit($event)"
                [required]="editor.required"
                [name]="editor.name"
                [disabled]="editor.disabled"
                [invalid]="!!editor.errorId"
            >
                <ui-combobox-input
                    [id]="editor.id"
                    [aria-label]="editor.field.label"
                    [aria-describedby]="editor.errorId"
                />
                <ui-combobox-content [panelLabel]="editor.field.label">
                    <ui-combobox-list />
                </ui-combobox-content>
            </ui-combobox>
        } @else {
            <ui-select
                virtualScroll
                [items]="editor.options"
                [value]="selection()"
                [multiple]="editor.field.type === 'multi-select'"
                [name]="editor.name"
                (valueChange)="commit($event)"
                [required]="editor.required"
                [disabled]="editor.disabled"
                [invalid]="!!editor.errorId"
            >
                <ui-select-trigger
                    class="w-full"
                    [id]="editor.id"
                    [aria-label]="editor.field.label"
                    [aria-describedby]="editor.errorId"
                >
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [panelLabel]="editor.field.label" />
            </ui-select>
        }
    `,
})
class UiFormListEditorComponent {
    /**
     * The current draft and native field identity come from the parent row.
     */
    readonly context = input.required<UiPickerContext>();
    protected readonly selection = computed(() => {
        const editor = this.context();
        if (editor.field.type === 'multi-select') return uiChoiceValues(editor.$implicit) ?? [];
        return editor.$implicit || null;
    });

    /**
     * Preserve the scalar wire format for single choices and serialize IDs only.
     */
    protected commit(value: string | string[] | null): void {
        this.context().update(Array.isArray(value) ? JSON.stringify(value) : (value ?? ''));
    }
}

/**
 * Use calendar dates without converting to local midnight or shifting the selected day.
 */
@Component({
    selector: 'ui-form-date-editor',
    imports: [UiDatePickerComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @let editor = context();
        <ui-date-picker
            [mode]="range() ? 'range' : 'single'"
            [id]="editor.id"
            [aria-label]="editor.field.label"
            [aria-describedby]="editor.errorId"
            [disabled]="editor.disabled"
            [invalid]="!!editor.errorId"
            [required]="editor.required"
            [value]="selection()"
            (valueChange)="commit($event)"
        />
        <input
            type="hidden"
            [name]="editor.name"
            [value]="editor.$implicit"
            [disabled]="editor.disabled"
        />
    `,
})
class UiFormDateEditorComponent {
    /**
     * The schema owns required state, validation and the serialized value.
     */
    readonly context = input.required<UiPickerContext>();
    protected readonly range = computed(() => this.context().field.type === 'date-range');
    protected readonly selection = computed<UiCalendarSelection>(() => {
        const [first, last] = this.context().$implicit.split('/');
        try {
            const start = first ? parseDate(first) : null;
            return this.range() ? { start, end: last ? parseDate(last) : null } : start;
        } catch {
            return null;
        }
    });

    /**
     * Keep a partially selected range visible while the second date is pending.
     */
    protected commit(value: UiCalendarSelection): void {
        if (!value || Array.isArray(value)) this.context().update('');
        else if ('start' in value)
            this.context().update(
                value.start ? value.start.toString() + '/' + (value.end?.toString() ?? '') : '',
            );
        else this.context().update(value.toString());
    }
}

/**
 * Install only in a form subtree that needs iEX UI pickers. Configure the presentation
 * independently with provideUiAdaptiveControls. Native controls remain the default.
 * @example provideUiFormEditors()
 */
export function provideUiFormEditors(): Provider {
    return {
        provide: UI_FORM_PICKERS,
        useValue: {
            select: UiFormListEditorComponent,
            combobox: UiFormListEditorComponent,
            'multi-select': UiFormListEditorComponent,
            date: UiFormDateEditorComponent,
            'date-range': UiFormDateEditorComponent,
        },
    };
}

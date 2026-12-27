import { ChangeDetectionStrategy, Component, computed, input, viewChild } from '@angular/core';
import { parseDate } from '@internationalized/date';
import type { UiCalendarSelection } from '../../../components/calendar/calendar.types';
import { UiDatePickerComponent } from '../../../components/date-picker/date-picker.component';
import type { UiDeferredPicker, UiPickerContext } from '../../../components/dynamic-form/picker';

/**
 * Use calendar dates without converting to local midnight or shifting the selected day.
 * @internal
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
export class UiFormDateEditorComponent implements UiDeferredPicker {
    private readonly control = viewChild.required(UiDatePickerComponent);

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

    /**
     * Continue the user's original action once the deferred control is ready.
     */
    activate(): void {
        this.control().open.set(true);
    }
}

import { ChangeDetectionStrategy, Component, input, viewChild } from '@angular/core';
import {
    UiComboboxComponent,
    UiComboboxInputComponent,
    UiComboboxListComponent,
    UiComboboxContentComponent,
} from '../../../components/combobox';
import type { UiDeferredPicker, UiPickerContext } from '../../../components/dynamic-form/picker';

/**
 * Bind Combobox for searchable choices to the schema's text draft.
 * Preserve the original label target when the overlay changes presentation.
 * @internal
 */
@Component({
    selector: 'ui-form-combobox-editor',
    imports: [
        UiComboboxComponent,
        UiComboboxInputComponent,
        UiComboboxListComponent,
        UiComboboxContentComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @let editor = context();
        <ui-combobox
            virtualScroll
            [items]="editor.options"
            [value]="editor.$implicit || null"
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
    `,
})
export class UiFormComboboxEditorComponent implements UiDeferredPicker {
    private readonly control = viewChild.required(UiComboboxComponent);

    /**
     * The current draft and native field identity come from the parent row.
     */
    readonly context = input.required<UiPickerContext>();

    /**
     * This combobox accepts a single option. Ignore unsupported multiple selections.
     */
    protected commit(value: string | string[] | null): void {
        if (!Array.isArray(value)) this.context().update(value ?? '');
    }

    /**
     * Continue the user's original action once the deferred control is ready.
     */
    activate(): void {
        this.control().focusTrigger();
        this.control().openCombobox({ focus: 'input' });
    }
}

import { ChangeDetectionStrategy, Component, computed, input, viewChild } from '@angular/core';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectContentComponent,
    UiSelectValueComponent,
} from '../../../components/select';
import {
    uiChoiceValues,
    type UiDeferredPicker,
    type UiPickerContext,
} from '../../../components/dynamic-form/picker';

/**
 * Bind Select for single and multiple choices to the schema's text draft.
 * Preserve the original label target when the overlay changes presentation.
 * @internal
 */
@Component({
    selector: 'ui-form-select-editor',
    imports: [
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectContentComponent,
        UiSelectValueComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @let editor = context();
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
    `,
})
export class UiFormSelectEditorComponent implements UiDeferredPicker {
    private readonly control = viewChild.required(UiSelectComponent);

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
     * Store just the selected IDs in the parent row.
     */
    protected commit(value: string | string[] | null): void {
        this.context().update(Array.isArray(value) ? JSON.stringify(value) : (value ?? ''));
    }

    /**
     * Continue the user's original action once the deferred control is ready.
     */
    activate(): void {
        this.control().focus({ preventScroll: true });
        this.control().openMenu();
    }
}

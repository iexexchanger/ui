import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiDynamicFormComponent,
    type UiDynamicField,
    type UiDynamicValue,
} from '@ui/components/dynamic-form';
import { provideUiSelectEditor } from '@ui/integrations/form-editors/select';

/**
 * The account picker uses the same Select as the dependent fields example. Conditional
 * fields retain their draft and only visible fields enter the submitted snapshot.
 */
@Component({
    selector: 'iex-dynamic-form-preview',
    imports: [UiDynamicFormComponent],
    providers: [provideUiSelectEditor()],
    templateUrl: './dynamic-form-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DynamicFormPreviewComponent {
    protected readonly draft = signal<UiDynamicValue>({});
    protected readonly saved = signal(false);
    protected readonly fields: readonly UiDynamicField[] = [
        { type: 'text', name: 'name', label: 'Name', required: true },
        {
            type: 'select',
            name: 'kind',
            label: 'Account',
            required: true,
            options: [
                { label: 'Personal', value: 'personal' },
                { label: 'Company', value: 'company' },
            ],
        },
        {
            type: 'text',
            name: 'company',
            label: 'Company name',
            required: true,
            when: { field: 'kind', equals: 'company' },
        },
        { type: 'decimal', name: 'amount', label: 'Budget', scale: 2 },
    ];
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiDynamicFormComponent,
    type UiDynamicField,
    type UiDynamicValue,
} from '@ui/components/dynamic-form';

/**
 * The draft keeps exact decimal text. The submitted snapshot contains only visible fields.
 */
@Component({
    selector: 'iex-dynamic-form-preview',
    imports: [UiDynamicFormComponent],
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

import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import { UiIdGenerator } from '@ui/utils/id-generator';
import type { CreateDesign } from '../create-design';
import { SampleIconComponent } from './sample-icon.component';

/**
 * Demonstrates choosing who can use a folder link. The indicator and group share one local
 * value. A selection neither publishes the link nor changes file permissions or builder
 * settings.
 */
@Component({
    selector: 'iex-sample-access',
    imports: [
        SampleIconComponent,
        UiBadgeComponent,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
    ],
    templateUrl: './sample-access.component.html',
    styleUrl: './sample-access.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SampleAccessComponent {
    readonly design = input.required<CreateDesign>();

    protected readonly descriptionId = inject(UiIdGenerator).getId('sample-access-');
    protected readonly options = [
        { label: 'Only me', status: 'Private', description: 'Link sharing is off.' },
        { label: 'Workspace', status: 'Members', description: 'Your team can view.' },
        { label: 'Anyone with link', status: 'Public', description: 'No sign-in required.' },
    ] as const;
    protected readonly access = signal<string | null>(this.options[0].status);
}

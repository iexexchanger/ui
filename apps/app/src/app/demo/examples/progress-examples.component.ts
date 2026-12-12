import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiProgressComponent } from '@ui/components/progress';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Progress examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-progress-detailed-examples',
    imports: [ExampleCardComponent, UiProgressComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Progress"
            description="Show how much work is done, how much is buffered, or that a task is still running."
            packageName="@ui/components/progress"
        >
            <ui-progress label="Build progress" [value]="64" showValue />
            <ui-progress
                label="Upload buffer"
                [value]="38"
                [bufferValue]="78"
                tone="info"
                showValue
            />
            <ui-progress label="Waiting" tone="warning" />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressDetailedExamplesComponent {}

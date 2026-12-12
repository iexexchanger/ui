import { AlertDialogExamplesComponent } from '../../pages/alert-dialog-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Alert Dialog examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-alert-dialog-detailed-examples',
    imports: [ExampleCardComponent, AlertDialogExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="alert-dialog-examples"
            class="xl:col-span-2"
            title="Alert Dialog"
            description="Confirm a deletion or keep the dialog open while settings are saved."
            packageName="@ui/components/alert-dialog"
        >
            <iex-alert-dialog-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertDialogDetailedExamplesComponent {}

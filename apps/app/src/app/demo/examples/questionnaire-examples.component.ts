import { QuestionnaireExamplesComponent } from '../../pages/questionnaire-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Questionnaire examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-questionnaire-detailed-examples',
    imports: [ExampleCardComponent, QuestionnaireExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="questionnaire-examples"
            class="example-card-host--wide"
            title="Questionnaire"
            description="Answer a project questionnaire, skip optional steps, or resume with saved answers."
            packageName="@ui/components/questionnaire"
        >
            <iex-questionnaire-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionnaireDetailedExamplesComponent {}

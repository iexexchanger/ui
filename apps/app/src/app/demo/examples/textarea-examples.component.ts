import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiTextareaDirective } from '@ui/components/textarea';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Textarea examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-textarea-detailed-examples',
    imports: [ExampleCardComponent, UiTextareaDirective],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Textarea"
            description="Add lines to a comment and watch the field grow from three to six rows."
            packageName="@ui/components/textarea"
        >
            <textarea
                uiTextarea
                autosize
                [autosizeMinRows]="3"
                [autosizeMaxRows]="6"
                placeholder="Internal comment"
                aria-label="Internal comment"
            >
Manual verification finished.</textarea>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextareaDetailedExamplesComponent {}

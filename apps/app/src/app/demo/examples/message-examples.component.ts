import { MessageExamplesComponent } from '../../pages/message-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Message examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-message-detailed-examples',
    imports: [ExampleCardComponent, MessageExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="message-examples"
            class="example-card-host--wide"
            title="Message"
            description="Reply to a message, add a reaction, or select an attachment in a team conversation."
            packageName="@ui/components/message"
        >
            <iex-message-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageDetailedExamplesComponent {}

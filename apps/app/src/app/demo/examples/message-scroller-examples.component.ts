import { MessageScrollerExamplesComponent } from '../../pages/message-scroller-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Message Scroller examples and their local state. The component page loads this
 * module independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-message-scroller-detailed-examples',
    imports: [ExampleCardComponent, MessageScrollerExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="message-scroller-examples"
            class="example-card-host--wide"
            title="Message Scroller"
            description="Follow a streaming reply or load earlier messages without losing your place."
            packageName="@ui/components/message-scroller"
        >
            <iex-message-scroller-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageScrollerDetailedExamplesComponent {}

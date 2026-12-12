import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { BadgeExamplesComponent } from '../../pages/badge-examples.component';

/**
 * Owns the Badge examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-badge-detailed-examples',
    imports: [ExampleCardComponent, BadgeExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="badge-examples"
            class="example-card-host--wide"
            title="Badge"
            description="Compare status badges with icons, links, loading indicators, and custom colors."
            packageName="@ui/components/badge"
        >
            <iex-badge-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BadgeDetailedExamplesComponent {}

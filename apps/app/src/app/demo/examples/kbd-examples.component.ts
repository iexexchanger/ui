import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiKbdComponent, UiKbdGroupComponent } from '@ui/components/kbd';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the KBD examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-kbd-detailed-examples',
    imports: [ExampleCardComponent, UiKbdGroupComponent, UiKbdComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Kbd"
            description="Show keyboard shortcuts like ⌘ K and Shift + Enter with a separate label for each key."
            packageName="@ui/components/kbd"
        >
            <ui-kbd-group>
                <ui-kbd>⌘</ui-kbd>
                <ui-kbd>K</ui-kbd>
            </ui-kbd-group>
            <ui-kbd-group>
                <ui-kbd>Shift</ui-kbd>
                <ui-kbd>Enter</ui-kbd>
            </ui-kbd-group>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KbdDetailedExamplesComponent {}

import { DropdownMenuExamplesComponent } from '../../pages/dropdown-menu-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Dropdown Menu examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-dropdown-menu-detailed-examples',
    imports: [ExampleCardComponent, DropdownMenuExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="dropdown-menu-examples"
            class="xl:col-span-2"
            title="Dropdown Menu"
            description="Toggle menu items, explore nested submenus, or type to jump to an action."
            packageName="@ui/components/dropdown-menu"
        >
            <iex-dropdown-menu-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DropdownMenuDetailedExamplesComponent {}

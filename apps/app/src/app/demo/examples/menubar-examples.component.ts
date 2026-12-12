import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiDropdownMenuCheckboxItemComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuSeparatorComponent,
} from '@ui/components/dropdown-menu';
import { UiMenubarComponent, UiMenubarMenuComponent } from '@ui/components/menubar';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Demonstrates top-level menu navigation, regular actions, and an independent checkbox.
 */
@Component({
    selector: 'iex-menubar-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiMenubarComponent,
        UiMenubarMenuComponent,
        UiDropdownMenuCheckboxItemComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuSeparatorComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Menubar"
            description="Move between command menus with the arrow keys and type to find a section."
            packageName="@ui/components/menubar"
        >
            <ui-menubar ariaLabel="Document editor">
                <ui-menubar-menu label="File">
                    <ui-dropdown-menu-item (selected)="action.set('New document')">
                        New document
                    </ui-dropdown-menu-item>
                    <ui-dropdown-menu-item (selected)="action.set('Save')">
                        Save
                    </ui-dropdown-menu-item>
                    <ui-dropdown-menu-separator />
                    <ui-dropdown-menu-item disabled>Print</ui-dropdown-menu-item>
                </ui-menubar-menu>
                <ui-menubar-menu label="Edit">
                    <ui-dropdown-menu-item (selected)="action.set('Undo')">
                        Undo
                    </ui-dropdown-menu-item>
                    <ui-dropdown-menu-item (selected)="action.set('Redo')">
                        Redo
                    </ui-dropdown-menu-item>
                </ui-menubar-menu>
                <ui-menubar-menu label="View">
                    <ui-dropdown-menu-checkbox-item [(checked)]="statusVisible">
                        Status bar
                    </ui-dropdown-menu-checkbox-item>
                </ui-menubar-menu>
            </ui-menubar>
            @if (statusVisible()) {
                <p role="status" class="mt-3 text-sm text-muted-foreground">
                    Selected action: {{ action() }}
                </p>
            }
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenubarDetailedExamplesComponent {
    protected readonly action = signal('None');
    protected readonly statusVisible = signal(true);
}

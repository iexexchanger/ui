import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiItemActionsComponent,
    UiItemComponent,
    UiItemContentComponent,
    UiItemDescriptionComponent,
    UiItemFooterComponent,
    UiItemGroupComponent,
    UiItemHeaderComponent,
    UiItemMediaComponent,
    UiItemSeparatorComponent,
    UiItemTitleComponent,
} from '@ui/components/item';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Item examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-item-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiItemGroupComponent,
        UiItemComponent,
        UiItemMediaComponent,
        UiItemContentComponent,
        UiItemHeaderComponent,
        UiItemTitleComponent,
        UiItemDescriptionComponent,
        UiItemFooterComponent,
        UiBadgeComponent,
        UiItemActionsComponent,
        UiButtonComponent,
        UiItemSeparatorComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Item"
            description="Pair an order summary with a status badge and action, or make the entire row a button."
            packageName="@ui/components/item"
        >
            <ui-item-group>
                <ui-item>
                    <ui-item-media>
                        <span
                            class="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground"
                        >
                            A
                        </span>
                    </ui-item-media>
                    <ui-item-content>
                        <ui-item-header>
                            <ui-item-title>Admin order</ui-item-title>
                            <ui-item-description>Created 2 minutes ago</ui-item-description>
                        </ui-item-header>
                        <ui-item-footer>
                            <ui-badge variant="outline">Pending</ui-badge>
                        </ui-item-footer>
                    </ui-item-content>
                    <ui-item-actions>
                        <button uiButton size="sm" variant="outline">Open</button>
                    </ui-item-actions>
                </ui-item>
                <ui-item-separator />
                <button uiItem>
                    <ui-item-content>
                        <ui-item-title>Clickable item</ui-item-title>
                        <ui-item-description>Button host variant</ui-item-description>
                    </ui-item-content>
                </button>
            </ui-item-group>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemDetailedExamplesComponent {}

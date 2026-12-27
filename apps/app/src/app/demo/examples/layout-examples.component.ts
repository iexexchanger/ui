import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiClusterComponent,
    UiContainerComponent,
    UiFilterBarComponent,
    UiFlexComponent,
    UiGridComponent,
    UiPageComponent,
    UiPageContentComponent,
    UiPageFooterComponent,
    UiPageHeaderComponent,
    UiSectionComponent,
    UiSlotDirective,
    UiSplitComponent,
    UiStackComponent,
    UiSurfaceComponent,
} from '@ui/components/layout';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Demonstrates a compact review queue and a two-pane summary built from flow primitives.
 */
@Component({
    selector: 'iex-layout-detailed-examples',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    imports: [
        ExampleCardComponent,
        UiButtonComponent,
        UiClusterComponent,
        UiContainerComponent,
        UiFilterBarComponent,
        UiFlexComponent,
        UiGridComponent,
        UiPageComponent,
        UiPageContentComponent,
        UiPageFooterComponent,
        UiPageHeaderComponent,
        UiSectionComponent,
        UiSlotDirective,
        UiSplitComponent,
        UiStackComponent,
        UiSurfaceComponent,
    ],
    template: `
        <iex-example-card
            title="Layout"
            description="Filter the review queue or resize the page to see the grid adapt to its available width."
            packageName="@ui/components/layout"
        >
            <ui-container>
                <ui-page [empty]="!matches().length">
                    <ui-page-header>
                        <h3 class="text-lg font-medium">Review queue</h3>
                    </ui-page-header>
                    <ui-filter-bar aria-label="Review status" gap="sm">
                        @for (status of statuses; track status) {
                            <button
                                type="button"
                                uiButton
                                [variant]="status === selected() ? 'default' : 'outline'"
                                [attr.aria-pressed]="status === selected()"
                                (click)="selected.set(status)"
                            >
                                {{ status }}
                            </button>
                        }
                    </ui-filter-bar>
                    <ui-page-content>
                        <ui-grid [columns]="3">
                            @for (item of matches(); track item.title) {
                                <ui-surface gap="sm">
                                    <h4 class="font-medium">{{ item.title }}</h4>
                                    <p class="text-muted-foreground">{{ item.status }}</p>
                                </ui-surface>
                            }
                        </ui-grid>
                    </ui-page-content>
                    <ng-template uiSlot="empty">
                        <p>No archived documents.</p>
                    </ng-template>
                    <ui-page-footer>
                        <output class="text-muted-foreground">
                            Showing {{ matches().length }} of {{ items.length }} documents
                        </output>
                    </ui-page-footer>
                </ui-page>
            </ui-container>
        </iex-example-card>

        <iex-example-card
            title="Workspace summary"
            description="Two panes stack when there is no longer room for both."
            packageName="@ui/components/layout"
        >
            <ui-split class="w-full">
                <ui-section aria-label="Team">
                    <ui-stack gap="sm">
                        <h3 class="font-medium">Core team</h3>
                        <ui-cluster gap="sm">
                            <span>Design</span>
                            <span>Engineering</span>
                            <span>Support</span>
                        </ui-cluster>
                    </ui-stack>
                </ui-section>
                <ui-surface>
                    <ui-flex justify="space-between" align="center">
                        <span>Seats used</span>
                        <strong>8 of 12</strong>
                    </ui-flex>
                </ui-surface>
            </ui-split>
        </iex-example-card>
    `,
})
export class LayoutDetailedExamplesComponent {
    protected readonly statuses = ['All', 'Draft', 'In review', 'Archived'];
    protected readonly selected = signal('All');
    protected readonly items = [
        { title: 'Release notes', status: 'In review' },
        { title: 'Getting started', status: 'Draft' },
        { title: 'Style guide', status: 'Draft' },
    ];
    protected readonly matches = computed(() => {
        const status = this.selected();
        return this.items.filter((item) => status === 'All' || item.status === status);
    });
}

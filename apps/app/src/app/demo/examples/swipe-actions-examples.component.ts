import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiSwipeActionsComponent } from '@ui/components/swipe-actions';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Reveal row commands with a swipe or use the visible action button.
 */
@Component({
    selector: 'iex-swipe-actions-detailed-examples',
    imports: [ExampleCardComponent, UiSwipeActionsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Swipe Actions"
            packageName="@ui/components/swipe-actions"
            description="Reveal row commands with a swipe or use the visible action button."
        >
            <div class="grid w-full min-w-0 grid-cols-1 gap-3">
                <ui-swipe-actions [actions]="actions" (invoked)="last.set($event)">
                    Project notes
                </ui-swipe-actions>
                <output class="text-sm text-muted-foreground">{{ last() }}</output>
            </div>
        </iex-example-card>
    `,
})
export class SwipeActionsDetailedExamplesComponent {
    protected readonly actions = [
        { id: 'Pinned', label: 'Pin' },
        { id: 'Archived', label: 'Archive' },
    ];
    protected readonly last = signal('');
}

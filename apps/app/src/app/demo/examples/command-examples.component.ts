import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandListComponent,
    UiCommandItemComponent,
    UiCommandEmptyComponent,
    UiCommandGroupComponent,
} from '@ui/components/command';
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Command examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-command-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiButtonComponent,
        UiCommandComponent,
        UiCommandInputComponent,
        UiCommandListComponent,
        UiCommandEmptyComponent,
        UiCommandGroupComponent,
        UiCommandItemComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Command"
            description="Filter commands as you type, move with the arrow keys, and press Enter to choose one."
            packageName="@ui/components/command"
        >
            <ui-command class="rounded-xl border border-border">
                <ui-command-input placeholder="Search commands" />
                <ui-command-list>
                    <ui-command-empty>Command not found</ui-command-empty>
                    <ui-command-group heading="Navigation">
                        <ui-command-item value="Open settings" (selected)="commandResult = $event">
                            Open settings
                        </ui-command-item>
                        <ui-command-item
                            value="Show transactions"
                            (selected)="commandResult = $event"
                        >
                            Show transactions
                        </ui-command-item>
                        <ui-command-item value="Delete archive" disabled>
                            Delete archive
                        </ui-command-item>
                    </ui-command-group>
                </ui-command-list>
            </ui-command>
            <p role="status">{{ commandResult || 'Choose a command' }}</p>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Virtual list</h3>
                <p class="text-sm text-muted-foreground">
                    Jump to the last action with End, or search by name or alias.
                </p>
                @if (showCommands()) {
                    <ui-command
                        virtualScroll
                        [items]="commands()"
                        (selected)="chosen.set($event)"
                        class="h-auto rounded-xl border border-border"
                    >
                        <ui-command-input aria-label="Virtual command search" />
                        <ui-command-list>
                            <ui-command-empty>No actions found</ui-command-empty>
                        </ui-command-list>
                    </ui-command>
                    <p role="status" data-testid="virtual-command-result">{{ chosen() }}</p>
                } @else {
                    <button
                        uiButton
                        type="button"
                        variant="outline"
                        (click)="showCommands.set(true)"
                    >
                        Try 5000 command options
                    </button>
                }
            </section>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandDetailedExamplesComponent {
    protected readonly showCommands = signal(false);
    protected readonly chosen = signal('Choose an action');
    /**
     * Only the open example pays the cost of creating the data. Search matches hidden keywords
     * across the entire list.
     */
    protected readonly commands = computed(() =>
        Array.from({ length: 5000 }, (_, index) => ({
            value: 'action-' + index,
            label: 'Action ' + index,
            keywords: ['alias-' + index],
            disabled: index === 4998,
        })),
    );

    /** Latest action selected in the interactive Command example. */
    protected commandResult: string = '';
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiAppShellComponent, UiMobileHeaderComponent } from '@ui/components/app-shell';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Move one set of destinations from a bottom bar to a rail or a full sidebar.
 */
@Component({
    selector: 'iex-app-shell-detailed-examples',
    imports: [ExampleCardComponent, UiAppShellComponent, UiMobileHeaderComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="App Shell"
            packageName="@ui/components/app-shell"
            description="Move one set of destinations from a bottom bar to a rail or a full sidebar."
        >
            <div class="grid w-full min-w-0 grid-cols-1 gap-3">
                <ui-app-shell [items]="pages" [(active)]="page">
                    <ui-mobile-header>Workspace</ui-mobile-header>
                    <p class="p-4">{{ page() }}</p>
                </ui-app-shell>
            </div>
        </iex-example-card>
    `,
})
export class AppShellDetailedExamplesComponent {
    protected readonly pages = [
        { id: 'Overview', label: 'Overview', shortLabel: 'Home' },
        { id: 'Reports', label: 'Reports' },
        { id: 'Activity', label: 'Activity' },
    ];
    protected readonly page = signal<string | null>('Overview');
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiSidebarComponent, UiSidebarLinkComponent } from '@ui/components/sidebar';

/**
 * Exercises navigation in one mobile panel after hydration. Changing only URL parameters preserves
 * the route component, so closing the panel cannot be mistaken for route teardown.
 */
@Component({
    selector: 'fixture-sidebar-navigation',
    imports: [RouterLink, UiSidebarComponent, UiSidebarLinkComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-sidebar ariaLabel="Разделы" openLabel="Открыть разделы">
            <a uiSidebarLink routerLink="/sidebar-navigation" [queryParams]="{ view: 'list' }">
                <span>Список</span>
            </a>
            <a uiSidebarLink routerLink="/sidebar-navigation" [queryParams]="{ view: 'archive' }">
                Архив
            </a>
        </ui-sidebar>
    `,
})
export class SidebarNavigationFixtureComponent {}

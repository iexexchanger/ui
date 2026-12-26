import { UiHostSurfaceDirective } from '@ui/integrations/mobile-host';
import {
    UiAppShellComponent,
    UiActionBarComponent,
    UiMobileHeaderComponent,
} from '@ui/components/app-shell';
import { UiMasterDetailComponent } from '@ui/components/master-detail';
import {
    UiTabsComponent,
    UiTabsListComponent,
    UiTabsTriggerComponent,
    UiTabsContentComponent,
} from '@ui/components/tabs';
import { UiPaginationComponent } from '@ui/components/pagination';
import { UiMediaGalleryComponent } from '@ui/components/media-gallery';
import { UiConnectivityBannerComponent } from '@ui/components/connectivity';
import { UiWheelPickerComponent } from '@ui/components/wheel-picker';
import { UiOnboardingComponent } from '@ui/components/onboarding';
import { UiSwipeActionsComponent } from '@ui/components/swipe-actions';
import { UiPullToRefreshComponent } from '@ui/components/pull-to-refresh';
import { UiSearchBarComponent } from '@ui/components/search-bar';
import { UiActionSheetComponent, UiFilterSheetComponent } from '@ui/components/drawer';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiDataTableComponent, type UiDataTableColumn } from '@ui/components/data-table';
import { UiAdaptiveFormComponent, UiFormStepComponent } from '@ui/components/form';

/**
 * Exercises responsive controls without showcase styles or application data providers.
 */
@Component({
    selector: 'iex-mobile-workspace',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        UiHostSurfaceDirective,
        UiMediaGalleryComponent,
        UiConnectivityBannerComponent,
        UiWheelPickerComponent,
        UiOnboardingComponent,
        UiSwipeActionsComponent,
        UiPullToRefreshComponent,
        UiSearchBarComponent,
        UiActionSheetComponent,
        UiFilterSheetComponent,
        UiTabsComponent,
        UiTabsListComponent,
        UiTabsTriggerComponent,
        UiTabsContentComponent,
        UiPaginationComponent,
        UiAppShellComponent,
        UiActionBarComponent,
        UiMobileHeaderComponent,
        UiMasterDetailComponent,
        UiDataTableComponent,
        UiAdaptiveFormComponent,
        UiFormStepComponent,
    ],
    styles: `
        :host {
            display: block;
            max-inline-size: 100%;
            padding: 0.75rem;
        }
        main {
            max-width: none;
            display: grid;
            gap: 1rem;
            grid-template-columns: minmax(0, 1fr);
        }
        label,
        input {
            display: block;
            max-inline-size: 100%;
        }
        input,
        button {
            padding: 0.5rem;
            border: 1px solid var(--border);
            border-radius: 0.5rem;
        }
    `,
    template: `
        <main uiHostSurface #surface="uiHostSurface">
            <span>Host theme</span><output id="host-theme">{{surface.state().theme}}</output>
            <h1>Mobile workspace</h1>
            <ui-data-table
                [columns]="columns"
                [rows]="rows"
                [rowKey]="key"
                selectionMode="multiple"
                [configurable]="false"
                [columnFilters]="true"
                summaryLabel="Record summary"
            />
            <form uiAdaptiveForm (submit)="submit($event)">
                <ui-form-step heading="Edit address">
                    <label>
                        Street
                        <input name="street" autocomplete="street-address" required />
                    </label>
                    <label>
                        City
                        <input name="city" autocomplete="address-level2" required />
                    </label>
                </ui-form-step>
                <ui-form-step heading="Review address">
                    <label>
                        Postal code
                        <input name="postal" autocomplete="postal-code" inputmode="numeric" />
                    </label>
                </ui-form-step>
                <button type="submit" uiFormActions>Save address</button>
            </form>
            <output id="saved-address">{{ address() }}</output>
            <ui-app-shell [items]="destinations" [(active)]="active">
                <ui-mobile-header>Workspace navigation</ui-mobile-header>
                <output id="active">{{ active() }}</output>
                <ui-master-detail [(detailOpen)]="detail">
                    <div uiMasterList>
                        <button type="button" (click)="detail.set(true)">Open record</button>
                    </div>
                    <label>
                        Record note
                        <input />
                    </label>
                </ui-master-detail>
                <div style="max-width:220px">
                    <ui-action-bar [actions]="commands" (invoked)="active.set($event)" />
                </div>
            </ui-app-shell>
            <ui-tabs defaultValue="profile" class="w-full">
                <ui-tabs-list>
                    <button uiTabsTrigger value="profile">Profile</button>
                    <button uiTabsTrigger value="security">Security</button>
                    <button uiTabsTrigger value="alerts">Alerts</button>
                    <button uiTabsTrigger value="settings">Settings</button>
                </ui-tabs-list>
                <ui-tabs-content value="profile">User profile</ui-tabs-content>
                <ui-tabs-content value="security">Security options</ui-tabs-content>
                <ui-tabs-content value="alerts">Alert options</ui-tabs-content>
                <ui-tabs-content value="settings">Settings options</ui-tabs-content>
            </ui-tabs>
            <ui-pagination #pages compactMode="more" [total]="40">
                <button type="button" (click)="pages.goToNext()">Next page</button>
            </ui-pagination>
            <output id="current-page">{{ pages.currentPage() }}</output>
            <ui-media-gallery [images]="images" />
            <ui-connectivity-banner [showOnline]="true" />
            <ui-wheel-picker
                label="Delivery time"
                [items]="['09:00', '12:00', '15:00']"
                [(value)]="time"
            />
            <output id="time">{{ time() }}</output>
            <ui-search-bar label="Find records" [historyLimit]="2" (submitted)="last.set($event)" />
            <ui-onboarding [steps]="steps" (finished)="last.set($event)" />
            <ui-swipe-actions label="Row actions" [actions]="commands" (invoked)="last.set($event)">
                North region
            </ui-swipe-actions>
            <ui-action-sheet
                label="Choose action"
                [actions]="commands"
                (invoked)="last.set($event)"
            />
            <ui-filter-sheet (applied)="last.set('applied')" (canceled)="last.set('canceled')">
                <label>Filter settings <input name="filter" /></label>
            </ui-filter-sheet>
            <ui-pull-to-refresh (refresh)="last.set('refreshed')">Inbox</ui-pull-to-refresh>
            <output id="last">{{ last() }}</output>
        </main>
    `,
})
export class MobileWorkspaceComponent {
    protected readonly time = signal<string | null>('09:00');
    protected readonly last = signal('');
    protected readonly images = [
        {
            src: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="80"%3E%3Ccircle cx="40" cy="40" r="30" fill="teal"/%3E%3C/svg%3E',
            alt: 'Teal marker',
        },
        {
            src: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="80"%3E%3Ccircle cx="40" cy="40" r="30" fill="navy"/%3E%3C/svg%3E',
            alt: 'Blue marker',
        },
    ];
    protected readonly steps = [
        { title: 'Overview', description: 'Read the summary.' },
        { title: 'Actions', description: 'Choose an action.' },
    ];

    protected readonly detail = signal(false);
    protected readonly active = signal<string | null>('home');
    protected readonly destinations = [
        { id: 'home', label: 'Home' },
        { id: 'activity', label: 'Activity' },
    ];
    protected readonly commands = [
        { id: 'save', label: 'Save', priority: 10 },
        { id: 'copy', label: 'Copy link' },
        { id: 'export', label: 'Export records' },
    ];

    protected readonly rows = ['North', 'South'];
    protected readonly columns: readonly UiDataTableColumn<string>[] = [
        { id: 'id', header: 'Area', priority: 1, mobileRole: 'title', value: (row) => row },
        { id: 'title', header: 'Code', mobileRole: 'details', value: (row) => row.toLowerCase() },
    ];
    protected readonly address = signal('');

    /**
     * Keep record identity independent from sort order.
     */
    protected key(row: string): string {
        return row;
    }

    /**
     * Read the actual native entries across every step.
     */
    protected submit(event: SubmitEvent): void {
        event.preventDefault();
        if (event.currentTarget instanceof HTMLFormElement)
            this.address.set([...new FormData(event.currentTarget).values()].join(' '));
    }
}

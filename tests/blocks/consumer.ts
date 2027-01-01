import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AccountSettingsComponent } from '../../templates/blocks/account-settings.component';
import { ActivityFeedComponent } from '../../templates/blocks/activity-feed.component';
import {
    AmountFormComponent,
    type SubmittedAmount,
} from '../../templates/blocks/amount-form.component';
import { DateRangeFilterComponent } from '../../templates/blocks/date-range-filter.component';
import { DocumentsTableComponent } from '../../templates/blocks/documents-table.component';
import { EmptyStateComponent } from '../../templates/blocks/empty-state.component';
import { FileImportComponent } from '../../templates/blocks/file-import.component';
import { MemberInviteComponent } from '../../templates/blocks/member-invite.component';
import { NotificationPreferencesComponent } from '../../templates/blocks/notification-preferences.component';
import { RecordsWorkspaceComponent } from '../../templates/blocks/records-workspace.component';
import { SearchToolbarComponent } from '../../templates/blocks/search-toolbar.component';
import { SettingsPanelComponent } from '../../templates/blocks/settings-panel.component';
import { SummaryCardComponent } from '../../templates/blocks/summary-card.component';
import { TreeExplorerComponent } from '../../templates/blocks/tree-explorer.component';
import { VerificationCodeComponent } from '../../templates/blocks/verification-code.component';

/**
 * Standalone consumer of the CLI-installed templates. The verifier chooses a components
 * directory matching these relative imports, even though the shared UI layers live elsewhere.
 * No showcase providers, application API or network credentials are available.
 */
@Component({
    selector: 'consumer-root',
    imports: [
        AccountSettingsComponent,
        ActivityFeedComponent,
        AmountFormComponent,
        DateRangeFilterComponent,
        DocumentsTableComponent,
        EmptyStateComponent,
        FileImportComponent,
        MemberInviteComponent,
        NotificationPreferencesComponent,
        RecordsWorkspaceComponent,
        SearchToolbarComponent,
        SettingsPanelComponent,
        SummaryCardComponent,
        TreeExplorerComponent,
        VerificationCodeComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <main class="mx-auto grid max-w-3xl grid-cols-1 gap-8 p-3">
            <iex-records-workspace [rows]="records" />
            <iex-amount-form [units]="['g', 'kg']" unit="g" (submitted)="amount.set($event)" />
            <output id="amount">{{ amount()?.amount }} {{ amount()?.unit }}</output>
            <iex-account-settings [(displayName)]="name" [persist]="acceptName" />
            <output id="name">{{ name() }}</output>
            <iex-verification-code (submitted)="result.set($event)" />
            <iex-member-invite [roles]="['Reader', 'Editor']" (invited)="result.set($event.role)" />
            <iex-file-import (confirmed)="result.set($event.name)" />
            <iex-notification-preferences
                [channels]="['Email', 'Push']"
                (enabledChange)="result.set($event.join(','))"
            />
            <iex-activity-feed
                [entries]="[]"
                problem="Unavailable"
                (requested)="result.set('retry')"
            />
            <iex-date-range-filter (applied)="result.set($event?.start ?? 'cleared')" />
            <output id="result">{{ result() }}</output>
            <iex-search-toolbar
                [(query)]="query"
                (requested)="request($event)"
                label="Search records"
                resetLabel="Clear search"
            />
            <output id="query">{{ query() }}</output>
            <output id="requests">{{ requests() }}</output>
            <button type="button" (click)="query.set('Host filter')">Replace query</button>
            <iex-empty-state actionLabel="Remove filter" (action)="result.set('removed')" />
            <iex-settings-panel title="Initial title" (saved)="result.set($event)" />
            <iex-summary-card heading="Total" [value]="0" />
            <iex-documents-table
                [rows]="[{ id: 'a', name: 'Field notes', pages: 2 }]"
                (selectedChange)="result.set($event.join(','))"
            />
            <iex-tree-explorer
                [nodes]="sections"
                collapseLabel="Collapse tree"
                (opened)="result.set($event.id)"
            />
        </main>
    `,
})
export class BlockConsumerComponent {
    protected readonly records = [
        { id: 'a', title: 'Paper', status: 'Pending', details: 'Prepare the draft' },
        { id: 'b', title: 'Report', status: 'Ready', details: 'Review the report' },
    ];
    protected readonly sections = [
        { id: 'root', label: 'Library', children: [{ id: 'notes', label: 'Notes' }] },
    ];
    protected readonly query = signal('Initial filter');
    protected readonly requests = signal(0);
    protected readonly amount = signal<SubmittedAmount | null>(null);
    protected readonly name = signal('Robin');
    protected readonly result = signal('');

    /**
     * Count explicit submissions separately from typing so event replay cannot submit twice.
     */
    protected request(value: string): void {
        this.requests.update((count: number): number => count + 1);
        this.result.set(value);
    }

    /**
     * Reject one name and hold pending saves until cancellation. A server refresh can replace
     * the baseline without closing the dialog. Even a canceled save returns a late success.
     */
    protected readonly acceptName = async (
        value: string,
        signal: AbortSignal,
    ): Promise<boolean> => {
        if (value === 'Refresh') {
            this.name.set('Updated by the host');
        }
        if (value === 'Deferred' || value === 'Refresh') {
            await new Promise<void>((resolve) => {
                signal.addEventListener('abort', () => resolve(), { once: true });
            });
        }
        return value !== 'Taken';
    };
}

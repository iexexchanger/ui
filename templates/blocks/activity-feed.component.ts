import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiLoadMoreComponent } from '@ui/components/load-more';

/**
 * A timestamp in machine-readable form paired with the host's localized display text.
 * Use a stable ID across page requests and refreshes.
 */
export interface ActivityEntry {
    readonly id: string;
    readonly timestamp: string;
    readonly timeLabel: string;
    readonly summary: string;
}

/**
 * Keep previous entries visible across page requests and failures. The application owns
 * the cursor, deduplication, cancellation and locale-specific date formatting.
 */
@Component({
    selector: 'iex-activity-feed',
    imports: [UiLoadMoreComponent, UiButtonComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="grid min-w-0 gap-3" [attr.aria-busy]="loading()">
            <h2 class="font-medium" i18n>Activity</h2>
            @if (entries().length) {
                <ol class="grid gap-3">
                    @for (entry of entries(); track entry.id) {
                        <li class="grid min-w-0 gap-1 border-s border-border ps-3">
                            <time
                                class="text-sm text-muted-foreground"
                                [attr.datetime]="entry.timestamp"
                            >
                                {{ entry.timeLabel }}
                            </time>
                            <p class="wrap-anywhere">{{ entry.summary }}</p>
                        </li>
                    }
                </ol>
            } @else if (!loading() && !problem()) {
                <p role="status" class="text-sm text-muted-foreground" i18n>No activity yet.</p>
            }
            @if (problem() && !loading()) {
                <div role="alert" class="flex flex-wrap items-center gap-2">
                    <span class="min-w-0 wrap-anywhere">{{ problem() }}</span>
                    <button
                        uiButton
                        type="button"
                        variant="outline"
                        (click)="requested.emit()"
                        i18n
                    >
                        Retry
                    </button>
                </div>
            } @else {
                <ui-load-more
                    [visible]="hasMore() || loading()"
                    [loading]="loading()"
                    label="Load more activity"
                    i18n-label
                    loadingLabel="Loading activity"
                    i18n-loadingLabel
                    (loadMore)="requested.emit()"
                />
            }
        </section>
    `,
})
export class ActivityFeedComponent {
    /**
     * All loaded entries in display order, including any retained during a retry.
     */
    readonly entries = input.required<readonly ActivityEntry[]>();
    /**
     * Enable manual pagination when the host has another page available.
     */
    readonly hasMore = input(false);
    /**
     * Show progress and suspend requests until the current page settles.
     */
    readonly loading = input(false);
    /**
     * Optional error. The retry action remains available on an empty first page.
     */
    readonly problem = input<string | null>(null);
    /**
     * Ask the application for its next outstanding page, including retries.
     */
    readonly requested = output<void>();
}

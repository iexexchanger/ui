import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    inject,
    signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CalendarDate } from '@internationalized/date';

import {
    UiAlertDialogActionComponent,
    UiAlertDialogCancelComponent,
    UiAlertDialogComponent,
    UiAlertDialogContentComponent,
    UiAlertDialogDescriptionComponent,
    UiAlertDialogFooterComponent,
    UiAlertDialogHeaderComponent,
    UiAlertDialogTitleComponent,
    UiAlertDialogTriggerComponent,
} from '@ui/components/alert-dialog';
import { UiButtonComponent } from '@ui/components/button';
import type { UiCalendarSelection } from '@ui/components/calendar';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';
import { UiToolbarOverflowComponent, type UiToolbarAction } from '@ui/components/toolbar';
import { DraftModelDirective } from './draft-model.directive';

/**
 * A fixed set of signed, preformatted amounts keeps light, dark and RTL snapshots comparable.
 * Dates use the calendar's ISO representation so filtering never shifts a day across time zones.
 */
interface PreviewRecord {
    readonly id: string;
    readonly date: string;
    readonly status: 'Pending' | 'Complete' | 'Blocked' | 'Failed';
    readonly amount: string;
}

const records: readonly PreviewRecord[] = [
    { id: 'INV-1042', date: '2026-06-18', status: 'Pending', amount: '182,145.25' },
    { id: 'INV-1043', date: '2026-06-17', status: 'Complete', amount: '21,400.00' },
    { id: 'INV-1044', date: '2026-06-16', status: 'Blocked', amount: '1,987.00' },
    { id: 'INV-1045', date: '2026-06-15', status: 'Failed', amount: '−375.10' },
];

/**
 * Keeps one set of controls mounted while readers change task density and brand independently.
 * The text fields retain edits made before Angular Forms starts. Drafts, record selection and
 * local logo previews belong to this route only.
 * Both custom previews share the same name and fall back to the iEX UI mark on reset.
 */
@Component({
    selector: 'iex-design-showcase',
    imports: [
        FormsModule,
        DraftModelDirective,
        UiButtonComponent,
        UiInputDirective,
        UiLabelDirective,
        UiDatePickerComponent,
        UiToolbarOverflowComponent,
        NgTemplateOutlet,
        UiAlertDialogComponent,
        UiAlertDialogContentComponent,
        UiAlertDialogTitleComponent,
        UiAlertDialogDescriptionComponent,
        UiAlertDialogHeaderComponent,
        UiAlertDialogFooterComponent,
        UiAlertDialogTriggerComponent,
        UiAlertDialogActionComponent,
        UiAlertDialogCancelComponent,
    ],
    templateUrl: './design-showcase.component.html',
    styleUrls: ['../../../../../packages/ui/styles/design.css', './design-showcase.component.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DesignShowcaseComponent {
    protected readonly tasks = [
        { id: 'operator', label: 'Operator' },
        { id: 'account', label: 'Account' },
        { id: 'touch', label: 'Touch' },
    ] as const;
    protected readonly task = signal<(typeof this.tasks)[number]['id']>('operator');
    protected readonly brand = signal<'iex' | 'custom'>('iex');
    protected readonly company = signal('iEX UI');
    protected readonly customName = computed(
        /**
         * Reserve the original name for the supplied artwork. A replacement logo can stand
         * alone until the reader enters a different name to typeset beside it.
         */
        (): string => {
            const name = this.company().trim();
            return name === 'iEX UI' ? '' : name;
        },
    );
    protected readonly logo = signal<string | null>(null);
    protected readonly logoError = signal('');
    protected readonly query = signal('');
    protected readonly reference = signal('');
    protected readonly day = signal<UiCalendarSelection>(null);
    protected readonly selected = signal('INV-1042');
    protected readonly pendingOnly = signal(false);
    protected readonly oldestFirst = signal(false);
    protected readonly draft = signal('Taylor Morgan');
    protected readonly savedName = signal(this.draft());
    protected readonly message = signal('');
    protected readonly actions = computed<readonly UiToolbarAction[]>(() => [
        { id: 'pending', label: this.pendingOnly() ? 'All states' : 'Pending only', priority: 2 },
        { id: 'order', label: this.oldestFirst() ? 'Newest first' : 'Oldest first', priority: 1 },
        { id: 'reset', label: 'Reset list' },
    ]);

    protected readonly filtered = computed(() => {
        const query = this.query().trim().toLowerCase();
        const reference = this.reference().trim().toLowerCase();
        const day = this.day();
        const date = day instanceof CalendarDate ? day.toString() : null;
        const pending = this.pendingOnly();
        const matches = records.filter((record) => {
            const id = record.id.toLowerCase();
            return (
                (date === null || date === record.date) &&
                (!pending || record.status === 'Pending') &&
                id.includes(reference) &&
                (id.includes(query) || record.status.toLowerCase().includes(query))
            );
        });
        return this.oldestFirst() ? matches.reverse() : matches;
    });

    /**
     * Release the last object URL when navigating away, even after a failed replacement.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => this.clearLogo());
    }

    /**
     * Keep toolbar and overflow actions on the same code path across layout changes.
     * @param action Stable ID from the shared toolbar definitions.
     */
    protected invoke(action: string): void {
        switch (action) {
            case 'pending':
                this.pendingOnly.update((value) => !value);
                break;
            case 'order':
                this.oldestFirst.update((value) => !value);
                break;
            case 'reset':
                this.clearFilters();
                this.oldestFirst.set(false);
                break;
        }
    }

    /**
     * Clear the search and date constraints while retaining the current record and sort order.
     */
    protected clearFilters(): void {
        this.query.set('');
        this.reference.set('');
        this.day.set(null);
        this.pendingOnly.set(false);
    }

    /**
     * Commit a nonblank preview value locally, without sending data or storing it between visits.
     */
    protected save(): void {
        const value = this.draft().trim();
        if (!value) {
            this.message.set('Enter a display name.');
            return;
        }
        this.savedName.set(value);
        this.draft.set(value);
        this.message.set('Saved ' + value + ' in this preview.');
    }

    /**
     * Restore only the draft after confirmation. A filter or task change is independent of it.
     */
    protected discard(): void {
        this.draft.set(this.savedName());
        this.message.set('Restored the last saved name.');
    }

    /**
     * Keep the image local to this tab. Limit previews to one small raster asset and
     * clear the file input so choosing the same image again still dispatches a change.
     * Switch to the custom identity only after accepting the replacement.
     * @param field The native file input that received the change.
     */
    protected previewLogo(field: HTMLInputElement): void {
        const file = field.files?.item(0);
        field.value = '';
        if (!file) return;
        if (
            !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
            file.size > 2_097_152
        ) {
            this.logoError.set('Choose a PNG, JPEG or WebP image up to 2 MiB.');
            return;
        }
        this.clearLogo();
        this.logo.set(URL.createObjectURL(file));
        this.brand.set('custom');
    }

    /**
     * Revoke the previous image URL and restore the built-in mark.
     * @param failed Whether the browser reported a decoding error.
     */
    protected clearLogo(failed = false): void {
        const previous = this.logo();
        if (previous) URL.revokeObjectURL(previous);
        this.logo.set(null);
        this.logoError.set(failed ? 'This image could not be displayed.' : '');
    }
}

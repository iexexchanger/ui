import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiDataTableComponent, type UiDataTableColumn } from '@ui/components/data-table';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    type UiSelectValue,
} from '@ui/components/select';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { UiDrawerFooterComponent, UiDrawerScrollableComponent } from '@ui/components/drawer';
import {
    UiResponsiveOverlayComponent,
    UiResponsiveOverlayContentDirective,
    UiResponsiveOverlayTriggerDirective,
} from '@ui/components/responsive-overlay';
import { UiTableDirective } from '@ui/components/table';
import { UiToolbarOverflowComponent, type UiToolbarAction } from '@ui/components/toolbar';
import {
    UiBidiTextDirective,
    UiFocusRegionDirective,
    UiLiveAnnouncementsComponent,
} from '@ui/core/viewport';

/**
 * Hosts two independent resize boundaries and a nested Date Picker. The host keeps the draft
 * across overlay changes, chooses the confirmation policy and owns all route transitions.
 */
@Component({
    selector: 'iex-adaptive-controls',
    imports: [
        RouterLink,
        UiDataTableComponent,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiDatePickerComponent,
        UiDrawerFooterComponent,
        UiDrawerScrollableComponent,
        UiResponsiveOverlayComponent,
        UiResponsiveOverlayContentDirective,
        UiResponsiveOverlayTriggerDirective,
        UiTableDirective,
        UiToolbarOverflowComponent,
        UiBidiTextDirective,
        UiFocusRegionDirective,
        UiLiveAnnouncementsComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <main>
            <h1>Adaptive controls</h1>
            <div id="adaptive-row" style="width: 540px; max-width: 100%">
                <ui-toolbar-overflow
                    [actions]="actions"
                    moreLabel="More"
                    (invoked)="last.set($event)"
                />
            </div>
            <span id="last-command">{{ last() }}</span>
            <ui-live-announcements [message]="last()" />
            <div id="adaptive-column" style="width: 340px; max-width: 100%">
                <ui-responsive-overlay
                    widthSource="container"
                    [breakpoint]="520"
                    [(open)]="open"
                    panelLabel="Record filter"
                    drawerMaxHeight="95dvh"
                    popoverClass="w-80"
                >
                    <button uiResponsiveOverlayTrigger>Filter records</button>
                    <ng-template uiResponsiveOverlayContent let-mode>
                        <form
                            (submit)="submit($event, input)"
                            [class.drawer-form]="mode === 'drawer'"
                        >
                            <ui-drawer-scrollable uiFocusRegion>
                                <output id="layout">{{ mode }}</output>
                                <label>
                                    Query
                                    <input
                                        #input
                                        data-responsive-focus="query"
                                        [value]="query()"
                                        (input)="query.set(input.value)"
                                        [attr.aria-invalid]="invalid()"
                                        [attr.aria-describedby]="invalid() ? 'query-error' : null"
                                    />
                                </label>
                                @if (invalid()) {
                                    <p id="query-error" role="alert">Enter a search term.</p>
                                }
                                <ui-date-picker aria-label="Filter date" />
                                <a routerLink="/ssr">Leave page</a>
                                @if (mode === 'drawer') {
                                    <p class="min-h-96">Additional criteria</p>
                                }
                            </ui-drawer-scrollable>
                            <ui-drawer-footer class="flex-row">
                                <button type="button" (click)="open.set(false)">Cancel</button>
                                <button type="submit">Apply filters</button>
                            </ui-drawer-footer>
                        </form>
                    </ng-template>
                </ui-responsive-overlay>
            </div>
            <div
                uiFocusRegion
                id="focus-region"
                [focusInsets]="{ top: 36, bottom: 40, right: 84 }"
                style="height: 180px; max-width: 360px; overflow: auto"
                dir="rtl"
            >
                <table uiTable stickyHeader aria-label="Mixed text" class="min-w-[520px]">
                    <thead>
                        <tr>
                            <th>العميل</th>
                            <th>المعرف</th>
                            <th>العنوان</th>
                            <th>المبلغ</th>
                        </tr>
                    </thead>
                    <tbody>
                        @for (n of rows; track n) {
                            <tr>
                                <th scope="row">سارة</th>
                                <td>
                                    <button type="button">
                                        <bdi uiBidiText="ltr">AC-{{ n }}-XYZ</bdi>
                                    </button>
                                </td>
                                <td>
                                    دبي
                                    <span uiBidiText="ltr">Unit 2, A-14</span>
                                </td>
                                <td><bdi uiBidiText="ltr">−12.50 AED</bdi></td>
                            </tr>
                        }
                    </tbody>
                </table>
                <div class="sticky bottom-0 h-10 bg-background">المجموع</div>
            </div>
            <section class="max-w-full" style="width: 360px">
                <ui-select staged multiple [(value)]="categories">
                    <ui-select-trigger aria-label="Categories">Categories</ui-select-trigger>
                    <ui-select-content>
                        <ui-select-item value="books">Books</ui-select-item>
                        <ui-select-item value="music">Music</ui-select-item>
                    </ui-select-content>
                </ui-select>
                <output id="category-value">{{ categories()?.length ?? 0 }}</output>
                <ng-template #summary let-entry>Entry {{ entry }}</ng-template>
                <ui-data-table
                    [rows]="rows"
                    [rowKey]="entryKey"
                    [columns]="columns"
                    selectionMode="multiple"
                    [summary]="summary"
                    [configurable]="false"
                />
            </section>
        </main>
    `,
    styles: `
        .drawer-form {
            display: flex;
            flex-direction: column;
            min-block-size: 0;
            max-inline-size: 100%;
        }
        input {
            border: 1px solid var(--input);
            min-width: 0;
            max-width: 100%;
        }
        th {
            height: 36px;
        }
        tbody th {
            position: sticky;
            right: 0;
            background: var(--background);
            width: 84px;
        }
    `,
})
export class AdaptiveControlsComponent {
    protected readonly open = signal(false);
    protected readonly invalid = signal(false);
    protected readonly query = signal('');
    protected readonly last = signal('');
    protected readonly categories = signal<UiSelectValue>([]);
    protected readonly columns: readonly UiDataTableColumn<number>[] = [
        { id: 'entry', header: 'Entry', value: (value: number) => value },
    ];

    /**
     * Uses the record value as its stable identity in both views.
     */
    protected entryKey(value: number): number {
        return value;
    }

    protected readonly rows = [1, 2, 3, 4, 5, 6, 7, 8];
    protected readonly actions: readonly UiToolbarAction[] = [
        { id: 'download', label: 'Download report' },
        { id: 'save', label: 'Save', priority: 10 },
        { id: 'archive', label: 'Archive records' },
    ];

    /**
     * Invalid submission keeps the panel open. Valid submission retains the draft for reopening.
     */
    protected submit(event: SubmitEvent, input: HTMLInputElement): void {
        event.preventDefault();
        this.invalid.set(this.query().trim().length === 0);
        if (this.invalid()) {
            input.focus();
        } else {
            this.open.set(false);
        }
    }
}

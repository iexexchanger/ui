import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import {
    UiClusterComponent,
    UiPageComponent,
    UiSlotDirective,
    UiStackComponent,
} from '@ui/components/layout';
import { UiPagePanelComponent } from '@ui/components/page-panel';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Shares one filter and one editor across the inline and compact versions of a document list.
 * Keep each draft with its document, including edits that arrive while the selection changes.
 */
@Component({
    selector: 'iex-page-panel-detailed-examples',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    imports: [
        ExampleCardComponent,
        UiButtonComponent,
        UiInputDirective,
        UiClusterComponent,
        UiPageComponent,
        UiPagePanelComponent,
        UiSlotDirective,
        UiStackComponent,
    ],
    template: `
        <iex-example-card
            title="Page Panel"
            description="Filter documents, select a title and edit a note. Resize the page to move the same controls into a drawer or a side sheet."
            packageName="@ui/components/page-panel"
        >
            <ui-page class="w-full" [empty]="!matches().length">
                <ng-template uiSlot="header">
                    <h3 class="text-lg font-medium">Documents</h3>
                </ng-template>
                <ng-template uiSlot="filters">
                    <ui-page-panel kind="filters" title="Filter documents" [(open)]="filtersOpen">
                        <ui-stack gap="sm">
                            <label>
                                Title
                                <input
                                    #search
                                    uiInput
                                    type="search"
                                    placeholder="Find a document"
                                    [value]="query()"
                                    (input)="query.set(search.value)"
                                />
                            </label>
                            <ui-cluster gap="sm">
                                <button
                                    type="button"
                                    uiButton
                                    variant="outline"
                                    (click)="query.set('')"
                                >
                                    Clear
                                </button>
                                @if (filtersOpen()) {
                                    <button type="button" uiButton (click)="filtersOpen.set(false)">
                                        Show results
                                    </button>
                                }
                                <output>{{ matches().length }} found</output>
                            </ui-cluster>
                        </ui-stack>
                    </ui-page-panel>
                </ng-template>
                <ui-cluster gap="sm">
                    @for (item of matches(); track item.title) {
                        <button
                            type="button"
                            uiButton
                            variant="outline"
                            [attr.aria-pressed]="item === active()"
                            (click)="selection.set(item); detailsOpen.set(true)"
                        >
                            {{ item.title }}
                        </button>
                    }
                </ui-cluster>
                <ng-template uiSlot="empty">
                    <p>No matching documents.</p>
                </ng-template>
                <ng-template uiSlot="details">
                    @if (active(); as item) {
                        <ui-page-panel title="Document details" [(open)]="detailsOpen">
                            <ui-stack gap="sm">
                                <h4 class="font-medium">{{ item.title }}</h4>
                                <label>
                                    Review note
                                    <input
                                        #note
                                        uiInput
                                        [value]="item.note()"
                                        (input)="updateNote(note.value)"
                                    />
                                </label>
                            </ui-stack>
                        </ui-page-panel>
                    }
                </ng-template>
            </ui-page>
        </iex-example-card>
    `,
})
export class PagePanelDetailedExamplesComponent {
    protected readonly filtersOpen = signal(false);
    protected readonly detailsOpen = signal(false);
    protected readonly query = signal('');
    private readonly documents = [
        { title: 'Design brief', note: signal('Check the illustrations') },
        { title: 'Launch plan', note: signal('') },
        { title: 'Team handbook', note: signal('') },
    ];
    protected readonly selection = signal(this.documents[0]);
    protected readonly matches = computed(() => {
        const term = this.query().trim().toLowerCase();
        return this.documents.filter((item) => item.title.toLowerCase().includes(term));
    });
    protected readonly active = computed(() => {
        const matches = this.matches();
        return matches.includes(this.selection()) ? this.selection() : matches[0];
    });

    /**
     * Resolve the document at input time. A selection or filter can change before Angular
     * refreshes the projected template's local variable. Leave hidden drafts untouched.
     */
    protected updateNote(value: string): void {
        this.active()?.note.set(value);
    }
}

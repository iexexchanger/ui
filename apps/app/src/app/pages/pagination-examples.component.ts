import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiPaginationComponent,
    UiPaginationContentComponent,
    UiPaginationItemComponent,
    UiPaginationLinkComponent,
    UiPaginationPreviousComponent,
    UiPaginationNextComponent,
    UiPaginationFirstComponent,
    UiPaginationLastComponent,
    UiPaginationEllipsisComponent,
} from '@ui/components/pagination';
import type { UiButtonSize } from '@ui/components/button';

/**
 * Shows manual links and generated pagination backed by signals. Sizes match Button, and
 * responsive labels retain their accessible names. Contextual names distinguish navigation
 * regions. On a narrow row, the generated example gives decorative gaps less space
 * so both arrows retain their full hit areas alongside the page numbers.
 */
@Component({
    selector: 'iex-pagination-examples',
    imports: [
        UiButtonComponent,
        UiPaginationComponent,
        UiPaginationContentComponent,
        UiPaginationItemComponent,
        UiPaginationLinkComponent,
        UiPaginationPreviousComponent,
        UiPaginationNextComponent,
        UiPaginationFirstComponent,
        UiPaginationLastComponent,
        UiPaginationEllipsisComponent,
    ],
    template: `
        <div
            [class.dark]="dark()"
            class="min-w-0 space-y-8 rounded-xl bg-background text-foreground"
        >
            <button
                uiButton
                variant="outline"
                size="sm"
                [attr.aria-pressed]="dark()"
                (click)="dark.set(!dark())"
            >
                Dark Pagination theme
            </button>
            <section data-example="pagination-links" class="space-y-3">
                <h3 class="text-sm font-medium">Standard links</h3>
                <ui-pagination ariaLabel="Standard link pages">
                    <ui-pagination-content>
                        <ui-pagination-item>
                            <ui-pagination-previous
                                href="data-display?page=1#pagination-examples"
                            />
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-link href="data-display?page=1#pagination-examples">
                                1
                            </ui-pagination-link>
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-link
                                href="data-display?page=2#pagination-examples"
                                isActive
                            >
                                2
                            </ui-pagination-link>
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-link href="data-display?page=3#pagination-examples">
                                3
                            </ui-pagination-link>
                        </ui-pagination-item>
                        <ui-pagination-item><ui-pagination-ellipsis /></ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-next href="data-display?page=3#pagination-examples" />
                        </ui-pagination-item>
                    </ui-pagination-content>
                </ui-pagination>
            </section>
            <section data-example="pagination-generated" class="space-y-3">
                <h3 class="text-sm font-medium">Page generation</h3>
                <ui-pagination
                    #pager="uiPagination"
                    ariaLabel="Generated pages"
                    [(page)]="page"
                    [total]="146"
                    [itemsPerPage]="10"
                    [siblingCount]="0"
                    showEdges
                >
                    <ui-pagination-content>
                        <ui-pagination-item><ui-pagination-previous /></ui-pagination-item>
                        @for (
                            item of pager.items();
                            track item.type === 'page' ? item.value : item.id
                        ) {
                            <ui-pagination-item>
                                @if (item.type === 'page') {
                                    <ui-pagination-link [page]="item.value">
                                        {{ item.value }}
                                    </ui-pagination-link>
                                } @else {
                                    <ui-pagination-ellipsis
                                        class="@max-[16rem]/ui-pagination:w-5"
                                    />
                                }
                            </ui-pagination-item>
                        }
                        <ui-pagination-item><ui-pagination-next /></ui-pagination-item>
                    </ui-pagination-content>
                </ui-pagination>
                <p role="status" class="text-center text-sm text-muted-foreground">
                    Page {{ page() }} of 15
                </p>
            </section>
            <section data-example="pagination-sizes" class="space-y-3">
                <h3 class="text-sm font-medium">Page number sizes</h3>
                @for (size of sizes; track size) {
                    <ui-pagination [ariaLabel]="'Size ' + size">
                        <ui-pagination-content>
                            @for (number of [1, 2, 3, 4, 5]; track number) {
                                <ui-pagination-item>
                                    <ui-pagination-link [size]="size" [isActive]="number === 2">
                                        {{ number }}
                                    </ui-pagination-link>
                                </ui-pagination-item>
                            }
                        </ui-pagination-content>
                    </ui-pagination>
                }
            </section>
            <section data-example="pagination-icons" class="space-y-3">
                <h3 class="text-sm font-medium">Icons and boundary pages only</h3>
                <ui-pagination ariaLabel="Boundary pages" [total]="100" [defaultPage]="5">
                    <ui-pagination-content>
                        <ui-pagination-item>
                            <ui-pagination-first text="" size="icon" />
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-previous text="" size="icon" />
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-next text="" size="icon" />
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-last text="" size="icon" />
                        </ui-pagination-item>
                    </ui-pagination-content>
                </ui-pagination>
            </section>
            <section data-example="pagination-disabled" class="space-y-3">
                <h3 class="text-sm font-medium">Disabled navigation</h3>
                <ui-pagination ariaLabel="Disabled pages" disabled [total]="50">
                    <ui-pagination-content>
                        <ui-pagination-item><ui-pagination-previous /></ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-link [page]="1">1</ui-pagination-link>
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-link href="data-display?page=2#pagination-examples">
                                2
                            </ui-pagination-link>
                        </ui-pagination-item>
                        <ui-pagination-item><ui-pagination-next /></ui-pagination-item>
                    </ui-pagination-content>
                </ui-pagination>
            </section>
            <section data-example="pagination-rtl" dir="rtl" class="space-y-3">
                <h3 class="text-sm font-medium">RTL direction</h3>
                <ui-pagination ariaLabel="Right-to-left pages" [total]="30" [defaultPage]="2">
                    <ui-pagination-content>
                        <ui-pagination-item>
                            <ui-pagination-previous text="السابق" />
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-link [page]="1">١</ui-pagination-link>
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-link [page]="2">٢</ui-pagination-link>
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-link [page]="3">٣</ui-pagination-link>
                        </ui-pagination-item>
                        <ui-pagination-item>
                            <ui-pagination-next text="التالي" />
                        </ui-pagination-item>
                    </ui-pagination-content>
                </ui-pagination>
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginationExamplesComponent {
    readonly dark = signal(false);
    readonly page = signal<number | null>(6);
    protected readonly sizes: readonly UiButtonSize[] = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'];
}

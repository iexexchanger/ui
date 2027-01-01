# Pagination

Move between pages of results.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add pagination` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add pagination` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add pagination` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add pagination` | `bun install` |

Import from `@ui/components/pagination`.

## Anatomy

- `ui-pagination` → [`UiPaginationComponent`](../../packages/ui/components/pagination/pagination.component.ts)
- `ui-pagination-content` → [`UiPaginationContentComponent`](../../packages/ui/components/pagination/pagination-content.component.ts)
- `ui-pagination-item` → [`UiPaginationItemComponent`](../../packages/ui/components/pagination/pagination-item.component.ts)
- `ui-pagination-link` → [`UiPaginationLinkComponent`](../../packages/ui/components/pagination/pagination-link.component.ts)
- `ui-pagination-ellipsis` → [`UiPaginationEllipsisComponent`](../../packages/ui/components/pagination/pagination-ellipsis.component.ts)
- `ui-pagination-previous` → [`UiPaginationPreviousComponent`](../../packages/ui/components/pagination/pagination-previous.component.ts)
- `ui-pagination-next` → [`UiPaginationNextComponent`](../../packages/ui/components/pagination/pagination-next.component.ts)
- `ui-pagination-first` → [`UiPaginationFirstComponent`](../../packages/ui/components/pagination/pagination-first.component.ts)
- `ui-pagination-last` → [`UiPaginationLastComponent`](../../packages/ui/components/pagination/pagination-last.component.ts)

## API

### UiPaginationComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for the pagination navigation region. |
| itemsPerPage | input | import("@angular/core").InputSignal&lt;number&gt; | Number of items per page. |
| total | input | import("@angular/core").InputSignal&lt;number&gt; | Total number of items. |
| defaultPage | input | import("@angular/core").InputSignal&lt;number&gt; | Starting page when no external `page` is set. |
| page | model | import("@angular/core").ModelSignal&lt;number \| null&gt; | Current page with two-way binding support. A `null` value uses `defaultPage` for the initial page. |
| siblingCount | input | import("@angular/core").InputSignal&lt;number&gt; | Number of pages to show on either side of the current page. |
| showEdges | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to display the first and last pages with ellipses for gaps. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables navigation across all pagination controls. |
| compactMode | input | import("@angular/core").InputSignal&lt;"pages" \| "more" \| "infinite"&gt; | Applications that append pages can opt into a button or one intersection request per visible entry. Replacing rows remains the default for ordinary pagination. |
| busy | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disable requests while a page is pending. |
| moreLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Name of the visible fallback action, including in infinite mode. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for the navigation region. |

### UiPaginationContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiPaginationItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiPaginationLinkComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| page | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Page number targeted by this control. |
| isActive | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Explicitly marks the current page in a custom layout. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents button or link activation. |
| href | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Optional destination for native link navigation. |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; | Uses the shared Button size scale and defaults to a square. |
| target | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Forwards the target window and link relationship to the native anchor. |
| rel | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Accessible name of the link or button. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiPaginationEllipsisComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiPaginationPreviousComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| text | input | import("@angular/core").InputSignal&lt;string&gt; | Localized navigation text. Use an empty string for an icon-only control. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| href | input | import("@angular/core").InputSignal&lt;string \| null&gt; | URL for server navigation. Omit it to use the local pagination state. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiPaginationNextComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| text | input | import("@angular/core").InputSignal&lt;string&gt; | Localized navigation text. Use an empty string for an icon-only control. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| href | input | import("@angular/core").InputSignal&lt;string \| null&gt; | URL for server navigation. Omit it to use the local pagination state. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiPaginationFirstComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| text | input | import("@angular/core").InputSignal&lt;string&gt; | Localized navigation text. Use an empty string for an icon-only control. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| href | input | import("@angular/core").InputSignal&lt;string \| null&gt; | URL for server navigation. Omit it to use the local pagination state. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiPaginationLastComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| text | input | import("@angular/core").InputSignal&lt;string&gt; | Localized navigation text. Use an empty string for an icon-only control. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| href | input | import("@angular/core").InputSignal&lt;string \| null&gt; | URL for server navigation. Omit it to use the local pagination state. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/pagination-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 space-y-8 rounded-xl bg-background text-foreground">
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
                    <ui-pagination-previous href="data-display?page=1#pagination-examples" />
                </ui-pagination-item>
                <ui-pagination-item>
                    <ui-pagination-link href="data-display?page=1#pagination-examples">
                        1
                    </ui-pagination-link>
                </ui-pagination-item>
                <ui-pagination-item>
                    <ui-pagination-link href="data-display?page=2#pagination-examples" isActive>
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
                @for (item of pager.items(); track item.type === 'page' ? item.value : item.id) {
                    <ui-pagination-item>
                        @if (item.type === 'page') {
                            <ui-pagination-link [page]="item.value">
                                {{ item.value }}
                            </ui-pagination-link>
                        } @else {
                            <ui-pagination-ellipsis class="@max-[16rem]/ui-pagination:w-5" />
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
```

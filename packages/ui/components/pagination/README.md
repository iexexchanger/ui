# Pagination

Page navigation styled after [shadcn/ui Base Nova Pagination](https://ui.shadcn.com/docs/components/base/pagination). The implementation follows the official `base-nova/pagination.json` registry item and the [upstream project](https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/bases/base). See `LICENSE.upstream.md` for the design license.

## Manual links

```html
<ui-pagination ariaLabel="Catalog pages">
    <ui-pagination-content>
        <ui-pagination-item><ui-pagination-previous href="/catalog?page=1" /></ui-pagination-item>
        <ui-pagination-item><ui-pagination-link href="/catalog?page=1">1</ui-pagination-link></ui-pagination-item>
        <ui-pagination-item><ui-pagination-link href="/catalog?page=2" isActive>2</ui-pagination-link></ui-pagination-item>
        <ui-pagination-item><ui-pagination-ellipsis /></ui-pagination-item>
        <ui-pagination-item><ui-pagination-next href="/catalog?page=3" /></ui-pagination-item>
    </ui-pagination-content>
</ui-pagination>
```

Add the `UiPagination*` parts you need from `@ui/components/pagination` to your Angular component's `imports`. Links use a standard `href`. Next and Previous also work without a root. Build dynamic route URLs in your application. Avoid nesting RouterLink or another link inside a part that already renders `<a>`.

## Generated pages

```html
<ui-pagination #pager="uiPagination" [(page)]="page" [total]="146" [itemsPerPage]="10" [siblingCount]="1" showEdges>
    <ui-pagination-content>
        <ui-pagination-item><ui-pagination-previous /></ui-pagination-item>
        @for (item of pager.items(); track item.type === 'page' ? item.value : item.id) {
            <ui-pagination-item>
                @if (item.type === 'page') {
                    <ui-pagination-link [page]="item.value">{{ item.value }}</ui-pagination-link>
                } @else {
                    <ui-pagination-ellipsis />
                }
            </ui-pagination-item>
        }
        <ui-pagination-item><ui-pagination-next /></ui-pagination-item>
    </ui-pagination-content>
</ui-pagination>
```

`page` can be a signal such as `signal<number | null>(1)`. Root also supports `defaultPage=1`, `disabled=false`, `siblingCount=2`, `showEdges=false`, `ariaLabel`, and `class`. Existing methods include `currentPage()`, `pageCount()`, `items()`, `setPage()`, and `goToFirst/Last/Previous/Next()`.

iEX UI adds page generation. A `computed` calculates the page count, and a `linkedSignal` keeps the current page within bounds as the total changes. If the set shrinks and then grows, the page stays at its adjusted position. `pageChange` reports selections even in standalone mode. `siblingCount=0` is valid. Nonnumeric inputs never introduce NaN into the state.

## Sizing and states

PaginationLink uses the shared Button factory. The active page uses `outline` and the others use `ghost`. The `size` input accepts every Button size. Page numbers default to `icon` (32 px) and arrows to `default`. Other options include `icon-xs`, `icon-sm`, `icon-lg`, and the text sizes.

Controls accept `text`, `ariaLabel`, `href`, `size`, `disabled`, and `class`. Set the text to an empty string and use `size="icon"` for an icon-only control. First, Previous, Next and Last keep their accessible names when the labels are hidden. This happens below the Tailwind `sm` screen breakpoint or when the navigation region is narrower than the `@sm` container breakpoint (24 rem by default). First and Last are iEX UI extensions.

Lucide icons use the same compact sizing and symmetrical padding as Button. Icons mirror in RTL. The list wraps with a 2 px gap and a 32 px decorative ellipsis. Navigation, list semantics, and `aria-current="page"` are preserved.

Disabled buttons use native `disabled`. Disabled links lose their destination and receive `aria-disabled` and `tabindex=-1`. Ordinary links retain Ctrl/Cmd-click. When both `page` and `href` are present, a plain click updates the local page and a modified click follows the native link behavior.

See `/data-display#pagination-examples` for manual links, generated pages, four page number sizes, first and last pages, disabled navigation, and RTL.

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CATALOG, CATALOG_GROUPS, NEW_FAMILIES } from './catalog';
import { searchCatalogGroups } from './catalog-search';
import { TableOfContentsComponent } from './table-of-contents.component';

const allComponents = {
    path: 'all-components',
    title: 'All Components',
    label: 'All',
    components: CATALOG,
};
const newComponents = {
    path: 'new-components',
    title: 'New Components',
    label: 'New',
    components: CATALOG.filter((entry) => NEW_FAMILIES.has(entry.name)),
};

/**
 * Lists components using the command palette's ranking and the section selected in the URL.
 * The search field owns its text. Writing the initial empty query to the input would erase
 * edits made before Angular replays the input event during hydration.
 */
@Component({
    selector: 'iex-catalog-page',
    imports: [RouterLink, TableOfContentsComponent],
    styleUrl: './catalog-page.component.css',
    template: `
        <div class="docs-layout">
            <article class="docs-article">
                <header class="docs-page-header">
                    <h1>Components</h1>
                    <p class="docs-lead">
                        Explore {{ count }} Angular components with live examples, source code, and
                        installation guides.
                    </p>
                    <label class="catalog-search">
                        <svg class="demo-icon" aria-hidden="true" viewBox="0 0 24 24">
                            <circle cx="10.5" cy="10.5" r="7.5" />
                            <path d="m16 16 5 5" />
                        </svg>
                        <input
                            #search
                            type="search"
                            placeholder="Filter list"
                            aria-label="Filter components"
                            (input)="query.set(search.value)"
                        />
                    </label>
                </header>
                <div class="catalog-filters" role="group" aria-label="Filter by section">
                    @for (filter of filters; track filter.path) {
                        <button
                            type="button"
                            [attr.aria-pressed]="filter === selected()"
                            (click)="selectSection(filter.path)"
                        >
                            {{ filter.label }}
                        </button>
                    }
                </div>
                @for (group of groups(); track group.path) {
                    <section class="catalog-section" [id]="group.path">
                        <h2>{{ group.title }}</h2>
                        <ul class="catalog-grid" role="list">
                            @for (entry of group.components; track entry.name) {
                                @let marked = group.path !== recentPath && recent.has(entry.name);
                                <li>
                                    <a
                                        class="catalog-link"
                                        [routerLink]="['/components', entry.name]"
                                        [attr.aria-description]="marked ? 'New' : null"
                                        [attr.title]="marked ? 'New' : null"
                                    >
                                        {{ entry.title }}
                                    </a>
                                </li>
                            }
                        </ul>
                    </section>
                } @empty {
                    <p class="catalog-empty" role="status">No results for “{{ query() }}”.</p>
                }
                <div class="docs-bottom-note">
                    Looking for complete layouts?
                    <a routerLink="/examples">Browse examples</a>
                </div>
            </article>
            @if (toc().length) {
                <iex-table-of-contents [entries]="toc()" />
            }
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogPageComponent {
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly fragment = toSignal(this.route.fragment, { requireSync: true });

    protected readonly count = CATALOG.length;
    protected readonly recent = NEW_FAMILIES;
    protected readonly recentPath = newComponents.path;
    protected readonly filters = [allComponents, newComponents, ...CATALOG_GROUPS];
    protected readonly query = signal('');

    /**
     * Reads the active filter from the URL on direct visits and history navigation. A missing
     * or unknown fragment shows the full catalog.
     */
    protected readonly selected = computed(
        () => this.filters.find((group) => group.path === this.fragment()) ?? allComponents,
    );

    /**
     * Updates the section link without changing query parameters or moving the controls.
     * Scrolling to the anchor would hide the filters during keyboard navigation.
     *
     * @param path Section ID. The full catalog uses no fragment.
     */
    protected selectSection(path: string): void {
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParamsHandling: 'preserve',
            ...(path === allComponents.path ? {} : { fragment: path }),
            scroll: 'manual',
        });
    }

    /**
     * Removes duplicate new releases from search results and hides empty sections. Clearing the
     * query restores the selected list and keeps the filter.
     */
    protected readonly groups = computed(() => {
        const query = this.query().trim();
        const selected = this.selected();
        if (!query) {
            return selected === allComponents ? [newComponents, allComponents] : [selected];
        }
        const matches = searchCatalogGroups(query);
        if (selected === newComponents) {
            const components = matches
                .flatMap((group) => group.components)
                .filter((entry) => this.recent.has(entry.name));
            return components.length ? [{ ...newComponents, components }] : [];
        }
        return selected === allComponents
            ? matches
            : matches.filter((group) => group.path === selected.path);
    });

    /**
     * Supplies the table of contents with anchors and titles in the order the sections appear.
     */
    protected readonly toc = computed(() =>
        this.groups().map((group) => ({ id: group.path, title: group.title })),
    );
}

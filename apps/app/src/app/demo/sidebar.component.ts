import {
    ChangeDetectionStrategy,
    Component,
    afterRenderEffect,
    computed,
    input,
    output,
    signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive, type IsActiveMatchOptions } from '@angular/router';
import { CATALOG_GROUPS, MAIN_LINKS, NEW_FAMILIES } from './catalog';
import { DOC_GROUPS } from './navigation';

/**
 * Lists guides and component families in the sidebar and menu. Native details elements let
 * keyboard users collapse groups. The catalog and sidebar share new-component badges. The
 * sidebar reveals the current link without scrolling the article. The mobile menu
 * keeps guide categories while omitting links already in the primary navigation.
 */
@Component({
    selector: 'iex-demo-sidebar',
    imports: [RouterLink, RouterLinkActive],
    host: { class: 'demo-sidebar-content' },
    template: `
        <nav class="docs-navigation" aria-label="Documentation and components">
            @for (section of sections(); track section.title) {
                <div class="docs-navigation__group">
                    <h2>{{ section.title }}</h2>
                    @for (link of section.links; track link.path) {
                        <a
                            #guide
                            [routerLink]="link.path"
                            routerLinkActive="is-active"
                            [routerLinkActiveOptions]="matchPage"
                            ariaCurrentWhenActive="page"
                            (isActiveChange)="updateActiveLink($event, guide)"
                            (click)="navigate.emit()"
                        >
                            {{ link.title }}
                        </a>
                    }
                </div>
            }
            @for (group of groups; track group.path) {
                <details class="docs-navigation__group" open>
                    <summary>{{ group.title }}</summary>
                    @for (component of group.components; track component.name) {
                        <a
                            #item
                            [routerLink]="['/components', component.name]"
                            routerLinkActive="is-active"
                            [routerLinkActiveOptions]="matchPage"
                            ariaCurrentWhenActive="page"
                            (isActiveChange)="updateActiveLink($event, item)"
                            (click)="navigate.emit()"
                        >
                            {{ component.title }}
                            @if (newFamilies.has(component.name)) {
                                <span class="navigation-new" title="New">
                                    <span class="sr-only">New</span>
                                </span>
                            }
                        </a>
                    }
                </details>
            }
        </nav>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
    readonly navigate = output<void>();

    /**
     * The mobile menu already lists the main sections above the catalog. Skip duplicate links
     * and keep the guides in order.
     */
    readonly mobile = input(false);
    protected readonly sections = computed(() => {
        if (!this.mobile()) return DOC_GROUPS;
        return DOC_GROUPS.map(({ title, links }) => ({
            title,
            links: links.filter((link) => !MAIN_LINKS.some((main) => main.path === link.path)),
        }));
    });
    protected readonly newFamilies = NEW_FAMILIES;
    protected readonly groups = CATALOG_GROUPS;
    protected readonly matchPage: IsActiveMatchOptions = {
        paths: 'exact',
        queryParams: 'ignored',
        fragment: 'ignored',
        matrixParams: 'ignored',
    };
    private readonly activeLink = signal<HTMLAnchorElement | null>(null);

    /**
     * If navigation happens on mobile, wait for the desktop sidebar to appear. Angular stops
     * observing when the route changes or the menu is destroyed. Once the link is visible,
     * later resizes preserve the user's scroll position.
     */
    constructor() {
        afterRenderEffect((onCleanup) => {
            const link = this.activeLink();
            const sidebar = link?.closest<HTMLElement>('.site-sidebar');
            if (!link || !sidebar) {
                return;
            }
            if (sidebar.clientHeight) {
                this.revealLink(sidebar, link);
                return;
            }
            const view = sidebar.ownerDocument.defaultView;
            if (!view?.ResizeObserver) {
                return;
            }
            const observer = new view.ResizeObserver(() => {
                if (!sidebar.clientHeight) {
                    return;
                }
                observer.disconnect();
                if (this.activeLink() === link) {
                    this.revealLink(sidebar, link);
                }
            });
            observer.observe(sidebar);
            onCleanup(() => observer.disconnect());
        });
    }

    /**
     * Tracks the active link regardless of the order of route notifications. Deactivating a
     * previous link must leave the new target intact.
     *
     * @param active Current route match reported by RouterLinkActive.
     * @param link Link in the guide or component list.
     */
    protected updateActiveLink(active: boolean, link: HTMLAnchorElement): void {
        if (active) {
            this.activeLink.set(link);
        } else if (this.activeLink() === link) {
            this.activeLink.set(null);
        }
    }

    /**
     * Expands the group and reveals a hidden link with its neighbors. For a partially visible
     * link, scrolls the list just far enough to show the clipped portion.
     *
     * @param sidebar Visible scroll area of the catalog sidebar.
     * @param link Link for the current route.
     */
    private revealLink(sidebar: HTMLElement, link: HTMLAnchorElement): void {
        const group = link.closest('details');
        if (group && !group.open) {
            group.open = true;
        }
        const bounds = sidebar.getBoundingClientRect();
        const item = link.getBoundingClientRect();
        if (item.bottom <= bounds.top || item.top >= bounds.bottom) {
            sidebar.scrollTop += item.top - bounds.top - (bounds.height - item.height) / 2;
        } else if (item.top < bounds.top) {
            sidebar.scrollTop -= Math.ceil(bounds.top - item.top);
        } else if (item.bottom > bounds.bottom) {
            sidebar.scrollTop += Math.ceil(item.bottom - bounds.bottom);
        }
    }
}

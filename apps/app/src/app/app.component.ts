import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    InjectionToken,
    computed,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { DOCUMENT, Location, ViewportScroller } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { ThemeService } from '@ui/core/theme';
import { focusFirstUiTabStopOrPanel } from '@ui/utils/focus';
import { UiTooltipProviderComponent } from '@ui/components/tooltip';
import {
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogTitleComponent,
} from '@ui/components/dialog';
import { CatalogSearchComponent } from './demo/catalog-search.component';
import { PageFragmentDirective } from './demo/page-fragment.directive';
import { SidebarComponent } from './demo/sidebar.component';
import { DEMO_SECTIONS, DESIGN_LINKS, MAIN_LINKS } from './demo/navigation';

/**
 * The docs server and its browser client both opt into sidebar hydration. The client-only
 * showcase uses the same navigation component without requesting server-rendered content.
 */
export const HYDRATE_SIDEBAR = new InjectionToken<boolean>('Hydrate the documentation sidebar');

/**
 * Coordinates navigation, search, and theme controls across routes. Docs and examples share a
 * sidebar that extends to the footer. Load the catalog when the sidebar appears or the user
 * opens the menu on the home page or in a builder. Match the requested layout before the first
 * lazy route resolves so hydration preserves the server-rendered sidebar gutter.
 */
@Component({
    selector: 'iex-root',
    imports: [
        RouterLink,
        RouterOutlet,
        SidebarComponent,
        PageFragmentDirective,
        UiTooltipProviderComponent,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        CatalogSearchComponent,
    ],
    host: {
        '[class.site-home]': 'isHome()',
        '[class.site-docs]': 'hasSidebar()',
        '(document:keydown)': 'onShortcut($event)',
    },
    templateUrl: './app.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
    protected readonly hydrateSidebar = inject(HYDRATE_SIDEBAR, { optional: true }) ?? false;
    protected readonly mainLinks = MAIN_LINKS.filter((link) => link.path !== '/');
    protected readonly mobileLinks = MAIN_LINKS;
    protected readonly designLinks = DESIGN_LINKS;
    /**
     * Router.url starts at the root until navigation completes. Angular Location already
     * has the request path, relative to the base href, on both the server and the client.
     */
    protected readonly currentPath = signal(inject(Location).path().split(/[?#]/)[0] || '/');
    protected readonly menuOpen = signal(false);
    protected readonly searchOpen = signal(false);
    protected readonly isHome = computed(() => this.currentPath() === '/');
    protected readonly isDesigner = computed(() =>
        this.designLinks.some((link) => link.path === this.currentPath()),
    );
    protected readonly hasSidebar = computed(() => !this.isHome() && !this.isDesigner());
    protected readonly theme = inject(ThemeService);
    private readonly router = inject(Router);
    private readonly document = inject(DOCUMENT);
    private readonly searchDialog = viewChild<UiDialogComponent>('searchDialog');
    private readonly menuDialog = viewChild<UiDialogComponent>('menuDialog');

    /**
     * Offsets anchor jumps by the sticky header's actual height and closes panels when the page
     * changes. The subscription ends when Angular destroys the root component.
     */
    constructor() {
        // ViewportScroller ignores CSS scroll-padding. Measure the header on desktop and mobile
        // so deep links leave the target heading visible.
        inject(ViewportScroller).setOffset(() => {
            const header = this.document.querySelector<HTMLElement>('.site-header');
            return [0, (header?.getBoundingClientRect().height ?? 64) + 24];
        });
        this.router.events
            .pipe(
                filter((event) => event instanceof NavigationEnd),
                takeUntilDestroyed(inject(DestroyRef)),
            )
            .subscribe(() => this.updateRoute());
    }

    /**
     * Removes the query string and fragment from a URL. The header works while the first lazy
     * route loads, so keep any panels the user opens through the first NavigationEnd.
     */
    private updateRoute(): void {
        this.currentPath.set(this.router.url.split(/[?#]/)[0] ?? '/');
        if (!this.router.lastSuccessfulNavigation()?.previousNavigation) {
            return;
        }
        this.menuOpen.set(false);
        this.searchOpen.set(false);
    }

    /**
     * Identifies the active section in the header and mobile menu. Examples have top-level
     * routes. The theme editor and guide both belong to Themes.
     *
     * @param path Destination of a top-level navigation link.
     * @returns Whether the link represents the current page.
     */
    protected isNavigationActive(path: string): boolean {
        const current = this.currentPath();
        if (path === '/examples') {
            return (
                current === path || DEMO_SECTIONS.some((section) => current === '/' + section.path)
            );
        }
        if (
            current === '/docs/theming' ||
            current === '/docs/theme-builder' ||
            current === '/design-showcase'
        ) {
            return path === '/docs/theming';
        }
        if (path === '/docs/introduction') {
            return current.startsWith('/docs/');
        }
        return current === path || (path !== '/' && current.startsWith(`${path}/`));
    }

    /**
     * Closes open panels before navigating to a search result. A page change cancels focus
     * restoration to the previous link.
     *
     * @param path URL of the selected guide or component.
     */
    protected navigate(path: string): void {
        this.searchDialog()?.closeDialog({ restoreFocus: false });
        this.menuDialog()?.closeDialog({ restoreFocus: false });
        void this.router.navigateByUrl(path);
    }

    /**
     * Opens search from the header or a keyboard shortcut and closes the mobile menu. If focus
     * was inside the menu, save its trigger as the return target because the link will leave
     * the DOM.
     *
     * @param trigger Element to focus when the user presses Escape.
     */
    protected openSearch(trigger: EventTarget | null): void {
        const menu = this.menuDialog();
        const returnTarget =
            trigger instanceof HTMLElement && menu?.contains(trigger)
                ? menu.getTriggerElement()
                : trigger;
        menu?.closeDialog({ restoreFocus: false });
        this.openHeaderDialog(this.searchDialog(), returnTarget);
    }

    /**
     * Moves focus directly from search to the mobile menu.
     *
     * @param trigger Navigation button in the header.
     */
    protected openMenu(trigger: EventTarget | null): void {
        this.searchDialog()?.closeDialog({ restoreFocus: false });
        this.openHeaderDialog(this.menuDialog(), trigger);
    }

    /**
     * Opens the dialog directly to keep its model and two-way binding in sync across a close
     * and reopen in the same frame. A visible panel keeps its view and focus.
     *
     * @param dialog Header dialog once Angular has created its view.
     * @param trigger External control that requested the dialog.
     */
    private openHeaderDialog(
        dialog: UiDialogComponent | undefined,
        trigger: EventTarget | null,
    ): void {
        if (!dialog) {
            return;
        }
        if (trigger instanceof HTMLElement && !dialog.contains(trigger)) {
            dialog.registerTrigger(trigger);
        }
        dialog.openDialog();
        const panel = this.document.getElementById(dialog.getContentId());
        if (panel && !panel.inert && dialog.isOpen()) {
            focusFirstUiTabStopOrPanel(panel);
        }
    }

    /**
     * Closes the mobile catalog and returns focus to the header button.
     */
    protected closeMenu(): void {
        this.menuDialog()?.closeDialog();
    }

    /**
     * Toggles search with Ctrl+K or ⌘K. Leaves key repeats, IME composition, and shortcuts
     * handled by nested controls alone.
     *
     * @param event Key event from the current document.
     */
    protected onShortcut(event: KeyboardEvent): void {
        // Respect IME input and shortcuts already handled by a nested control.
        if (event.defaultPrevented || event.isComposing || event.repeat) {
            return;
        }
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            if (this.searchOpen()) {
                this.searchDialog()?.closeDialog();
            } else {
                this.openSearch(this.document.activeElement);
            }
        }
    }
}

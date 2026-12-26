import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIconComponent } from '@ui/utils';
import {
    ArrowUpRight,
    Brush,
    ChevronRight,
    Code,
    List,
    Minimize2,
    Palette,
    Pin,
    Puzzle,
    Terminal,
} from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiNavigationMenuComponent,
    UiNavigationMenuContentComponent,
    UiNavigationMenuIndicatorComponent,
    UiNavigationMenuItemComponent,
    UiNavigationMenuLinkDirective,
    UiNavigationMenuListComponent,
    UiNavigationMenuTriggerComponent,
} from '@ui/components/navigation-menu';
import {
    UiToolbarActionsComponent,
    UiToolbarBrandComponent,
    UiToolbarComponent,
    UiToolbarMainComponent,
    UiToolbarNavComponent,
    UiToolbarShellComponent,
    UiToolbarTopbarComponent,
} from '@ui/components/toolbar';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Shows a header inside a separately scrolling documentation page. Sticky positioning stays
 * within the example. Links open real demo routes, and settings remain local.
 * The available width determines which artwork fits the home link independently of row density.
 */
@Component({
    selector: 'iex-toolbar-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiIconComponent,
        RouterLink,
        UiButtonComponent,
        UiToolbarComponent,
        UiToolbarShellComponent,
        UiToolbarTopbarComponent,
        UiToolbarMainComponent,
        UiToolbarBrandComponent,
        UiToolbarNavComponent,
        UiNavigationMenuComponent,
        UiNavigationMenuListComponent,
        UiNavigationMenuItemComponent,
        UiNavigationMenuTriggerComponent,
        UiNavigationMenuContentComponent,
        UiNavigationMenuLinkDirective,
        UiNavigationMenuIndicatorComponent,
        UiToolbarActionsComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            class="example-card-host--wide"
            title="Toolbar"
            description="Change the header density, browse a long menu or pin the header while scrolling."
            packageName="@ui/components/toolbar"
        >
            <div class="toolbar-example">
                <div class="settings" role="group" aria-label="Header settings">
                    @for (option of settings; track option.label) {
                        <button
                            type="button"
                            [attr.aria-label]="option.label"
                            [attr.aria-pressed]="option.enabled()"
                            (click)="option.enabled.set(!option.enabled())"
                        >
                            <ui-icon aria-hidden="true" [icon]="option.icon" />
                            {{ option.text }}
                        </button>
                    }
                </div>

                <section
                    class="viewport"
                    [class.pinned]="pinned()"
                    [class.compact]="compact()"
                    tabindex="0"
                    aria-label="Documentation preview"
                >
                    <ui-toolbar
                        [compact]="compact()"
                        [class]="pinned() ? '!sticky !top-0 !z-10' : '!relative !top-auto !z-auto'"
                    >
                        <ui-toolbar-shell
                            [compact]="compact()"
                            class="rounded-none lg:rounded-none border-x-0 border-t-0"
                        >
                            <ui-toolbar-topbar [collapsed]="compact()" [desktopOnly]="false">
                                <div class="meta">
                                    <span>Developer resources</span>
                                    <a
                                        class="pointer-coarse:inline-flex pointer-coarse:min-h-6 pointer-coarse:items-center"
                                        routerLink="/docs/introduction"
                                    >
                                        Help
                                    </a>
                                </div>
                            </ui-toolbar-topbar>
                            <ui-toolbar-main [compact]="compact()">
                                <ui-toolbar-brand>
                                    <!-- Copy apps/app/public/brand into public/brand or use your own SVG files. -->
                                    <a class="brand" routerLink="/" aria-label="iEX UI home">
                                        <svg
                                            class="wordmark"
                                            aria-hidden="true"
                                            viewBox="0 0 108 32"
                                        >
                                            <use href="brand/logo.svg#iex-ui" />
                                        </svg>
                                        <svg class="mark" aria-hidden="true" viewBox="0 0 24 24">
                                            <use href="brand/icon.svg#iex-mark" />
                                        </svg>
                                    </a>
                                </ui-toolbar-brand>
                                <ui-toolbar-nav [compact]="compact()" [desktopOnly]="false">
                                    <ui-navigation-menu aria-label="Header navigation">
                                        <ui-navigation-menu-list>
                                            <ui-navigation-menu-item value="library">
                                                <ui-navigation-menu-trigger>
                                                    Menu
                                                </ui-navigation-menu-trigger>
                                                <ui-navigation-menu-content
                                                    origin="center"
                                                    class="w-48"
                                                    [sideOffset]="10"
                                                >
                                                    @for (item of menu(); track item.route) {
                                                        <a
                                                            uiNavigationMenuLink
                                                            [routerLink]="item.route"
                                                            exact
                                                        >
                                                            {{ item.title }}
                                                        </a>
                                                    }
                                                </ui-navigation-menu-content>
                                            </ui-navigation-menu-item>
                                        </ui-navigation-menu-list>
                                        <ui-navigation-menu-indicator />
                                    </ui-navigation-menu>
                                </ui-toolbar-nav>
                                <ui-toolbar-actions [compact]="compact()">
                                    <a uiButton size="sm" routerLink="/docs/installation">
                                        Install
                                        <ui-icon aria-hidden="true" [icon]="icons.install" />
                                    </a>
                                </ui-toolbar-actions>
                            </ui-toolbar-main>
                        </ui-toolbar-shell>
                    </ui-toolbar>
                    <nav aria-label="Guides" class="guides">
                        @for (guide of guides; track guide.route) {
                            <a [routerLink]="guide.route">
                                <ui-icon aria-hidden="true" [icon]="guide.icon" />
                                <span>{{ guide.title }}</span>
                                <ui-icon class="arrow" aria-hidden="true" [icon]="icons.next" />
                            </a>
                        }
                    </nav>
                </section>
            </div>
        </iex-example-card>
    `,
    styles: `
        .toolbar-example {
            container: toolbar-example / inline-size;
            display: grid;
            gap: 1rem;
            width: 100%;
            min-width: 0;
            grid-template-columns: minmax(0, 1fr);
        }

        .settings {
            display: flex;
            justify-content: center;
            gap: 0.5rem;
        }

        .settings button,
        .brand {
            display: inline-flex;
            justify-content: center;
            align-items: center;
            white-space: nowrap;
            gap: 0.5rem;
        }

        .settings button {
            min-height: 2.125rem;
            padding-inline: 0.75rem;
            font-size: 0.8125rem;
            font-weight: 500;
            border: 1px solid var(--border);
            border-radius: 0.5rem;
            color: var(--foreground);
            background: var(--background);
            box-shadow: 0 1px 2px rgb(0 0 0 / 5%);
        }

        .settings button:hover,
        .guides a:hover {
            background: var(--accent);
            color: var(--accent-foreground);
        }

        .settings button[aria-pressed='true'] {
            background: var(--foreground);
            border-color: var(--foreground);
            color: var(--background);
        }

        .viewport {
            /* Show three complete rows in the regular header and four in compact mode. */
            height: 15rem;
            overflow: auto;
            overscroll-behavior: contain;
            border: 1px solid var(--border);
            border-radius: 0.75rem;
            background: var(--background);
            scrollbar-width: thin;
        }

        .viewport.pinned {
            scroll-padding-block-start: 6.5rem;
        }

        .viewport.pinned.compact {
            scroll-padding-block-start: 4rem;
        }

        .meta {
            display: flex;
            width: 100%;
            align-items: center;
            justify-content: space-between;
            gap: 0.5rem;
            color: var(--toolbar-muted-foreground);
            font-size: 0.75rem;
        }

        .meta a {
            color: var(--toolbar-foreground);
            text-underline-offset: 0.1875rem;
        }

        .meta a:hover {
            text-decoration: underline;
        }

        .brand {
            min-block-size: 2rem;
        }

        .wordmark {
            inline-size: 5.0625rem;
            block-size: 1.5rem;
        }

        .mark {
            display: none;
            inline-size: 2rem;
            block-size: 2rem;
        }

        .guides {
            padding: 0.5rem;
        }

        .guides a {
            display: grid;
            grid-template-columns: 1.25rem minmax(0, 1fr) auto;
            align-items: center;
            gap: 0.625rem;
            padding-inline: 0.75rem;
            min-height: 2.5rem;
            border-radius: 0.5rem;
            font-size: 0.875rem;
            font-weight: 500;
        }

        .guides ui-icon {
            text-align: center;
            color: var(--muted-foreground);
        }

        .arrow {
            font-size: 0.6875rem;
        }

        .arrow:dir(rtl) {
            transform: rotate(180deg);
        }

        @container toolbar-example (width < 23rem) {
            .settings {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 0.25rem;
            }

            .settings button {
                min-width: 0;
                overflow-wrap: anywhere;
                white-space: normal;
                padding-inline: 0.125rem;
                font-size: 0.75rem;
            }

            .settings ui-icon,
            .wordmark,
            ui-toolbar-actions ui-icon {
                display: none;
            }

            .mark {
                display: block;
            }
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToolbarDetailedExamplesComponent {
    protected readonly compact = signal(false);
    protected readonly longMenu = signal(false);
    protected readonly pinned = signal(false);
    protected readonly icons = { install: ArrowUpRight, next: ChevronRight };
    protected readonly settings = [
        {
            text: 'Compact',
            label: 'Compact mode',
            icon: Minimize2,
            enabled: this.compact,
        },
        { text: 'Long menu', label: 'Long menu', icon: List, enabled: this.longMenu },
        { text: 'Pin header', label: 'Pin header', icon: Pin, enabled: this.pinned },
    ] as const;
    private readonly sections = [
        { title: 'Components', route: '/components' },
        { title: 'Examples', route: '/examples' },
        { title: 'Themes', route: '/docs/theming' },
    ] as const;
    private readonly components = [
        { title: 'Accordion', route: '/components/accordion' },
        { title: 'Button', route: '/components/button' },
        { title: 'Calendar', route: '/components/calendar' },
        { title: 'Chart', route: '/components/chart' },
        { title: 'Combobox', route: '/components/combobox' },
        { title: 'Dialog', route: '/components/dialog' },
        { title: 'Sidebar', route: '/components/sidebar' },
        { title: 'Tabs', route: '/components/tabs' },
        { title: 'Tree', route: '/components/tree' },
    ] as const;
    /**
     * Extends the fixed section list with examples only when the mode changes. Shared links
     * keep their DOM nodes and RouterLink state.
     */
    protected readonly menu = computed(() =>
        this.longMenu() ? [...this.sections, ...this.components] : this.sections,
    );

    protected readonly guides = [
        { title: 'Theme Builder', route: '/docs/theme-builder', icon: Brush },
        { title: 'CLI and Registry', route: '/docs/cli', icon: Terminal },
        { title: 'Installation', route: '/docs/installation', icon: Code },
        { title: 'UI SDK', route: '/docs/ui-sdk', icon: Puzzle },
        { title: 'Theming', route: '/docs/theming', icon: Palette },
    ] as const;
}

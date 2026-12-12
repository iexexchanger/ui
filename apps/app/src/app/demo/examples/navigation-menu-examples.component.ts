import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIconComponent } from '@ui/utils';
import {
    Code,
    Download,
    Layers,
    LayoutGrid,
    MoveHorizontal,
    MoveVertical,
    Palette,
    Terminal,
} from '@lucide/icons';
import {
    UiNavigationMenuComponent,
    UiNavigationMenuContentComponent,
    UiNavigationMenuIndicatorComponent,
    UiNavigationMenuItemComponent,
    UiNavigationMenuLinkDirective,
    UiNavigationMenuListComponent,
    type UiNavigationMenuOrientation,
    UiNavigationMenuTriggerComponent,
} from '@ui/components/navigation-menu';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Links to live demo pages. Settings change the orientation of the existing menu and
 * demonstrate how navigation skips a disabled branch. Text direction follows the surrounding
 * preview, including RTL.
 */
@Component({
    selector: 'iex-navigation-menu-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiIconComponent,
        RouterLink,
        UiNavigationMenuComponent,
        UiNavigationMenuListComponent,
        UiNavigationMenuItemComponent,
        UiNavigationMenuTriggerComponent,
        UiNavigationMenuContentComponent,
        UiNavigationMenuLinkDirective,
        UiNavigationMenuIndicatorComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Navigation Menu"
            description="Explore grouped links with the mouse or keyboard in a header or sidebar."
            packageName="@ui/components/navigation-menu"
        >
            <div class="menu-example">
                <div class="menu-settings">
                    <div class="orientation" role="group" aria-label="Menu orientation">
                        @for (option of orientations; track option.value) {
                            <button
                                type="button"
                                [attr.aria-pressed]="orientation() === option.value"
                                (click)="orientation.set(option.value)"
                            >
                                <ui-icon [icon]="option.icon" aria-hidden="true" />
                                {{ option.label }}
                            </button>
                        }
                    </div>
                    <label>
                        <input
                            #disabled
                            type="checkbox"
                            [checked]="guidesDisabled()"
                            (change)="guidesDisabled.set(disabled.checked)"
                        />
                        Disable Guides
                    </label>
                </div>

                <div class="menu-stage" [class.menu-stage--vertical]="orientation() === 'vertical'">
                    <ui-navigation-menu
                        aria-label="Navigation example"
                        [orientation]="orientation()"
                    >
                        <ui-navigation-menu-list>
                            @for (section of sections; track section.id) {
                                <ui-navigation-menu-item
                                    [value]="section.id"
                                    [disabled]="section.id === 'guides' && guidesDisabled()"
                                >
                                    <ui-navigation-menu-trigger>
                                        {{ section.label }}
                                    </ui-navigation-menu-trigger>
                                    <ui-navigation-menu-content
                                        class="w-56"
                                        origin="center"
                                        [sideOffset]="10"
                                    >
                                        @for (entry of section.entries; track entry.route) {
                                            <a
                                                uiNavigationMenuLink
                                                [routerLink]="entry.route"
                                                exact
                                            >
                                                <ui-icon
                                                    [icon]="entry.icon"
                                                    class="w-4 text-center text-muted-foreground"
                                                    aria-hidden="true"
                                                />
                                                {{ entry.label }}
                                            </a>
                                        }
                                    </ui-navigation-menu-content>
                                </ui-navigation-menu-item>
                            }
                            <ui-navigation-menu-item value="docs">
                                <a uiNavigationMenuLink routerLink="/docs" exact>Docs</a>
                            </ui-navigation-menu-item>
                        </ui-navigation-menu-list>
                        <ui-navigation-menu-indicator />
                    </ui-navigation-menu>

                    <div class="menu-keys">
                        <span>
                            <kbd dir="ltr">
                                {{ orientation() === 'horizontal' ? '← →' : '↑ ↓' }}
                            </kbd>
                            Move
                        </span>
                        <span>
                            <kbd>Enter</kbd>
                            Open
                        </span>
                        <span>
                            <kbd>Esc</kbd>
                            Close
                        </span>
                    </div>
                </div>
            </div>
        </iex-example-card>
    `,
    styles: `
        .menu-example {
            display: grid;
            container: navigation-example / inline-size;
            grid-template-columns: minmax(0, 1fr);
            min-width: 0;
            width: 100%;
            gap: 1.125rem;
        }

        .menu-stage {
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            gap: 1.5rem;
        }

        ui-navigation-menu {
            margin-inline: auto;
        }

        .menu-settings {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 0.625rem 1rem;
            font-size: 0.8125rem;
            border-block-end: 1px solid var(--border);
            padding-block-end: 1rem;
        }

        .menu-keys {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            justify-self: center;
            width: min(100%, 16rem);
            padding-block: 0.25rem 1rem;
            color: var(--muted-foreground);
            font-size: 0.75rem;
        }

        .menu-stage:has([aria-expanded='true']) .menu-keys {
            visibility: hidden;
        }

        .menu-keys span,
        .menu-settings label,
        .orientation button {
            display: inline-flex;
            gap: 0.375rem;
            align-items: center;
        }

        .menu-keys span {
            flex-direction: column;
        }

        .menu-keys kbd {
            padding: 0.125rem 0.3125rem;
            border: 1px solid var(--border);
            border-radius: 0.3125rem;
            background: var(--muted);
            color: var(--foreground);
            font-size: 0.6875rem;
            line-height: 1rem;
        }

        .orientation {
            display: inline-flex;
            flex-wrap: wrap;
            padding: 0.1875rem;
            background: var(--muted);
            border-radius: 0.5rem;
            gap: 0.125rem;
        }

        .orientation button {
            min-height: 2rem;
            padding-inline: 0.625rem;
            color: var(--muted-foreground);
            font-weight: 500;
            border-radius: 0.375rem;
        }

        .orientation button[aria-pressed='true'] {
            background: var(--background);
            color: var(--foreground);
            box-shadow: 0 1px 3px rgb(0 0 0 / 0.1);
        }

        .menu-settings label {
            min-height: 2rem;
            cursor: pointer;
        }

        .menu-settings input {
            width: 1rem;
            height: 1rem;
            accent-color: var(--primary);
        }

        @container navigation-example (width < 22rem) {
            .menu-settings {
                justify-content: center;
                gap: 0.25rem;
                padding-block-end: 0.5rem;
            }
        }

        @container navigation-example (width >= 25rem) {
            .menu-stage--vertical {
                grid-template-columns: 10rem minmax(0, 1fr);
                align-items: center;
                gap: 1rem;
                padding-inline: 1rem;
            }

            .menu-stage--vertical .menu-keys {
                grid-template-columns: 1fr;
                gap: 0.75rem;
                width: 6.5rem;
                padding: 0;
            }

            .menu-stage--vertical .menu-keys span {
                flex-direction: row;
                justify-content: space-between;
            }
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavigationMenuDetailedExamplesComponent {
    protected readonly orientation = signal<UiNavigationMenuOrientation>('horizontal');
    protected readonly guidesDisabled = signal(false);
    protected readonly orientations = [
        { value: 'horizontal', label: 'Horizontal', icon: MoveHorizontal },
        { value: 'vertical', label: 'Vertical', icon: MoveVertical },
    ] as const;

    protected readonly sections = [
        {
            id: 'products',
            label: 'Products',
            entries: [
                { label: 'Components', route: '/components', icon: Layers },
                { label: 'Examples', route: '/examples', icon: LayoutGrid },
                { label: 'Theme Builder', route: '/docs/theme-builder', icon: Palette },
            ],
        },
        {
            id: 'guides',
            label: 'Guides',
            entries: [
                { label: 'Installation', route: '/docs/installation', icon: Download },
                { label: 'CLI and Registry', route: '/docs/cli', icon: Terminal },
                { label: 'UI SDK', route: '/docs/ui-sdk', icon: Code },
            ],
        },
    ] as const;
}

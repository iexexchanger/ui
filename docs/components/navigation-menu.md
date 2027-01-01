# Navigation Menu

Organize navigation links into expandable sections.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add navigation-menu` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add navigation-menu` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add navigation-menu` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add navigation-menu` | `bun install` |

Import from `@ui/components/navigation-menu`.

## Anatomy

- `ui-navigation-menu` → [`UiNavigationMenuComponent`](../../packages/ui/components/navigation-menu/navigation-menu.component.ts)
- `ui-navigation-menu-list` → [`UiNavigationMenuListComponent`](../../packages/ui/components/navigation-menu/navigation-menu-list.component.ts)
- `ui-navigation-menu-item` → [`UiNavigationMenuItemComponent`](../../packages/ui/components/navigation-menu/navigation-menu-item.component.ts)
- `ui-navigation-menu-trigger` → [`UiNavigationMenuTriggerComponent`](../../packages/ui/components/navigation-menu/navigation-menu-trigger.component.ts)
- `ui-navigation-menu-content` → [`UiNavigationMenuContentComponent`](../../packages/ui/components/navigation-menu/navigation-menu-content.component.ts)
- `a[uiNavigationMenuLink], button[uiNavigationMenuLink]` → [`UiNavigationMenuLinkDirective`](../../packages/ui/components/navigation-menu/navigation-menu-link.directive.ts)
- `ui-navigation-menu-indicator` → [`UiNavigationMenuIndicatorComponent`](../../packages/ui/components/navigation-menu/navigation-menu-indicator.component.ts)

## API

### UiNavigationMenuComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string&gt; | Unique DOM ID prefix. An explicit ID keeps server and client rendering in sync. |
| aria-label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for the navigation region and its list. |
| defaultValue | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Item to open initially. Applied once after input initialization. |
| value | model | import("@angular/core").ModelSignal&lt;string \| null&gt; | Controlled value of the open item. `null` closes all panels. |
| orientation | input | import("@angular/core").InputSignal&lt;UiNavigationMenuOrientation&gt; | Top-level orientation determines how the arrow keys navigate. |
| delayDuration | input | import("@angular/core").InputSignal&lt;number&gt; | Delay in milliseconds before hover opens a panel. |
| closeDelay | input | import("@angular/core").InputSignal&lt;number&gt; | Delay in milliseconds before closing after the mouse leaves. |
| disableHoverTrigger | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables hover activation while preserving keyboard navigation. |
| disableClickTrigger | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables click-to-toggle behavior. |
| disablePointerLeaveClose | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps the menu open when the pointer leaves. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes that extend the default layout. |

### UiNavigationMenuListComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiNavigationMenuItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | Public value of the item. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents the item from opening or activating. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiNavigationMenuTriggerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Additional classes supplied to the component. |
| active | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Active state supplied by the caller. |
| showChevron | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows the built-in decorative arrow. |

### UiNavigationMenuContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Additional positioning classes, such as a preferred panel width. |
| sideOffset | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Nonnegative gap between the trigger and panel, in CSS pixels. |
| origin | input | import("@angular/core").InputSignal&lt;UiNavigationMenuContentOrigin&gt; | Alignment follows text direction and adjusts near viewport edges. |
| showArrow | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Toggles the decorative arrow without affecting placement. |

### UiNavigationMenuLinkDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| active | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Active state supplied by the caller. |
| variant | input | import("@angular/core").InputSignal&lt;UiNavigationMenuLinkVariant&gt; | Visual style for a navigation row or a card inside the panel. |
| autoRouteActive | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to track `routerLink` automatically. |
| exact | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Requires an exact route match instead of a prefix match. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiNavigationMenuIndicatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Enter`, `Escape`, `Home`, `Space`, `Tab`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/navigation-menu-examples.component.ts) for imports, state, and event handlers.

```html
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
        <label uiLabel>
            <ui-checkbox [(checked)]="guidesDisabled" />
            Disable Guides
        </label>
    </div>

    <div class="menu-stage" [class.menu-stage--vertical]="orientation() === 'vertical'">
        <ui-navigation-menu aria-label="Navigation example" [orientation]="orientation()">
            <ui-navigation-menu-list>
                @for (section of sections; track section.id) {
                    <ui-navigation-menu-item
                        [value]="section.id"
                        [disabled]="section.id === 'guides' && guidesDisabled()"
                    >
                        <ui-navigation-menu-trigger>
                            {{ section.label }}
                        </ui-navigation-menu-trigger>
                        <ui-navigation-menu-content class="w-56" origin="center" [sideOffset]="10">
                            @for (entry of section.entries; track entry.route) {
                                <a uiNavigationMenuLink [routerLink]="entry.route" exact>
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
```

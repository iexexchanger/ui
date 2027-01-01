# Toolbar

Group tools and commands with keyboard navigation.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add toolbar` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add toolbar` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add toolbar` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add toolbar` | `bun install` |

Import from `@ui/components/toolbar`.

## Anatomy

- `ui-toolbar` → [`UiToolbarComponent`](../../packages/ui/components/toolbar/toolbar.component.ts)
- `ui-toolbar-shell` → [`UiToolbarShellComponent`](../../packages/ui/components/toolbar/toolbar-shell.component.ts)
- `ui-toolbar-topbar` → [`UiToolbarTopbarComponent`](../../packages/ui/components/toolbar/toolbar-topbar.component.ts)
- `ui-toolbar-main` → [`UiToolbarMainComponent`](../../packages/ui/components/toolbar/toolbar-main.component.ts)
- `ui-toolbar-brand` → [`UiToolbarBrandComponent`](../../packages/ui/components/toolbar/toolbar-brand.component.ts)
- `ui-toolbar-nav` → [`UiToolbarNavComponent`](../../packages/ui/components/toolbar/toolbar-nav.component.ts)
- `ui-toolbar-actions` → [`UiToolbarActionsComponent`](../../packages/ui/components/toolbar/toolbar-actions.component.ts)
- `ui-toolbar-overflow` → [`UiToolbarOverflowComponent`](../../packages/ui/components/toolbar/toolbar-overflow.component.ts)

## API

### UiToolbarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| compact | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Compact header state after scrolling. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiToolbarShellComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| compact | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Compact header state after scrolling. |
| blurred | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blurs the shell background in compact mode. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiToolbarTopbarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| collapsed | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Collapses the bar and disables interaction with its contents. |
| desktopOnly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows the bar at widths of 1,024 pixels and above. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiToolbarMainComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| compact | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Compact header state after scrolling. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiToolbarBrandComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiToolbarNavComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| compact | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Exposes compact mode through `data-compact` for custom styling. Alignment stays fixed so items remain in place during scrolling. |
| desktopOnly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows navigation at widths of 1,024 pixels and above. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiToolbarActionsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| compact | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Compact header state after scrolling. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiToolbarOverflowComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| actions | input | import("@angular/core").InputSignal&lt;readonly UiToolbarAction[]&gt; | Commands in reading order. Use unique, stable IDs. Unspecified priorities default to zero. |
| moreLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Visible, localized name for the overflow menu button. |
| invoked | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | Emits a stable ID once per enabled row button or menu item activation. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/toolbar-examples.component.ts) for imports, state, and event handlers.

```html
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
                            <svg class="wordmark" aria-hidden="true" viewBox="0 0 108 32">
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
                                    <ui-navigation-menu-trigger>Menu</ui-navigation-menu-trigger>
                                    <ui-navigation-menu-content
                                        origin="center"
                                        class="w-48"
                                        [sideOffset]="10"
                                    >
                                        @for (item of menu(); track item.route) {
                                            <a uiNavigationMenuLink [routerLink]="item.route" exact>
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
```

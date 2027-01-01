# Sidebar

Put navigation in a side panel that can collapse to save space.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add sidebar` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add sidebar` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add sidebar` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add sidebar` | `bun install` |

Import from `@ui/components/sidebar`.

## Anatomy

- `ui-sidebar` → [`UiSidebarComponent`](../../packages/ui/components/sidebar/sidebar.component.ts)
- `[uiSidebarIcon]` → [`UiSidebarIconDirective`](../../packages/ui/components/sidebar/sidebar-link.component.ts)
- `a[uiSidebarLink],button[uiSidebarLink],a[uiSidebarMenuButton],button[uiSidebarMenuButton],a[uiSidebarMenuSubButton],button[uiSidebarMenuSubButton]` → [`UiSidebarLinkComponent`](../../packages/ui/components/sidebar/sidebar-link.component.ts)
- `ui-sidebar-provider, [uiSidebarProvider]` → [`UiSidebarProviderComponent`](../../packages/ui/components/sidebar/sidebar-controls.ts)
- `[uiSidebarInset]` → [`UiSidebarInsetDirective`](../../packages/ui/components/sidebar/sidebar-controls.ts)
- `button[uiSidebarTrigger]` → [`UiSidebarTriggerDirective`](../../packages/ui/components/sidebar/sidebar-controls.ts)
- `button[uiSidebarRail]` → [`UiSidebarRailDirective`](../../packages/ui/components/sidebar/sidebar-controls.ts)
- `[uiSidebarHeader]` → [`UiSidebarHeaderDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `[uiSidebarFooter]` → [`UiSidebarFooterDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `[uiSidebarContent]` → [`UiSidebarContentDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `hr[uiSidebarSeparator]` → [`UiSidebarSeparatorDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `input[uiSidebarInput]` → [`UiSidebarInputDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `[uiSidebarGroup]` → [`UiSidebarGroupDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `[uiSidebarGroupLabel]` → [`UiSidebarGroupLabelDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `button[uiSidebarGroupAction]` → [`UiSidebarGroupActionDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `[uiSidebarGroupContent]` → [`UiSidebarGroupContentDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `ul[uiSidebarMenu]` → [`UiSidebarMenuDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `li[uiSidebarMenuItem]` → [`UiSidebarMenuItemDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `button[uiSidebarMenuAction]` → [`UiSidebarMenuActionDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `[uiSidebarMenuBadge]` → [`UiSidebarMenuBadgeDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `ul[uiSidebarMenuSub]` → [`UiSidebarMenuSubDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `li[uiSidebarMenuSubItem]` → [`UiSidebarMenuSubItemDirective`](../../packages/ui/components/sidebar/sidebar-parts.ts)
- `ui-sidebar-menu-skeleton` → [`UiSidebarMenuSkeletonComponent`](../../packages/ui/components/sidebar/sidebar-parts.ts)

## API

### UiSidebarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name shared by the navigation region and mobile dialog. |
| dir | input | import("@angular/core").InputSignal&lt;"ltr" \| "rtl" \| null&gt; |  |
| side | input | import("@angular/core").InputSignal&lt;UiSidebarSide&gt; |  |
| variant | input | import("@angular/core").InputSignal&lt;UiSidebarVariant&gt; |  |
| breakpoint | input | import("@angular/core").InputSignal&lt;number&gt; | Viewport width in CSS pixels at which the persistent sidebar appears. Zero keeps it visible on every screen. |
| breakpointSource | input | import("@angular/core").InputSignal&lt;"container" \| "viewport"&gt; | Measures the window by default. In a split view or compact preview, an embedded sidebar can use its parent container's width. |
| width | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Widths in CSS units. Omitted values inherit `--sidebar-width` and `--sidebar-width-icon`. |
| iconWidth | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| mobileWidth | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| collapsible | input | import("@angular/core").InputSignal&lt;UiSidebarCollapsible&gt; | Icon mode collapses the desktop rail. None keeps the sidebar fixed at every width. |
| showTrigger | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| closeOnSelect | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Closes the mobile sidebar on selection by default. For links that prevent native navigation, including `RouterLink`, waits for Angular to stabilize and closes only if the URL changes to the link's `href`. A guard rejection or canceled native link leaves the dialog open. |
| keyboardShortcut | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Shortcut letter for Ctrl or Command. An empty value removes the keyboard listener. |
| collapsed | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Preserves desktop state independently of the mobile Sheet. |
| mobileOpen | model | import("@angular/core").ModelSignal&lt;boolean&gt; |  |
| collapseLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| expandLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| openLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiSidebarLinkComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| uiSidebarLink | input | import("@angular/core").InputSignal&lt;string&gt; | Abbreviated label for compact mode when no `uiSidebarIcon` is present. |
| active | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| isActive | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| type | input | import("@angular/core").InputSignal&lt;"button" \| "submit" \| "reset"&gt; |  |
| variant | input | import("@angular/core").InputSignal&lt;"default" \| "outline"&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;"default" \| "sm" \| "lg"&gt; |  |
| tooltip | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiSidebarTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| uiSidebarTrigger | input | import("@angular/core").InputSignal&lt;"" \| UiSidebarComponent&gt; |  |

### UiSidebarMenuActionDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| showOnHover | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

### UiSidebarMenuSkeletonComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| showIcon | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

## Keyboard interaction

Keys handled by this component family include `Enter`, `Space`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/sidebar-examples.component.ts) for imports, state, and event handlers.

```html
<div class="sidebar-demo grid min-w-0 gap-4">
    <div class="sidebar-settings grid grid-cols-2 gap-3 text-xs font-medium">
        @for (control of controls; track control.label) {
            <label uiLabel class="grid min-w-0 grid-cols-1 gap-1.5 text-xs">
                {{ control.label }}
                <ui-select [items]="control.items" [formField]="control.field">
                    <ui-select-trigger size="sm" [aria-label]="control.label">
                        <ui-select-value />
                    </ui-select-trigger>
                    <ui-select-content [alignItemWithTrigger]="false" align="start">
                        @for (item of control.items; track item.value) {
                            <ui-select-item [value]="item.value">
                                {{ item.label }}
                            </ui-select-item>
                        }
                    </ui-select-content>
                </ui-select>
            </label>
        }
    </div>
    <ui-sidebar-provider
        class="h-[28rem] overflow-hidden rounded-xl border bg-muted/40 text-sm"
        [style.--sidebar-width]="settings().width"
        [attr.data-fixed]="settings().collapse === 'none' ? '' : null"
    >
        <ui-sidebar
            #sidebar
            ariaLabel="Workspace sections"
            openLabel="Open workspace"
            expandLabel="Expand workspace"
            collapseLabel="Collapse workspace"
            breakpointSource="container"
            [breakpoint]="480"
            [variant]="settings().variant"
            [collapsible]="settings().collapse"
            [side]="settings().side"
            [showTrigger]="false"
            [(collapsed)]="collapsed"
        >
            <div uiSidebarHeader>
                <!-- Copy apps/app/public/brand into public/brand or use your own SVG files. -->
                <div
                    class="flex h-10 min-w-0 items-center group-data-[collapsible=icon]/sidebar:justify-center"
                    role="img"
                    aria-label="iEX UI"
                >
                    @if (sidebar.compact()) {
                        <svg aria-hidden="true" class="size-8" viewBox="0 0 24 24">
                            <use href="brand/icon.svg#iex-mark" />
                        </svg>
                    } @else {
                        <svg aria-hidden="true" class="h-7 w-auto" viewBox="0 0 108 32">
                            <use href="brand/logo.svg#iex-ui" />
                        </svg>
                    }
                </div>
                <input
                    #search
                    uiSidebarInput
                    type="search"
                    aria-label="Filter workspace"
                    placeholder="Find a section"
                    [value]="filter()"
                    (input)="filter.set(search.value)"
                />
            </div>
            <hr uiSidebarSeparator />
            <div uiSidebarContent>
                <section uiSidebarGroup aria-label="Workspace">
                    <h3 uiSidebarGroupLabel>Workspace</h3>
                    <ul uiSidebarMenu>
                        @for (section of filteredSections(); track section.label) {
                            <li uiSidebarMenuItem>
                                <button
                                    uiSidebarMenuButton
                                    [tooltip]="section.label"
                                    [active]="selected() === section.label"
                                    (click)="select(section.label)"
                                >
                                    <ui-icon uiSidebarIcon [icon]="section.icon" />
                                    {{ section.label }}
                                </button>
                                @if (section.label === 'Inbox') {
                                    <span uiSidebarMenuBadge>3</span>
                                }
                            </li>
                        }
                        @if (filteredProjects().length) {
                            <li uiSidebarMenuItem>
                                <button
                                    uiSidebarMenuButton
                                    tooltip="Projects"
                                    [attr.aria-controls]="projectsId"
                                    [attr.aria-expanded]="projectsOpen() && !sidebar.compact()"
                                    (click)="toggleProjects(sidebar.compact())"
                                >
                                    <ui-icon uiSidebarIcon [icon]="icons.projects" />
                                    Projects
                                    <ui-icon
                                        [icon]="icons.chevron"
                                        class="ms-2 inline-block text-[0.65rem]"
                                        [class.rotate-90]="projectsOpen()"
                                    />
                                </button>
                                <ul uiSidebarMenuSub [id]="projectsId" [hidden]="!projectsOpen()">
                                    @for (project of filteredProjects(); track project) {
                                        <li uiSidebarMenuSubItem>
                                            <button
                                                uiSidebarMenuSubButton
                                                [active]="selected() === project"
                                                (click)="select(project)"
                                            >
                                                {{ project }}
                                            </button>
                                        </li>
                                    }
                                </ul>
                            </li>
                        }
                    </ul>
                    @if (!filteredSections().length && !filteredProjects().length) {
                        <p role="status" class="px-2 py-1 text-xs text-muted-foreground">
                            No sections found.
                        </p>
                    }
                </section>
            </div>
            <div uiSidebarFooter>
                <button
                    uiSidebarMenuButton
                    tooltip="Settings"
                    [active]="selected() === 'Settings'"
                    (click)="select('Settings')"
                >
                    <ui-icon uiSidebarIcon [icon]="icons.settings" />
                    Settings
                </button>
            </div>
            <button uiSidebarRail></button>
        </ui-sidebar>
        <section uiSidebarInset aria-label="Selected section">
            <div class="flex h-14 shrink-0 items-center gap-2 border-b px-3">
                <button
                    uiSidebarTrigger
                    class="inline-flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <ui-icon [icon]="icons.toggle" />
                </button>
                <span class="truncate text-muted-foreground">Workspace</span>
                @if (!sidebar.mobile() && sidebar.canToggle()) {
                    <kbd
                        class="ms-auto shrink-0 rounded border px-1.5 py-0.5 text-xs text-muted-foreground"
                        dir="ltr"
                    >
                        Ctrl B
                    </kbd>
                }
            </div>
            <div class="min-h-0 min-w-0 overflow-auto p-4">
                <h3 class="text-lg font-semibold tracking-tight" aria-live="polite">
                    {{ selected() }}
                </h3>
                <p class="mt-1 text-xs text-muted-foreground">Recent documents</p>
                <ul class="mt-4 grid min-w-0 gap-2">
                    @for (document of documents[selected()]; track $index) {
                        <li class="flex min-w-0 items-center gap-3 rounded-lg border p-3">
                            <ui-icon class="text-muted-foreground" [icon]="icons.file" />
                            <span class="min-w-0 wrap-anywhere">{{ document }}</span>
                        </li>
                    }
                </ul>
            </div>
        </section>
    </ui-sidebar-provider>
</div>
```

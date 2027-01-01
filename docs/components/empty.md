# Empty

Explain why a view is empty and offer a next step.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add empty` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add empty` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add empty` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add empty` | `bun install` |

Import from `@ui/components/empty`.

## Anatomy

- `ui-empty` → [`UiEmptyComponent`](../../packages/ui/components/empty/empty.component.ts)
- `ui-empty-header` → [`UiEmptyHeaderComponent`](../../packages/ui/components/empty/empty-header.component.ts)
- `ui-empty-media` → [`UiEmptyMediaComponent`](../../packages/ui/components/empty/empty-media.component.ts)
- `ui-empty-title` → [`UiEmptyTitleComponent`](../../packages/ui/components/empty/empty-title.component.ts)
- `ui-empty-description` → [`UiEmptyDescriptionComponent`](../../packages/ui/components/empty/empty-description.component.ts)
- `ui-empty-content` → [`UiEmptyContentComponent`](../../packages/ui/components/empty/empty-content.component.ts)

## API

### UiEmptyComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes apply last so the application can customize one empty state without overriding shared library styles. |

### UiEmptyHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes apply last so the application can customize one empty state without overriding shared library styles. |

### UiEmptyMediaComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiEmptyMediaVariant&gt; | Adds a background for icons and leaves other media unstyled. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes apply directly to the media container. |

### UiEmptyTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes apply last so the application can customize one empty state without overriding shared library styles. |

### UiEmptyDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes apply last so the application can customize one empty state without overriding shared library styles. |

### UiEmptyContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes apply last so the application can customize one empty state without overriding shared library styles. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/empty-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
    <div class="mb-6 flex flex-wrap items-center gap-3">
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="dark()"
            (click)="dark.set(!dark())"
        >
            Dark Empty theme
        </button>
        <p role="status" class="text-sm text-muted-foreground">{{ status() }}</p>
    </div>
    <div class="grid min-w-0 gap-6 lg:grid-cols-2">
        <section data-example="empty-projects" class="min-w-0">
            <ui-empty>
                <ui-empty-header>
                    <ui-empty-media variant="icon">
                        <ui-icon [icon]="folder" />
                    </ui-empty-media>
                    <ui-empty-title>No projects yet</ui-empty-title>
                    <ui-empty-description>
                        Create your first project or import an existing one to get started.
                    </ui-empty-description>
                </ui-empty-header>
                <ui-empty-content>
                    <div class="flex flex-wrap justify-center gap-2">
                        <button uiButton (click)="record('New project created')">
                            <ui-icon [icon]="plus" />
                            Create project
                        </button>
                        <button
                            uiButton
                            variant="outline"
                            (click)="record('Project import selected')"
                        >
                            Import
                        </button>
                    </div>
                    <a uiButton variant="link" href="foundations">Learn more</a>
                </ui-empty-content>
            </ui-empty>
        </section>
        <section data-example="empty-outline" class="min-w-0">
            <ui-empty class="h-full border">
                <ui-empty-header>
                    <ui-empty-media variant="icon">
                        <ui-icon [icon]="cloud" />
                    </ui-empty-media>
                    <ui-empty-title>Your cloud storage is empty</ui-empty-title>
                    <ui-empty-description>
                        Upload files to access them across your devices.
                    </ui-empty-description>
                </ui-empty-header>
                <ui-empty-content>
                    <button uiButton variant="outline" (click)="record('File upload selected')">
                        Upload files
                    </button>
                </ui-empty-content>
            </ui-empty>
        </section>
        <section data-example="empty-background" class="min-w-0">
            <ui-empty class="h-full bg-muted/50">
                <ui-empty-header>
                    <ui-empty-media variant="icon">
                        <ui-icon [icon]="bell" />
                    </ui-empty-media>
                    <ui-empty-title>No new notifications</ui-empty-title>
                    <ui-empty-description>
                        Updates will appear here when they are available.
                    </ui-empty-description>
                </ui-empty-header>
                <ui-empty-content>
                    <button uiButton variant="outline" (click)="record('Notifications updated')">
                        Refresh
                    </button>
                </ui-empty-content>
            </ui-empty>
        </section>
        <section data-example="empty-search" class="min-w-0">
            <ui-empty class="border">
                <ui-empty-header>
                    <ui-empty-title>404 — page not found</ui-empty-title>
                    <ui-empty-description>Try finding a page by its title.</ui-empty-description>
                </ui-empty-header>
                <ui-empty-content>
                    <ui-input-group class="w-full">
                        <input
                            uiInputGroupInput
                            aria-label="Search pages"
                            placeholder="Page title…"
                        />
                        <ui-input-group-addon>
                            <ui-icon [icon]="search" />
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-empty-description>
                        Need help?
                        <a href="forms">Open form examples</a>
                    </ui-empty-description>
                </ui-empty-content>
            </ui-empty>
        </section>
        <section data-example="empty-avatar" class="min-w-0">
            <ui-empty class="border">
                <ui-empty-header>
                    <ui-empty-media>
                        <ui-avatar size="lg">
                            <ui-avatar-fallback>AK</ui-avatar-fallback>
                        </ui-avatar>
                    </ui-empty-media>
                    <ui-empty-title>User is offline</ui-empty-title>
                    <ui-empty-description>
                        Alexander will return later. You can go back to the member list.
                    </ui-empty-description>
                </ui-empty-header>
                <ui-empty-content>
                    <a uiButton variant="outline" href="foundations#avatar-examples">Members</a>
                </ui-empty-content>
            </ui-empty>
        </section>
        <section data-example="empty-avatar-group" class="min-w-0" dir="rtl">
            <ui-empty class="border">
                <ui-empty-header>
                    <ui-empty-media>
                        <ui-avatar-group>
                            <ui-avatar>
                                <ui-avatar-fallback>A</ui-avatar-fallback>
                            </ui-avatar>
                            <ui-avatar>
                                <ui-avatar-fallback>B</ui-avatar-fallback>
                            </ui-avatar>
                            <ui-avatar>
                                <ui-avatar-fallback>C</ui-avatar-fallback>
                            </ui-avatar>
                        </ui-avatar-group>
                    </ui-empty-media>
                    <ui-empty-title>Your team is ready</ui-empty-title>
                    <ui-empty-description>
                        Avatar group with right-to-left direction.
                    </ui-empty-description>
                </ui-empty-header>
                <ui-empty-content>
                    <button uiButton variant="outline" (click)="record('Members invited')">
                        Invite members
                    </button>
                </ui-empty-content>
            </ui-empty>
        </section>
    </div>
</div>
```

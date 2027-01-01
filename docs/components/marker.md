# Marker

Mark a position or status with a small indicator.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add marker` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add marker` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add marker` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add marker` | `bun install` |

Import from `@ui/components/marker`.

## Anatomy

- `ui-marker, [uiMarker]` → [`UiMarkerComponent`](../../packages/ui/components/marker/marker.component.ts)
- `ui-marker-icon, [uiMarkerIcon]` → [`UiMarkerIconComponent`](../../packages/ui/components/marker/marker-icon.component.ts)
- `ui-marker-content, [uiMarkerContent]` → [`UiMarkerContentComponent`](../../packages/ui/components/marker/marker-content.component.ts)

## API

### UiMarkerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiMarkerVariant&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiMarkerIconComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiMarkerContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/marker-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="grid min-w-0 grid-cols-1 items-start gap-8 rounded-lg bg-background p-4 text-foreground sm:grid-cols-2"
    [dir]="direction()"
    [class.dark]="dark()"
    data-example="marker-showcase"
>
    <section class="grid min-w-0 grid-cols-1 gap-4">
        <h3 class="text-sm font-medium">System records</h3>
        <ui-marker>
            <ui-marker-icon><ui-icon [icon]="icons.check" /></ui-marker-icon>
            <ui-marker-content>All changes saved.</ui-marker-content>
        </ui-marker>
        <ui-marker>
            <ui-marker-icon><ui-icon [icon]="icons.branch" /></ui-marker-icon>
            <ui-marker-content>
                Branch
                <span class="font-medium text-foreground">feature/marker</span>
                merged.
            </ui-marker-content>
        </ui-marker>
        <ui-marker>
            <ui-marker-icon><ui-icon [icon]="icons.clock" /></ui-marker-icon>
            <ui-marker-content>Updated 5 minutes ago.</ui-marker-content>
        </ui-marker>
    </section>

    <section class="grid min-w-0 grid-cols-1 gap-4">
        <h3 class="text-sm font-medium">Three variants</h3>
        <ui-marker><ui-marker-content>Standard record</ui-marker-content></ui-marker>
        <ui-marker variant="border">
            <ui-marker-content>Bottom edge</ui-marker-content>
        </ui-marker>
        <ui-marker variant="separator">
            <ui-marker-content>Today</ui-marker-content>
        </ui-marker>
    </section>

    <section class="grid min-w-0 grid-cols-1 gap-4">
        <h3 class="text-sm font-medium">Statuses</h3>
        <ui-marker role="status">
            <ui-marker-icon><ui-spinner size="sm" [showTrack]="false" /></ui-marker-icon>
            <ui-marker-content>Syncing changes…</ui-marker-content>
        </ui-marker>
        <ui-marker class="text-success-foreground">
            <ui-marker-icon><ui-icon [icon]="icons.success" /></ui-marker-icon>
            <ui-marker-content>Deployment completed</ui-marker-content>
        </ui-marker>
        <ui-marker class="text-warning-foreground">
            <ui-marker-icon><ui-icon [icon]="icons.warning" /></ui-marker-icon>
            <ui-marker-content>Review required</ui-marker-content>
        </ui-marker>
    </section>

    <section class="grid min-w-0 grid-cols-1 gap-4">
        <h3 class="text-sm font-medium">Shimmering text</h3>
        <ui-marker role="status">
            <ui-marker-icon><ui-spinner size="sm" [showTrack]="false" /></ui-marker-icon>
            <ui-marker-content class="shimmer">Preparing a reply…</ui-marker-content>
        </ui-marker>
        <ui-marker variant="separator">
            <ui-marker-content class="shimmer" style="--shimmer-duration: 3s">
                Processing data
            </ui-marker-content>
        </ui-marker>
        <ui-marker variant="border">
            <ui-marker-content class="shimmer" style="--shimmer-spread: 32px">
                Loading report…
            </ui-marker-content>
        </ui-marker>
    </section>

    <section class="grid min-w-0 grid-cols-1 gap-4">
        <h3 class="text-sm font-medium">Feed separators</h3>
        <ui-marker variant="separator">
            <ui-marker-content>September 12</ui-marker-content>
        </ui-marker>
        <p class="rounded-lg bg-muted px-3 py-2 text-sm">The team updated the project settings.</p>
        <ui-marker variant="separator" class="text-xs">
            <ui-marker-icon><ui-icon [icon]="icons.info" /></ui-marker-icon>
            <ui-marker-content>Start a new session</ui-marker-content>
        </ui-marker>
        <ui-marker variant="separator">
            <ui-marker-content>Long system messages wrap on narrow screens</ui-marker-content>
        </ui-marker>
    </section>

    <section class="grid min-w-0 grid-cols-1 gap-4">
        <h3 class="text-sm font-medium">Links and buttons</h3>
        <a uiMarker routerLink="/foundations" fragment="badge-examples">
            <ui-marker-icon><ui-icon [icon]="icons.arrow" /></ui-marker-icon>
            <ui-marker-content>Explore Badge</ui-marker-content>
        </a>
        <ui-marker>
            <ui-marker-icon><ui-icon [icon]="icons.clip" /></ui-marker-icon>
            <ui-marker-content>
                Resources are available in
                <a routerLink="/data-display" fragment="collapsible-examples">details</a>
                .
            </ui-marker-content>
        </ui-marker>
        <button
            uiMarker
            type="button"
            (click)="acknowledge()"
            class="cursor-pointer rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
            <ui-marker-icon><ui-icon [icon]="icons.check" /></ui-marker-icon>
            <ui-marker-content>Mark as read</ui-marker-content>
        </button>
        <p role="status" class="text-xs text-muted-foreground">
            {{ acknowledged() ? 'Marked as read' : 'The action runs when clicked' }}
        </p>
    </section>

    <section class="grid min-w-0 grid-cols-1 gap-4">
        <h3 class="text-sm font-medium">Placement and size</h3>
        <ui-marker class="flex-col gap-1">
            <ui-marker-icon><ui-icon [icon]="icons.success" /></ui-marker-icon>
            <ui-marker-content>Validation complete</ui-marker-content>
        </ui-marker>
        <ui-marker class="text-xs">
            <ui-marker-icon><ui-icon [icon]="icons.check" /></ui-marker-icon>
            <ui-marker-content>Compact record</ui-marker-content>
        </ui-marker>
        <ui-marker class="w-auto" role="img" aria-label="Changes saved">
            <ui-marker-icon><ui-icon [icon]="icons.check" /></ui-marker-icon>
        </ui-marker>
    </section>

    <section class="grid min-w-0 grid-cols-1 gap-4">
        <h3 class="text-sm font-medium">Theme and direction</h3>
        <div class="flex flex-wrap gap-2">
            <button
                uiButton
                variant="outline"
                size="sm"
                (click)="toggleTheme()"
                [attr.aria-pressed]="dark()"
            >
                Dark Marker theme
            </button>
            <button
                uiButton
                variant="outline"
                size="sm"
                (click)="toggleDirection()"
                [attr.aria-pressed]="direction() === 'rtl'"
            >
                RTL Marker
            </button>
        </div>
        <p class="text-xs text-muted-foreground">Reduced motion disables the shimmer effect.</p>
    </section>
</div>
```

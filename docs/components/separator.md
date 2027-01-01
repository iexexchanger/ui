# Separator

Divide adjacent sections with a horizontal or vertical line.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add separator` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add separator` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add separator` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add separator` | `bun install` |

Import from `@ui/components/separator`.

## Anatomy

- `ui-separator, [uiSeparator]` → [`UiSeparatorComponent`](../../packages/ui/components/separator/separator.component.ts)

## API

### UiSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes can set length, color, and margins. The component preserves spacing supplied through `class` or a parent's `space-y` and `space-x` utilities. Native `hr` uses Tailwind's browser style reset and matches the thickness of `ui-separator`. |
| orientation | input | import("@angular/core").InputSignal&lt;UiSeparatorOrientation&gt; | Orientation determines which dimension is one pixel thick and sets the ARIA orientation. |
| decorative | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Hides a decorative line from screen readers, including the native `hr` role. Accepts an HTML string attribute or a boolean binding. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/separator-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid min-w-0 items-start gap-8 py-2 sm:grid-cols-2">
    <section class="space-y-4" aria-label="Horizontal separator">
        <div class="space-y-1">
            <h3 class="text-sm font-medium">Workspace settings</h3>
            <p class="text-sm text-muted-foreground">Manage team access and notifications.</p>
        </div>
        <ui-separator />
        <div class="flex items-center gap-4 text-sm" data-example="separator-vertical">
            <span>Overview</span>
            <ui-separator orientation="vertical" decorative />
            <span>Team</span>
            <ui-separator orientation="vertical" decorative />
            <span>Access</span>
        </div>
    </section>
    <section class="space-y-4" aria-label="List with separators">
        <h3 class="text-sm font-medium">Recent documents</h3>
        <div class="space-y-3 text-sm">
            <p>Team handbook</p>
            <hr uiSeparator />
            <p>Interface design</p>
            <hr uiSeparator />
            <p>Next release plan</p>
        </div>
    </section>
    <section class="space-y-4" aria-label="Menu with descriptions">
        <h3 class="text-sm font-medium">Separating menu sections</h3>
        <div class="flex items-center gap-4 text-sm" data-example="separator-menu">
            <div class="min-w-0 space-y-1">
                <p class="font-medium">Settings</p>
                <p class="text-xs text-muted-foreground">Project settings</p>
            </div>
            <ui-separator orientation="vertical" decorative />
            <div class="min-w-0 space-y-1">
                <p class="font-medium">Account</p>
                <p class="text-xs text-muted-foreground">Profile and access</p>
            </div>
        </div>
    </section>
    <section class="space-y-3" aria-label="Reverse direction">
        <h3 class="text-sm font-medium">Reverse direction · RTL</h3>
        <div dir="rtl" class="flex items-center gap-4 text-sm" data-example="separator-rtl">
            <span>Overview</span>
            <ui-separator orientation="vertical" decorative />
            <span>Team</span>
            <ui-separator orientation="vertical" decorative />
            <span>Access</span>
        </div>
    </section>
</div>
```

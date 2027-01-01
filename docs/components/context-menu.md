# Context Menu

Open a menu of actions for the selected item.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add context-menu` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add context-menu` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add context-menu` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add context-menu` | `bun install` |

Import from `@ui/components/context-menu`.

## Anatomy

- `ui-context-menu` → [`UiContextMenuComponent`](../../packages/ui/components/context-menu/context-menu.component.ts)
- `[uiContextMenuTrigger]` → [`UiContextMenuTriggerDirective`](../../packages/ui/components/context-menu/context-menu-trigger.directive.ts)

## API

### UiContextMenuComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| sideOffset | input | import("@angular/core").InputSignal&lt;number&gt; | Offset from the invocation point and minimum viewport margin, in CSS pixels. |
| collisionPadding | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | External ID and state. Without `open`, use the saved `defaultOpen` value. |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| open | model | import("@angular/core").ModelSignal&lt;boolean \| null&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| loop | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Returns this level's keyboard wrapping setting or inherits it from the parent. |
| modal | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | A modal menu blocks scrolling and background clicks until dismissal. Set to `false` for use in nonmodal toolbars. |

### UiContextMenuTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowUp`, `ContextMenu`, `End`, `Enter`, `Escape`, `Home`, `Shift+F10`, `Space`, `Tab`.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/context-menu-examples.component.ts) for imports, state, and event handlers.

```html
<div class="mx-auto grid w-full min-w-0 max-w-sm gap-2 text-start text-sm">
    <ui-context-menu
        #menu
        [disabled]="deleted()"
        class="w-48 [&_button]:min-h-8 pointer-coarse:[&_button]:min-h-10"
    >
        <div
            uiContextMenuTrigger
            role="group"
            aria-label="Project notes"
            aria-keyshortcuts="Shift+F10"
            class="flex min-h-20 cursor-context-menu items-center gap-3 rounded-xl border border-border p-4 pe-14 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring [-webkit-touch-callout:none]"
            [class.cursor-default]="deleted()"
            [attr.aria-disabled]="deleted() ? 'true' : null"
            [attr.tabindex]="deleted() ? -1 : 0"
        >
            <ui-icon [icon]="icons.note" aria-hidden="true" class="text-lg text-muted-foreground" />
            <div class="min-w-0">
                <p class="font-medium" [class.line-through]="deleted()">Project notes</p>
                <p class="mt-0.5 text-xs text-muted-foreground" role="status">
                    {{ deleted() ? 'In Trash' : note }}
                </p>
            </div>
        </div>
        <button
            #anchor
            type="button"
            uiButton
            uiContextMenuTrigger
            variant="ghost"
            size="icon"
            class="absolute end-2 top-1/2 -translate-y-1/2"
            [attr.aria-label]="deleted() ? 'Restore note' : 'More actions'"
            [title]="deleted() ? 'Restore note' : 'More actions'"
            (click)="activate(menu)"
        >
            <ui-icon [icon]="deleted() ? icons.restore : icons.more" aria-hidden="true" />
        </button>
        <ui-dropdown-menu-group aria-label="File actions">
            <ui-dropdown-menu-item [disabled]="copied()" (selected)="copied.set(true)">
                <ui-icon [icon]="icons.copy" aria-hidden="true" />
                Duplicate
            </ui-dropdown-menu-item>
            <ui-dropdown-menu-sub>
                <ui-dropdown-menu-sub-trigger>
                    <ui-icon [icon]="icons.download" aria-hidden="true" />
                    Export as
                </ui-dropdown-menu-sub-trigger>
                <ui-dropdown-menu-sub-content
                    class="w-36 [&_button]:min-h-8 pointer-coarse:[&_button]:min-h-10"
                >
                    <ui-dropdown-menu-item (selected)="download('txt')">
                        Plain text
                    </ui-dropdown-menu-item>
                    <ui-dropdown-menu-item (selected)="download('md')">
                        Markdown
                    </ui-dropdown-menu-item>
                </ui-dropdown-menu-sub-content>
            </ui-dropdown-menu-sub>
        </ui-dropdown-menu-group>
        <ui-dropdown-menu-separator />
        <ui-dropdown-menu-item variant="destructive" (selected)="deleted.set(true)">
            <ui-icon [icon]="icons.delete" aria-hidden="true" />
            Delete
        </ui-dropdown-menu-item>
    </ui-context-menu>
    @if (copied()) {
        <div
            class="flex min-h-16 items-center gap-3 rounded-xl border border-border py-2 ps-4 pe-2"
        >
            <ui-icon [icon]="icons.copy" aria-hidden="true" class="text-muted-foreground" />
            <div class="min-w-0 flex-1">
                <p class="font-medium">Project notes copy</p>
                <p class="mt-0.5 text-xs text-muted-foreground">{{ note }}</p>
            </div>
            <button
                uiButton
                variant="ghost"
                size="icon"
                type="button"
                aria-label="Remove copy"
                (click)="removeCopy()"
            >
                <ui-icon [icon]="icons.remove" aria-hidden="true" />
            </button>
        </div>
    }
</div>
```

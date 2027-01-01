# Command

Find commands by name and run them from the keyboard.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add command` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add command` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add command` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add command` | `bun install` |

Import from `@ui/components/command`.

## Anatomy

- `ui-command` → [`UiCommandComponent`](../../packages/ui/components/command/command.component.ts)
- `ui-command-input` → [`UiCommandInputComponent`](../../packages/ui/components/command/command-input.component.ts)
- `ui-command-group` → [`UiCommandGroupComponent`](../../packages/ui/components/command/command-group.component.ts)
- `ui-command-item` → [`UiCommandItemComponent`](../../packages/ui/components/command/command-item.component.ts)
- `ui-command-list` → [`UiCommandListComponent`](../../packages/ui/components/command/command-list.component.ts)
- `ui-command-empty` → [`UiCommandEmptyComponent`](../../packages/ui/components/command/command-empty.component.ts)
- `ui-command-separator` → [`UiCommandSeparatorComponent`](../../packages/ui/components/command/command-separator.component.ts)
- `ui-command-shortcut` → [`UiCommandShortcutComponent`](../../packages/ui/components/command/command-shortcut.component.ts)

## API

### UiCommandComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| shouldFilter | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Filters rows locally by default. Set to false when the parent supplies the results. Enter then waits for projected rows from the current render. For remote searches, clear or disable outdated rows while the next request is pending. |
| loop | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether keyboard navigation wraps at the ends. |
| filter | input | import("@angular/core").InputSignal&lt;UiCommandFilterFn \| null&gt; | Custom filter callback. |
| search | model | import("@angular/core").ModelSignal&lt;string&gt; | Current search text. Supports `[(search)]`. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes supplied by the caller. |
| items | input | import("@angular/core").InputSignal&lt;readonly UiCommandOption[]&gt; | Complete dataset for `virtualScroll`. Standard lists use projected `ui-command-item` components. |
| virtualScroll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Mounts only the visible window of fixed-height rows from `items`. |
| selected | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | Emits the original value of the selected virtual command. |

### UiCommandInputComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| placeholder | input | import("@angular/core").InputSignal&lt;string&gt; | Placeholder shown when the input is empty. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the input is disabled. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes supplied by the caller. |
| size | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Sizes the search row and icon using the shared Input scale. The default height is 40 px. Use a compact size explicitly. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Names the native search field. Prefer a visible label to a placeholder for a persistent accessible name. |

### UiCommandGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| heading | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Group heading. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Caller-supplied group ID. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes supplied by the caller. |

### UiCommandItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| optionId | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Stable identity for a virtual row. Projected items use their component's local ID. |
| optionPosition | input | import("@angular/core").InputSignal&lt;number \| null&gt; | One-based position in the complete filtered result. |
| optionSetSize | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Total row count, including rows outside the rendered window. |
| value | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit item value. |
| keywords | input | import("@angular/core").InputSignal&lt;readonly string[]&gt; | Additional search keywords. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the item is disabled. |
| selected | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | Emits the resolved item value on selection. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes supplied by the caller. |

### UiCommandListComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes supplied by the caller. |

### UiCommandEmptyComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| text | input | import("@angular/core").InputSignal&lt;string&gt; | Message to show when no child content is supplied. Defaults to the localized empty search message and follows the surrounding locale. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Optional host classes that override the default spacing and typography. |

### UiCommandSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the separator's default line and spacing classes. |

### UiCommandShortcutComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes supplied by the caller. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowUp`, `End`, `Enter`, `Home`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/command-examples.component.ts) for imports, state, and event handlers.

```html
<ui-command class="rounded-xl border border-border">
    <ui-command-input placeholder="Search commands" />
    <ui-command-list>
        <ui-command-empty>Command not found</ui-command-empty>
        <ui-command-group heading="Navigation">
            <ui-command-item value="Open settings" (selected)="commandResult = $event">
                Open settings
            </ui-command-item>
            <ui-command-item value="Show transactions" (selected)="commandResult = $event">
                Show transactions
            </ui-command-item>
            <ui-command-item value="Delete archive" disabled>Delete archive</ui-command-item>
        </ui-command-group>
    </ui-command-list>
</ui-command>
<p role="status">{{ commandResult || 'Choose a command' }}</p>
<section class="min-w-0 space-y-3">
    <h3 class="text-sm font-medium">Virtual list</h3>
    <p class="text-sm text-muted-foreground">
        Jump to the last action with End, or search by name or alias.
    </p>
    @if (showCommands()) {
        <ui-command
            virtualScroll
            [items]="commands()"
            (selected)="chosen.set($event)"
            class="h-auto rounded-xl border border-border"
        >
            <ui-command-input aria-label="Virtual command search" />
            <ui-command-list>
                <ui-command-empty>No actions found</ui-command-empty>
            </ui-command-list>
        </ui-command>
        <p role="status" data-testid="virtual-command-result">{{ chosen() }}</p>
    } @else {
        <button uiButton type="button" variant="outline" (click)="showCommands.set(true)">
            Try 5000 command options
        </button>
    }
</section>
```

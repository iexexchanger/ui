# Toggle Group

Group toggle buttons and allow one or more active choices.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add toggle-group` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add toggle-group` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add toggle-group` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add toggle-group` | `bun install` |

Import from `@ui/components/toggle-group`.

## Anatomy

- `ui-toggle-group` → [`UiToggleGroupComponent`](../../packages/ui/components/toggle-group/toggle-group.component.ts)
- `ui-toggle-group-item` → [`UiToggleGroupItemComponent`](../../packages/ui/components/toggle-group/toggle-group-item.component.ts)

## API

### UiToggleGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| type | input | import("@angular/core").InputSignal&lt;UiToggleGroupType&gt; | In single mode, pressing the selected button again clears the selection. Multiple mode stores unique strings in selection order. |
| defaultValue | input | import("@angular/core").InputSignal&lt;UiToggleGroupValue&gt; |  |
| value | model | import("@angular/core").ModelSignal&lt;UiToggleGroupValue&gt; | The value is the only required property in this contract. A component that wants to integrate with the `Field` directive via this contract, *must* provide a `model()` that will be kept in sync with the value of the bound `FieldTree`. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | An input to receive the touched status for the field. If implemented, the `Field` directive will automatically bind the touched status from the bound field to this input. |
| size | input | import("@angular/core").InputSignal&lt;UiToggleGroupSize&gt; | Standard buttons are 40 px tall. Use `xs` or `sm` for compact layouts and `lg` for larger targets without styling each button individually. |
| variant | input | import("@angular/core").InputSignal&lt;UiToggleVariant&gt; |  |
| orientation | input | import("@angular/core").InputSignal&lt;UiToggleGroupOrientation&gt; |  |
| spacing | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Gap in quarter-rem units. At the default font size, 2 equals 8 px. A zero gap joins borders and rounds only the outer corners. Joined groups stay on one line to keep the border continuous. |
| wrap | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| loop | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the disabled status for the field. If implemented, the `Field` directive will automatically bind the disabled status from the bound field to this input. |

### UiToggleGroupItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | The value must be unique within the group. Reading it through a signal keeps navigation current when an existing item's value changes. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| variant | input | import("@angular/core").InputSignal&lt;UiToggleVariant \| null&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiToggleGroupSize \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Home`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/toggle-group-examples/toggle-group-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid min-w-0 gap-8 md:grid-cols-2 xl:grid-cols-3">
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Notification channels</h3>
        <ui-toggle-group
            type="multiple"
            variant="outline"
            [(value)]="channels"
            aria-label="Notification channels"
        >
            <ui-toggle-group-item value="email">
                <ui-icon [icon]="emailIcon" />
                Email
            </ui-toggle-group-item>
            <ui-toggle-group-item value="push">
                <ui-icon [icon]="bellIcon" />
                Push
            </ui-toggle-group-item>
            <ui-toggle-group-item value="webhook">Webhook</ui-toggle-group-item>
        </ui-toggle-group>
        <p class="text-xs text-muted-foreground">
            40 px high with an 8 px gap. Multiple channels can be selected.
        </p>
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Sizes</h3>
        @for (size of sizes; track size) {
            <div class="flex min-w-0 flex-wrap items-center gap-3">
                <span class="w-14 text-xs text-muted-foreground">{{ size }}</span>
                <ui-toggle-group
                    [size]="size"
                    variant="outline"
                    [defaultValue]="'list'"
                    [attr.aria-label]="'View: ' + size"
                >
                    <ui-toggle-group-item value="list" aria-label="List">
                        <ui-icon [icon]="listIcon" />
                    </ui-toggle-group-item>
                    <ui-toggle-group-item value="grid" aria-label="Grid">
                        <ui-icon [icon]="gridIcon" />
                    </ui-toggle-group-item>
                </ui-toggle-group>
            </div>
        }
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Connected buttons</h3>
        <ui-toggle-group
            [spacing]="0"
            variant="outline"
            defaultValue="all"
            aria-label="Message status"
        >
            <ui-toggle-group-item value="all">All</ui-toggle-group-item>
            <ui-toggle-group-item value="unread">Unread</ui-toggle-group-item>
        </ui-toggle-group>
        <p class="text-xs text-muted-foreground">spacing="0" joins borders and outer corners.</p>
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Lucide icons</h3>
        <ui-toggle-group type="multiple" [defaultValue]="['bold']" aria-label="Formatting">
            <ui-toggle-group-item value="bold" aria-label="Bold">
                <ui-icon [icon]="boldIcon" />
            </ui-toggle-group-item>
            <ui-toggle-group-item value="italic" aria-label="Italic">
                <ui-icon [icon]="italicIcon" />
            </ui-toggle-group-item>
            <ui-toggle-group-item value="underline" aria-label="Underlined">
                <ui-icon [icon]="underlineIcon" />
            </ui-toggle-group-item>
        </ui-toggle-group>
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Vertical group</h3>
        <ui-toggle-group
            orientation="vertical"
            [spacing]="0"
            variant="outline"
            defaultValue="list"
            aria-label="List placement"
        >
            <ui-toggle-group-item value="list">
                <ui-icon [icon]="listIcon" />
                List
            </ui-toggle-group-item>
            <ui-toggle-group-item value="grid">
                <ui-icon [icon]="gridIcon" />
                Grid
            </ui-toggle-group-item>
        </ui-toggle-group>
    </section>
    <section class="min-w-0 space-y-3" dir="rtl">
        <h3 class="text-sm font-medium">RTL and disabled items</h3>
        <ui-toggle-group variant="outline" defaultValue="list" aria-label="Right-to-left layout">
            <ui-toggle-group-item value="list" aria-label="List">
                <ui-icon [icon]="listIcon" />
            </ui-toggle-group-item>
            <ui-toggle-group-item value="grid" aria-label="Grid">
                <ui-icon [icon]="gridIcon" />
            </ui-toggle-group-item>
            <ui-toggle-group-item value="locked" disabled>Disabled</ui-toggle-group-item>
        </ui-toggle-group>
    </section>
</div>
```

# Button Group

Join adjacent buttons into a single group.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add button-group` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add button-group` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add button-group` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add button-group` | `bun install` |

Import from `@ui/components/button-group`.

## Anatomy

- `ui-button-group, [uiButtonGroup]` → [`UiButtonGroupComponent`](../../packages/ui/components/button-group/button-group.component.ts)
- `ui-button-group-separator` → [`UiButtonGroupSeparatorComponent`](../../packages/ui/components/button-group/button-group-separator.component.ts)
- `ui-button-group-text, [uiButtonGroupText]` → [`UiButtonGroupTextComponent`](../../packages/ui/components/button-group/button-group-text.component.ts)

## API

### UiButtonGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| orientation | input | import("@angular/core").InputSignal&lt;UiButtonGroupOrientation&gt; | Direction in which controls join. Vertical groups retain the width of their content. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes for width, spacing, and group-wide style overrides. |

### UiButtonGroupSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| orientation | input | import("@angular/core").InputSignal&lt;UiButtonGroupOrientation&gt; | Defaults to a vertical divider for a horizontal action group. |
| decorative | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Hides a purely decorative divider from the accessibility tree. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes for divider color, thickness, and spacing. |

### UiButtonGroupTextComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes. Adjacent controls determine the height. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/button-group-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="grid grid-cols-1 items-start gap-6 rounded-lg bg-background p-4 text-foreground sm:grid-cols-2"
    [dir]="direction()"
    [class.dark]="dark()"
    data-example="button-group-showcase"
>
    <section class="example-stack min-w-0 sm:col-span-2">
        <h3 class="text-sm font-medium">Actions and nested groups</h3>
        <ui-button-group aria-label="Email actions" class="flex-wrap" data-example="bg-nested">
            <ui-button-group aria-label="Navigation">
                <button
                    uiButton
                    variant="outline"
                    size="icon"
                    aria-label="Back"
                    (click)="record('Back')"
                >
                    <ui-icon [icon]="arrowLeft" class="[&:dir(rtl)]:rotate-180" />
                </button>
            </ui-button-group>
            <ui-button-group aria-label="Actions">
                <button uiButton variant="outline" (click)="record('Archive')">Archive</button>
                <button uiButton variant="outline" (click)="record('Submit report')">Report</button>
            </ui-button-group>
            <ui-button-group aria-label="Deferred actions">
                <button uiButton variant="outline" (click)="record('Snooze')">Snooze</button>
                <ui-dropdown-menu>
                    <button
                        uiButton
                        uiDropdownMenuTrigger
                        variant="outline"
                        size="icon"
                        aria-label="More email actions"
                    >
                        <ui-icon [icon]="chevron" />
                    </button>
                    <ui-dropdown-menu-portal>
                        <ui-dropdown-menu-content
                            [align]="direction() === 'rtl' ? 'start' : 'end'"
                            [class]="overlayClass()"
                        >
                            <ui-dropdown-menu-item (selected)="record('Mark as read')">
                                Mark as read
                            </ui-dropdown-menu-item>
                            <ui-dropdown-menu-item (selected)="record('Remind me tomorrow')">
                                Remind me tomorrow
                            </ui-dropdown-menu-item>
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu-portal>
                </ui-dropdown-menu>
            </ui-button-group>
        </ui-button-group>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Sizes</h3>
        <div class="example-stack min-w-0" data-example="bg-sizes">
            @for (item of sizes; track item.size) {
                <ui-button-group [attr.aria-label]="'Size ' + item.label">
                    <button uiButton variant="outline" [size]="item.size">
                        {{ item.label }}
                    </button>
                    <button uiButton variant="outline" [size]="item.size">Button</button>
                    <button
                        uiButton
                        variant="outline"
                        [size]="item.icon"
                        [attr.aria-label]="'Add to group ' + item.label"
                    >
                        <ui-icon [icon]="plus" />
                    </button>
                </ui-button-group>
            }
        </div>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Vertical orientation</h3>
        <div class="example-row" data-example="bg-vertical">
            <ui-button-group orientation="vertical" aria-label="Zoom">
                <button
                    uiButton
                    variant="outline"
                    size="icon"
                    aria-label="Zoom in"
                    (click)="changeZoom(10)"
                >
                    <ui-icon [icon]="plus" />
                </button>
                <button
                    uiButton
                    variant="outline"
                    size="icon"
                    aria-label="Zoom out"
                    (click)="changeZoom(-10)"
                >
                    <ui-icon [icon]="minus" />
                </button>
            </ui-button-group>
            <ui-button-group orientation="vertical" aria-label="Nested tools">
                <ui-button-group orientation="vertical" aria-label="First set">
                    <button uiButton variant="outline" size="icon" aria-label="Search in palette">
                        <ui-icon [icon]="searchIcon" />
                    </button>
                    <button
                        uiButton
                        variant="outline"
                        size="icon"
                        aria-label="Microphone in palette"
                    >
                        <ui-icon [icon]="microphone" />
                    </button>
                </ui-button-group>
                <ui-button-group orientation="vertical" aria-label="Second set">
                    <button uiButton variant="outline" size="icon" aria-label="Add tool">
                        <ui-icon [icon]="plus" />
                    </button>
                </ui-button-group>
            </ui-button-group>
            <span class="text-sm text-muted-foreground" aria-live="polite">{{ zoom() }}%</span>
        </div>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Separators and split buttons</h3>
        <div class="example-row" data-example="bg-separators">
            <ui-button-group aria-label="Clipboard">
                <button uiButton variant="secondary" (click)="record('Copy')">Copy</button>
                <ui-button-group-separator decorative />
                <button uiButton variant="secondary" (click)="record('Paste')">Paste</button>
            </ui-button-group>
            <ui-button-group aria-label="Creation">
                <button uiButton (click)="record('Create record')">Create</button>
                <ui-button-group-separator decorative class="bg-primary-foreground/30" />
                <button uiButton size="icon" aria-label="Add record" (click)="record('Add record')">
                    <ui-icon [icon]="plus" />
                </button>
            </ui-button-group>
            <ui-button-group orientation="vertical" aria-label="Vertical separator">
                <button uiButton variant="secondary" size="sm">Up</button>
                <ui-button-group-separator orientation="horizontal" decorative />
                <button uiButton variant="secondary" size="sm">Down</button>
            </ui-button-group>
        </div>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Input and native label</h3>
        <ui-button-group aria-label="Search" class="w-full" data-example="bg-input">
            <input
                #search
                uiInput
                placeholder="Search…"
                aria-label="Search query"
                (keydown.enter)="searchFor(search.value)"
            />
            <button
                uiButton
                variant="outline"
                aria-label="Search"
                (click)="searchFor(search.value)"
            >
                <ui-icon [icon]="searchIcon" />
            </button>
        </ui-button-group>
        <ui-button-group aria-label="Username" class="w-full" data-example="bg-label">
            <label uiButtonGroupText for="button-group-name">Name</label>
            <input uiInput id="button-group-name" placeholder="Anna" />
        </ui-button-group>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Input Group and nesting</h3>
        <ui-button-group aria-label="Message" class="w-full" data-example="bg-input-group">
            <ui-button-group aria-label="Attachment">
                <button
                    uiButton
                    variant="outline"
                    size="icon"
                    aria-label="Add attachment"
                    (click)="record('Attachment added')"
                >
                    <ui-icon [icon]="plus" />
                </button>
            </ui-button-group>
            <ui-button-group aria-label="Message text" class="min-w-0 flex-[1_1_8rem]">
                <ui-input-group size="sm">
                    <input
                        #message
                        uiInputGroupInput
                        placeholder="Message…"
                        aria-label="Message text"
                        (keydown.enter)="sendMessage(message.value)"
                    />
                    <ui-input-group-addon align="inline-end">
                        <ui-icon [icon]="microphone" class="inline-flex [&_svg]:size-4!" />
                    </ui-input-group-addon>
                </ui-input-group>
                <button
                    uiButton
                    variant="outline"
                    size="icon"
                    aria-label="Send message"
                    (click)="sendMessage(message.value)"
                >
                    <ui-icon [icon]="arrowRight" class="[&:dir(rtl)]:rotate-180" />
                </button>
            </ui-button-group>
        </ui-button-group>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Select</h3>
        <ui-button-group aria-label="Amount and currency" class="w-full" data-example="bg-select">
            <ui-select defaultValue="usd">
                <ui-select-trigger aria-label="Currency" buttonClass="rounded-lg px-2.5">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content
                    [align]="direction() === 'rtl' ? 'end' : 'start'"
                    [class]="overlayClass()"
                >
                    <ui-select-item value="usd">$</ui-select-item>
                    <ui-select-item value="eur">€</ui-select-item>
                    <ui-select-item value="gbp">£</ui-select-item>
                </ui-select-content>
            </ui-select>
            <input uiInput inputmode="decimal" dir="ltr" placeholder="10.00" aria-label="Amount" />
            <button
                uiButton
                variant="outline"
                size="icon"
                aria-label="Confirm amount"
                (click)="record('Amount confirmed')"
            >
                <ui-icon [icon]="arrowRight" class="[&:dir(rtl)]:rotate-180" />
            </button>
        </ui-button-group>
        <ui-button-group
            aria-label="Select at the end of a group"
            class="w-full"
            data-example="bg-select-end"
        >
            <input uiInput aria-label="Duration" placeholder="Duration" />
            <ui-select defaultValue="hours" class="w-28">
                <ui-select-trigger aria-label="Duration unit" buttonClass="rounded-lg px-2.5">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content
                    [align]="direction() === 'rtl' ? 'end' : 'start'"
                    [class]="overlayClass()"
                >
                    <ui-select-item value="hours">Hours</ui-select-item>
                    <ui-select-item value="days">Days</ui-select-item>
                </ui-select-content>
            </ui-select>
        </ui-button-group>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Dropdown Menu and Popover</h3>
        <div class="example-row">
            <ui-button-group aria-label="Subscription" data-example="bg-dropdown">
                <button uiButton variant="outline" (click)="record('Subscribed')">Subscribe</button>
                <ui-dropdown-menu>
                    <button
                        uiButton
                        uiDropdownMenuTrigger
                        variant="outline"
                        size="icon"
                        aria-label="Configure subscription"
                    >
                        <ui-icon [icon]="chevron" />
                    </button>
                    <ui-dropdown-menu-portal>
                        <ui-dropdown-menu-content
                            [align]="direction() === 'rtl' ? 'start' : 'end'"
                            [class]="overlayClass()"
                        >
                            <ui-dropdown-menu-item (selected)="record('Notifications disabled')">
                                No notifications
                            </ui-dropdown-menu-item>
                            <ui-dropdown-menu-item (selected)="record('Subscription canceled')">
                                Unsubscribe
                            </ui-dropdown-menu-item>
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu-portal>
                </ui-dropdown-menu>
            </ui-button-group>
            <ui-button-group aria-label="Workspace" data-example="bg-popover">
                <ui-button-group-text>Workspace</ui-button-group-text>
                <ui-popover>
                    <button
                        uiButton
                        uiPopoverTrigger
                        variant="outline"
                        size="icon"
                        aria-label="Configure workspace"
                    >
                        <ui-icon [icon]="chevron" />
                    </button>
                    <ui-popover-content
                        [align]="direction() === 'rtl' ? 'start' : 'end'"
                        [class]="overlayClass() + ' w-64'"
                    >
                        <ui-popover-title>Workspace settings</ui-popover-title>
                        <ui-popover-description>Choose an action.</ui-popover-description>
                        <button
                            uiButton
                            variant="outline"
                            class="mt-3"
                            (click)="record('Workspace configured')"
                        >
                            Apply settings
                        </button>
                    </ui-popover-content>
                </ui-popover>
            </ui-button-group>
        </div>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Pagination</h3>
        <ui-button-group aria-label="Pages" data-example="bg-pagination">
            <button
                uiButton
                variant="outline"
                size="icon-sm"
                [disabled]="page() === 1"
                aria-label="Previous page"
                (click)="changePage(-1)"
            >
                <ui-icon [icon]="arrowLeft" class="[&:dir(rtl)]:rotate-180" />
            </button>
            <ui-button-group-text aria-live="polite">
                <span dir="ltr">{{ page() }} / 5</span>
            </ui-button-group-text>
            <button
                uiButton
                variant="outline"
                size="icon-sm"
                [disabled]="page() === 5"
                aria-label="Next page"
                (click)="changePage(1)"
            >
                <ui-icon [icon]="arrowRight" class="[&:dir(rtl)]:rotate-180" />
            </button>
        </ui-button-group>
    </section>
    <div class="example-row sm:col-span-2">
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="direction() === 'rtl'"
            (click)="toggleDirection()"
        >
            RTL groups
        </button>
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="dark()"
            (click)="dark.set(!dark())"
        >
            Dark group theme
        </button>
        <p class="text-sm text-muted-foreground" aria-live="polite">{{ lastAction() }}</p>
    </div>
</div>
```

# Popover

Anchor an interactive panel to another element.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add popover` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add popover` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add popover` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add popover` | `bun install` |

Import from `@ui/components/popover`.

## Anatomy

- `ui-popover` → [`UiPopoverComponent`](../../packages/ui/components/popover/popover.component.ts)
- `[uiPopoverTrigger]` → [`UiPopoverTriggerDirective`](../../packages/ui/components/popover/popover-trigger.directive.ts)
- `ui-popover-content` → [`UiPopoverContentComponent`](../../packages/ui/components/popover/popover-content.component.ts)
- `ui-popover-header` → [`UiPopoverHeaderComponent`](../../packages/ui/components/popover/popover-header.component.ts)
- `ui-popover-title` → [`UiPopoverTitleComponent`](../../packages/ui/components/popover/popover-title.component.ts)
- `ui-popover-description` → [`UiPopoverDescriptionComponent`](../../packages/ui/components/popover/popover-description.component.ts)

## API

### UiPopoverComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Caller-supplied popover ID. The component generates a stable ID when omitted. |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Open state.  `&lt;ui-popover [(open)]="isOpen"&gt;` |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Opens an uncontrolled panel on first render. An explicit `open=false` takes precedence. Later changes do not reopen the panel. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables the popover. |
| closeOnInteractOutside | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether a click outside both trigger and panel closes the popover. |
| closeOnEscape | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether Escape closes the popover. |
| restoreFocusOnClose | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether Escape returns focus to the trigger after closing. |
| lockOutsideScroll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blocks outside scrolling while the popover is open. Leaves `body` and `html` unchanged, preserves scroll-driven headers and toolbars, and allows scrolling inside the panel.  `&lt;ui-popover lockOutsideScroll&gt;` |
| backdrop | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows a light backdrop behind the popover while keeping the page visible.  `&lt;ui-popover backdrop&gt;` |

### UiPopoverTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Per-trigger ID that can change without registering again. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables this trigger independently of the root popover's disabled state. |

### UiPopoverContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| presentation | input | import("@angular/core").InputSignal&lt;UiPanelPresentation \| undefined&gt; | Overrides the adaptive profile. Fixed presentations are useful for popovers inside a responsive overlay that already chooses its own surface. |
| panelTask | input | import("@angular/core").InputSignal&lt;"popover" \| "calendar"&gt; | Calendars reserve space for an entire month before choosing an anchored surface. |
| side | input | import("@angular/core").InputSignal&lt;UiPopoverSide&gt; | Preferred side of the trigger for the panel. |
| align | input | import("@angular/core").InputSignal&lt;UiPopoverAlign&gt; | Alignment relative to the trigger. |
| alignOffset | input | import("@angular/core").InputSignal&lt;number&gt; | Offsets the panel along the alignment axis, following the logical direction in RTL. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Accessible name for panels without a `PopoverTitle`. |
| sideOffset | input | import("@angular/core").InputSignal&lt;number&gt; | Gap between the trigger and the panel. |
| scrollStrategy | input | import("@angular/core").InputSignal&lt;UiPopoverScrollStrategy&gt; | Behavior during scrolling. The default `reposition` strategy keeps selects and dropdowns anchored to their triggers. |
| avoidCollisions | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows the panel to flip sides and shift into view. CDK selects a fallback position, then the final adjustment preserves `collisionPadding` after rounding and accounts for the visible mobile viewport. Set to `false` to use only the requested position with no forced shift. |
| collisionPadding | input | import("@angular/core").InputSignal&lt;number&gt; | Margin from the viewport edge. |
| initialFocus | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Optional selector for initial focus inside the panel, useful for Calendar. The target must be accessible within the popover. An invalid selector or missing target falls back to the first available control. |
| autoFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows focus to move into the portal when it opens. |
| allowCrossAxisFallback | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows fallback placement on the left and right. For most selects and dropdowns, keep this `false` to fall back only from below to above the trigger. |
| bodyTemplate | input | import("@angular/core").InputSignal&lt;TemplateRef&lt;void&gt; \| null&gt; | Appends lazy content after regular projection. Angular creates the template in the portal's injector on open and destroys it with the view after the exit transition. A closed panel creates no template instances. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied to `ui-popover-content`. |

### UiPopoverHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiPopoverTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID supplied by the caller. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiPopoverDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID supplied by the caller. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `Enter`, `Escape`, `Space`, `Tab`.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/popover-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid min-w-0 gap-8 md:grid-cols-2">
    <section class="space-y-3" data-example="popover-basic">
        <h3 class="text-sm font-medium">Default panel</h3>
        <ui-popover>
            <button uiButton uiPopoverTrigger variant="outline">Open Popover</button>
            <ui-popover-content>
                <ui-popover-header>
                    <ui-popover-title>Sizes</ui-popover-title>
                    <ui-popover-description>
                        Set the width and height of the selected element.
                    </ui-popover-description>
                </ui-popover-header>
                <p>The panel opens beside the trigger and closes on Escape or an outside click.</p>
            </ui-popover-content>
        </ui-popover>
    </section>

    <section class="space-y-3" data-example="popover-align">
        <h3 class="text-sm font-medium">Alignment</h3>
        <div class="flex flex-wrap gap-2">
            @for (alignment of alignments; track alignment) {
                <ui-popover>
                    <button uiButton uiPopoverTrigger variant="outline">
                        {{ alignment }}
                    </button>
                    <ui-popover-content [align]="alignment">
                        <ui-popover-title>Alignment: {{ alignment }}</ui-popover-title>
                        <ui-popover-description>
                            4 px from the trigger. The panel respects viewport boundaries.
                        </ui-popover-description>
                    </ui-popover-content>
                </ui-popover>
            }
        </div>
    </section>

    <section class="space-y-3" data-example="popover-sides">
        <h3 class="text-sm font-medium">All placements</h3>
        <div class="flex flex-wrap gap-2">
            @for (placement of sides; track placement) {
                <ui-popover>
                    <button uiButton uiPopoverTrigger variant="outline">
                        {{ placement }}
                    </button>
                    <ui-popover-content [side]="placement">
                        <ui-popover-title>Side: {{ placement }}</ui-popover-title>
                        <ui-popover-description>
                            The panel switches sides when space is limited.
                        </ui-popover-description>
                    </ui-popover-content>
                </ui-popover>
            }
        </div>
    </section>

    <section class="space-y-3" data-example="popover-form">
        <h3 class="text-sm font-medium">Form and focus restoration</h3>
        <ui-popover #formPopover="uiPopover">
            <button uiButton uiPopoverTrigger variant="outline">Configure dimensions</button>
            <ui-popover-content align="start">
                <ui-popover-header>
                    <ui-popover-title>Element dimensions</ui-popover-title>
                    <ui-popover-description>
                        Enter the dimensions and save the settings.
                    </ui-popover-description>
                </ui-popover-header>
                <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                    <label uiLabel for="popover-width">Width</label>
                    <input uiInput id="popover-width" value="100%" />
                    <label uiLabel for="popover-height">Height</label>
                    <input uiInput id="popover-height" value="auto" />
                </div>
                <button uiButton (click)="formPopover.closePopover({ restoreFocus: true })">
                    Save
                </button>
            </ui-popover-content>
        </ui-popover>
        <button uiButton variant="ghost" size="sm">Next action</button>
    </section>

    <section class="space-y-3" data-example="popover-nested">
        <h3 class="text-sm font-medium">Nested panels</h3>
        <ui-popover>
            <button uiButton uiPopoverTrigger variant="outline">Open parent</button>
            <ui-popover-content>
                <ui-popover-title>Parent panel</ui-popover-title>
                <ui-popover-description>
                    Escape closes the topmost panel first.
                </ui-popover-description>
                <ui-popover>
                    <button uiButton uiPopoverTrigger variant="outline">Open nested panel</button>
                    <ui-popover-content side="right">
                        <ui-popover-title>Nested panel</ui-popover-title>
                        <input uiInput aria-label="Nested item name" placeholder="Title" />
                    </ui-popover-content>
                </ui-popover>
            </ui-popover-content>
        </ui-popover>
    </section>

    <section class="space-y-3" data-example="popover-triggers">
        <h3 class="text-sm font-medium">One panel, two buttons</h3>
        <ui-popover>
            <div class="flex flex-wrap gap-3">
                <button uiButton uiPopoverTrigger variant="outline">First button</button>
                <button uiButton uiPopoverTrigger variant="outline">Second button</button>
            </div>
            <ui-popover-content>
                <ui-popover-title>Shared content</ui-popover-title>
                <ui-popover-description>
                    The open panel follows the active trigger without removing its content.
                </ui-popover-description>
            </ui-popover-content>
        </ui-popover>
    </section>

    <section class="space-y-3" data-example="popover-scroll">
        <h3 class="text-sm font-medium">Long content</h3>
        <ui-popover>
            <button uiButton uiPopoverTrigger variant="outline">Open long panel</button>
            <ui-popover-content class="max-h-64" align="start">
                <ui-popover-title>Available sections</ui-popover-title>
                @for (item of sections; track item) {
                    <button uiButton variant="ghost" class="justify-start shrink-0">
                        Section {{ item }}
                    </button>
                }
            </ui-popover-content>
        </ui-popover>
    </section>

    <section class="space-y-3" data-example="popover-controlled">
        <h3 class="text-sm font-medium">State management</h3>
        <ui-popover [(open)]="controlledOpen">
            <button uiButton uiPopoverTrigger variant="outline">Controlled panel</button>
            <ui-popover-content>
                <ui-popover-title>State linked to a signal</ui-popover-title>
                <button uiButton variant="outline" (click)="controlledOpen.set(false)">
                    Close panel
                </button>
            </ui-popover-content>
        </ui-popover>
        <p class="text-sm text-muted-foreground">
            {{ controlledOpen() ? 'Open' : 'Closed' }}
        </p>
        <ui-popover disabled>
            <button uiButton uiPopoverTrigger variant="outline">Disabled Popover</button>
            <ui-popover-content aria-label="Disabled panel">Disabled</ui-popover-content>
        </ui-popover>
    </section>

    <section dir="rtl" class="space-y-3" data-example="popover-rtl">
        <h3 class="text-sm font-medium">RTL</h3>
        <ui-popover>
            <button uiButton uiPopoverTrigger variant="outline">فتح الإعدادات</button>
            <ui-popover-content align="start" side="inline-end">
                <ui-popover-title>الإعدادات</ui-popover-title>
                <ui-popover-description>
                    تتبع المحاذاة اتجاه النص والمساحة المتاحة.
                </ui-popover-description>
            </ui-popover-content>
        </ui-popover>
    </section>
</div>
```

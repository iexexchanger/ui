# Tooltip

Show a short hint when an element receives focus or the pointer hovers over it.

Import from `@ui/components/tooltip`.

## Anatomy

- `ui-tooltip-provider` → [`UiTooltipProviderComponent`](../../packages/ui/components/tooltip/tooltip-provider.component.ts)
- `ui-tooltip` → [`UiTooltipComponent`](../../packages/ui/components/tooltip/tooltip.component.ts)
- `[uiTooltipTrigger]` → [`UiTooltipTriggerDirective`](../../packages/ui/components/tooltip/tooltip-trigger.directive.ts)
- `ui-tooltip-trigger` → [`UiTooltipTriggerComponent`](../../packages/ui/components/tooltip/tooltip-trigger.component.ts)
- `ui-tooltip-content` → [`UiTooltipContentComponent`](../../packages/ui/components/tooltip/tooltip-content.component.ts)

## API

### UiTooltipProviderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| delay | input | import("@angular/core").InputSignal&lt;number \| null&gt; | The provider opens tooltips immediately by default. The older delayDuration name remains supported, but an explicit delay takes precedence. |
| delayDuration | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| closeDelay | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| timeout | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| disableHoverableContent | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

### UiTooltipComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| open | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; | Use null for internal state. The open and openChange pair supports two-way signal binding. The component reads defaultOpen only during initialization. |
| openChange | output | import("@angular/core").OutputEmitterRef&lt;boolean&gt; |  |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| triggerMode | input | import("@angular/core").InputSignal&lt;UiTooltipTriggerMode&gt; |  |
| triggerId | input | import("@angular/core").InputSignal&lt;string \| null \| undefined&gt; | An external ID selects a trigger for a shared tooltip. Use undefined to follow the current interaction or null to clear the anchor explicitly. |
| defaultTriggerId | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| triggerIdChange | output | import("@angular/core").OutputEmitterRef&lt;string \| null&gt; |  |
| delay | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Root delays preserve iEX UI compatibility. Resolve delays in order from the trigger, delay, legacy delayDuration, the provider, and finally the Base UI default. |
| delayDuration | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| closeDelay | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| disableHoverablePopup | input | import("@angular/core").InputSignalWithTransform&lt;boolean \| null, unknown&gt; |  |
| disableHoverableContent | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

### UiTooltipTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| tooltip | input | import("@angular/core").InputSignal&lt;UiTooltipComponent \| null&gt; | Only triggers outside the root need an explicit reference to it. |
| delay | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| closeDelay | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| closeOnClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| tooltipDisabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

### UiTooltipTriggerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| tooltip | input | import("@angular/core").InputSignal&lt;UiTooltipComponent \| null&gt; | Only triggers outside the root need an explicit reference to it. |
| delay | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| closeDelay | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| closeOnClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| tooltipDisabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

### UiTooltipContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| side | input | import("@angular/core").InputSignal&lt;import("../../core/overlay/anchored-overlay").UiAnchoredSide&gt; | Defaults to centered above the button with a four-pixel gap. Logical sides follow the text direction in RTL. |
| align | input | import("@angular/core").InputSignal&lt;UiTooltipAlign&gt; |  |
| sideOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| alignOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| collisionPadding | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| showArrow | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `Escape`.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/tooltip-examples.component.ts) for imports, state, and event handlers.

```html
<ui-tooltip-provider>
    <div class="min-w-0 space-y-8 rounded-xl bg-background text-foreground" [class.dark]="dark()">
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="dark()"
            (click)="dark.set(!dark())"
        >
            Dark Tooltip theme
        </button>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">Default tooltip</h3>
            <ui-tooltip>
                <button uiButton uiTooltipTrigger variant="outline" aria-label="Add to library">
                    Add to library
                </button>
                <ui-tooltip-content>Add to library</ui-tooltip-content>
            </ui-tooltip>
        </section>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">Placement and RTL</h3>
            <button
                uiButton
                variant="outline"
                size="sm"
                [attr.aria-pressed]="rtl()"
                (click)="rtl.set(!rtl())"
            >
                Direction: {{ rtl() ? 'RTL' : 'LTR' }}
            </button>
            <div class="flex flex-wrap gap-2" [attr.dir]="rtl() ? 'rtl' : 'ltr'">
                @for (side of sides; track side) {
                    <ui-tooltip>
                        <button
                            uiButton
                            uiTooltipTrigger
                            variant="outline"
                            [attr.aria-label]="'Placement: ' + side"
                        >
                            {{ side }}
                        </button>
                        <ui-tooltip-content [side]="side">Placement: {{ side }}</ui-tooltip-content>
                    </ui-tooltip>
                }
            </div>
        </section>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">Icon and keyboard shortcut</h3>
            <div class="flex flex-wrap items-center gap-2">
                <ui-tooltip>
                    <button
                        uiButton
                        uiTooltipTrigger
                        variant="outline"
                        size="icon-sm"
                        aria-label="Save changes"
                        aria-keyshortcuts="Control+s Meta+s"
                    >
                        <ui-icon [icon]="icons.save" />
                    </button>
                    <ui-tooltip-content>
                        Save changes
                        <ui-kbd class="border-0 bg-background/20 text-background shadow-none">
                            ⌘ S
                        </ui-kbd>
                    </ui-tooltip-content>
                </ui-tooltip>
                <ui-tooltip>
                    <button
                        uiButton
                        uiTooltipTrigger
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Additional information"
                    >
                        <ui-icon [icon]="icons.info" />
                    </button>
                    <ui-tooltip-content>Additional information</ui-tooltip-content>
                </ui-tooltip>
            </div>
        </section>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">Disabled button</h3>
            <ui-tooltip>
                <span
                    uiTooltipTrigger
                    class="inline-flex w-fit"
                    tabindex="0"
                    aria-label="Export unavailable: select at least one file"
                >
                    <button uiButton variant="outline" disabled>Export</button>
                </span>
                <ui-tooltip-content>Select at least one file</ui-tooltip-content>
            </ui-tooltip>
        </section>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">Links and formatting</h3>
            <div class="flex flex-wrap items-center gap-3">
                <ui-tooltip>
                    <a
                        uiTooltipTrigger
                        class="text-sm underline underline-offset-4"
                        href="reference/tooltip"
                    >
                        Tooltip documentation
                    </a>
                    <ui-tooltip-content>Open Tooltip documentation</ui-tooltip-content>
                </ui-tooltip>
                <ui-tooltip>
                    <button
                        uiButton
                        uiTooltipTrigger
                        variant="outline"
                        aria-label="Status: active, updated two minutes ago"
                    >
                        Status
                    </button>
                    <ui-tooltip-content>
                        <div class="flex flex-col gap-1">
                            <p class="font-semibold">Active</p>
                            <p class="opacity-80">Updated two minutes ago</p>
                        </div>
                    </ui-tooltip-content>
                </ui-tooltip>
            </div>
        </section>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">Long text</h3>
            <ui-tooltip>
                <button uiButton uiTooltipTrigger variant="outline">Learn more</button>
                <ui-tooltip-content>
                    The tooltip wraps long text, stays inside the viewport and lets you move the
                    pointer into the content. Important information should always remain accessible
                    without hovering.
                </ui-tooltip-content>
            </ui-tooltip>
        </section>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">Shared delay</h3>
            <p class="text-sm text-muted-foreground">
                The first tooltip appears after 600 ms. Nearby tooltips open immediately for 400 ms
                after closing.
            </p>
            <ui-tooltip-provider [delay]="600" [timeout]="400">
                <div class="flex flex-wrap gap-1">
                    @for (item of formatting; track item.label) {
                        <ui-tooltip>
                            <button
                                uiButton
                                uiTooltipTrigger
                                variant="outline"
                                size="icon-sm"
                                [attr.aria-label]="item.label"
                            >
                                <ui-icon [icon]="item.icon" />
                            </button>
                            <ui-tooltip-content>{{ item.label }}</ui-tooltip-content>
                        </ui-tooltip>
                    }
                </div>
            </ui-tooltip-provider>
        </section>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">One tooltip for multiple buttons</h3>
            <ui-tooltip #shared="uiTooltip">
                <div class="flex flex-wrap gap-2">
                    <button uiButton uiTooltipTrigger variant="outline">Files</button>
                    <button uiButton uiTooltipTrigger variant="outline">All files</button>
                </div>
                <ui-tooltip-content>Open file list</ui-tooltip-content>
            </ui-tooltip>
            <button uiButton uiTooltipTrigger [tooltip]="shared" variant="outline">
                External button
            </button>
        </section>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">Controlled opening</h3>
            <div class="flex flex-wrap items-center gap-2">
                <button
                    uiButton
                    variant="outline"
                    [attr.aria-pressed]="controlled()"
                    (click)="controlled.set(!controlled())"
                >
                    {{ controlled() ? 'Hide' : 'Show' }} tooltip
                </button>
                <ui-tooltip [(open)]="controlled">
                    <button uiButton uiTooltipTrigger variant="secondary" [closeOnClick]="false">
                        Angular signal
                    </button>
                    <ui-tooltip-content>State controlled by a signal</ui-tooltip-content>
                </ui-tooltip>
            </div>
        </section>
        <section class="space-y-3">
            <h3 class="text-sm font-medium">Compatible wrapper and dialog</h3>
            <div class="flex flex-wrap gap-2">
                <ui-tooltip>
                    <ui-tooltip-trigger>
                        <button uiButton variant="outline">Wrapper</button>
                    </ui-tooltip-trigger>
                    <ui-tooltip-content>Existing composition is supported</ui-tooltip-content>
                </ui-tooltip>
                <ui-dialog>
                    <button uiButton uiDialogTrigger variant="outline">
                        Dialog with a tooltip
                    </button>
                    <ui-dialog-content>
                        <ui-dialog-title>Tooltip inside a dialog</ui-dialog-title>
                        <ui-dialog-description>
                            Tab opens the tooltip. Escape closes it first, then the dialog.
                        </ui-dialog-description>
                        <ui-tooltip>
                            <button
                                uiButton
                                uiTooltipTrigger
                                variant="outline"
                                aria-label="Additional dialog details"
                            >
                                Description
                            </button>
                            <ui-tooltip-content>Additional dialog details</ui-tooltip-content>
                        </ui-tooltip>
                    </ui-dialog-content>
                </ui-dialog>
            </div>
        </section>
    </div>
</ui-tooltip-provider>
```

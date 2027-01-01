# Toast

Show a brief notification with an optional action.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add toast` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add toast` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add toast` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add toast` | `bun install` |

Import from `@ui/components/toast`.

## Anatomy

- `ui-toast-item` → [`UiToastItemComponent`](../../packages/ui/components/toast/toast-item/toast-item.component.ts)
- `ui-toaster` → [`UiToasterComponent`](../../packages/ui/components/toast/toaster/toaster.component.ts)

## API

### UiToastItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| toast | input | import("@angular/core").InputSignal&lt;UiToastRecord&gt; | Full toast model. Updating the same ID preserves the DOM and stack. |
| position | input | import("@angular/core").InputSignal&lt;UiToastPosition&gt; | Determines the entry edge, coordinate origin, and swipe direction. |
| index | input | import("@angular/core").InputSignal&lt;number&gt; | Index zero identifies the newest card at the front. |
| expanded | input | import("@angular/core").InputSignal&lt;boolean&gt; | Expanding the stack makes actions available on all visible cards. |
| offset | input | import("@angular/core").InputSignal&lt;number&gt; | Sum of unscaled natural heights and gaps before this card. |
| frontHeight | input | import("@angular/core").InputSignal&lt;number&gt; | Shared collapsed height measured from the front toast. |
| progressBar | input | import("@angular/core").InputSignal&lt;boolean&gt; | Shows progress only for toasts with a finite duration. |
| liveClock | input | import("@angular/core").InputSignal&lt;boolean&gt; | Reads the remaining time from the engine only for cards in a shared Toaster. Standalone cards default to a fully controlled input model, including their own progress. |
| maxHeight | input | import("@angular/core").InputSignal&lt;number&gt; | Available viewport height. A standalone card has no default limit. |
| collapsedOffset | input | import("@angular/core").InputSignal&lt;number&gt; | Visible strip of the next card in a collapsed stack. |
| limited | input | import("@angular/core").InputSignal&lt;boolean&gt; | Cards beyond the visible limit fade out and become unfocusable. |
| closeLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible labels are also available when using the card without `ui-toaster`. |
| fullTextLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| heightChange | output | import("@angular/core").OutputEmitterRef&lt;{ readonly id: UiToastId; readonly height: number; }&gt; | Natural height including the border, unaffected by scaling. |
| interactionChange | output | import("@angular/core").OutputEmitterRef&lt;boolean&gt; | Keeps the entire stack expanded until pointer capture ends or is canceled. |

### UiToasterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| toasterId | input | import("@angular/core").InputSignal&lt;string&gt; | Destination channel. An empty string preserves the original global Toast behavior. |
| hotkey | input | import("@angular/core").InputSignal&lt;readonly string[]&gt; | Keyboard shortcut for moving focus to notifications. An empty list disables the shortcut. |
| mobileOffset | input | import("@angular/core").InputSignal&lt;UiToastOffset \| null&gt; | Optional offsets specific to narrow viewports. |
| position | input | import("@angular/core").InputSignal&lt;UiToastPosition&gt; | Position for new toasts that omit a placement. |
| duration | input | import("@angular/core").InputSignal&lt;number&gt; | Display duration in milliseconds. `Infinity` disables automatic dismissal. |
| visibleToasts | input | import("@angular/core").InputSignal&lt;number&gt; | Maximum visible card count. Short viewports reduce it automatically. |
| gap | input | import("@angular/core").InputSignal&lt;number&gt; | Gap in pixels between cards in the expanded stack. |
| expand | input | import("@angular/core").InputSignal&lt;boolean&gt; | Keeps the stack expanded. Only interaction pauses its timers. |
| closeButton | input | import("@angular/core").InputSignal&lt;boolean&gt; | Displays a keyboard-accessible close button inside the card. |
| richColors | input | import("@angular/core").InputSignal&lt;boolean&gt; | Uses the semantic status background in place of the standard surface. |
| offset | input | import("@angular/core").InputSignal&lt;UiToastOffset&gt; | Numbers represent pixels. Strings can use `rem`, `env()`, or `calc()`. |
| collapsedOffset | input | import("@angular/core").InputSignal&lt;number&gt; | Height in pixels of the visible strip on each card behind the front one. |
| zIndex | input | import("@angular/core").InputSignal&lt;number&gt; | Stacking level of the shared toast layer relative to the rest of the application. |
| progressBar | input | import("@angular/core").InputSignal&lt;boolean&gt; | Optional remaining-time indicator, off by default. |
| showClearAllButton | input | import("@angular/core").InputSignal&lt;boolean&gt; | Adds a button that clears only the toasts at its own position. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Angular i18n translates system labels, which callers can override at runtime. |
| clearAllLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| closeLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| fullTextLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `Escape`, `Tab`.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/toast-examples.component.ts) for imports, state, and event handlers.

```html
<div class="example-stack">
    <div class="example-row">
        <label uiLabel class="flex-wrap">
            Placement
            <ui-select
                class="w-44 max-w-full"
                [items]="placements"
                [value]="toastPosition()"
                (valueChange)="setToastPosition($event)"
            >
                <ui-select-trigger size="default" aria-label="Notification placement">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false" align="start">
                    @for (option of placements; track option.value) {
                        <ui-select-item [value]="option.value">
                            {{ option.label }}
                        </ui-select-item>
                    }
                </ui-select-content>
            </ui-select>
        </label>
    </div>
    <div class="example-row">
        <label uiLabel>
            <ui-checkbox [(checked)]="toastRichColors" />
            Rich colors
        </label>
        <label uiLabel>
            <ui-checkbox [(checked)]="toastExpanded" />
            Expanded stack
        </label>
        <label uiLabel>
            <ui-checkbox [(checked)]="toastProgress" />
            Duration indicator
        </label>
        <label uiLabel>
            <ui-checkbox [(checked)]="toastPersistent" />
            Keep notifications open
        </label>
    </div>
    <div class="example-row">
        <button uiButton variant="outline" (click)="showToast()">Show notification</button>
        <button uiButton variant="outline" (click)="showSuccessToast()">Success</button>
        <button uiButton variant="outline" (click)="showWarningToast()">Warning</button>
        <button uiButton variant="outline" (click)="showErrorToast()">Error</button>
        <button uiButton variant="outline" (click)="showInfoToast()">Information</button>
    </div>
    <div class="example-row">
        <button uiButton variant="outline" (click)="showToastStack()">Stack of three</button>
        <button uiButton variant="outline" (click)="showToastSequence()">Quick sequence</button>
        <button uiButton variant="outline" (click)="showLongToast()">Long text</button>
        <button uiButton variant="outline" (click)="showPromiseToast()">Updating</button>
        <button uiButton variant="ghost" (click)="clearToasts()">Clear notifications</button>
        <button
            uiButton
            variant="ghost"
            [attr.aria-pressed]="theme.isDarkTheme()"
            (click)="theme.toggleBetweenLightAndDark()"
        >
            Dark theme
        </button>
    </div>
</div>
<ui-toaster
    [position]="toastPosition()"
    [richColors]="toastRichColors()"
    [expand]="toastExpanded()"
    [progressBar]="toastProgress()"
    [duration]="toastPersistent() ? persistentDuration : 5000"
/>
```

# Layout

Compose a page from stacks, responsive grids, surfaces and named slots.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add layout` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add layout` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add layout` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add layout` | `bun install` |

Import from `@ui/components/layout`.

## Anatomy

- `ui-stack` → [`UiStackComponent`](../../packages/ui/components/layout/layout.component.ts)
- `ui-grid` → [`UiGridComponent`](../../packages/ui/components/layout/layout.component.ts)
- `ui-split` → [`UiSplitComponent`](../../packages/ui/components/layout/layout.component.ts)
- `ui-flex` → [`UiFlexComponent`](../../packages/ui/components/layout/layout.component.ts)
- `ui-container` → [`UiContainerComponent`](../../packages/ui/components/layout/layout.component.ts)
- `ui-section` → [`UiSectionComponent`](../../packages/ui/components/layout/layout.component.ts)
- `ui-cluster` → [`UiClusterComponent`](../../packages/ui/components/layout/layout.component.ts)
- `ui-surface` → [`UiSurfaceComponent`](../../packages/ui/components/layout/layout.component.ts)
- `ng-template[uiSlot]` → [`UiSlotDirective`](../../packages/ui/components/layout/slot.directive.ts)
- `ui-page` → [`UiPageComponent`](../../packages/ui/components/layout/page.component.ts)
- `ui-page-header` → [`UiPageHeaderComponent`](../../packages/ui/components/layout/page.component.ts)
- `ui-page-content` → [`UiPageContentComponent`](../../packages/ui/components/layout/page.component.ts)
- `ui-page-footer` → [`UiPageFooterComponent`](../../packages/ui/components/layout/page.component.ts)
- `ui-filter-bar` → [`UiFilterBarComponent`](../../packages/ui/components/layout/page.component.ts)

## API

### UiStackComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between stacked children. Defaults to md. |

### UiGridComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between adjacent rows and columns. Defaults to md. |
| columns | input | import("@angular/core").InputSignalWithTransform&lt;number, number&gt; | Maximum track count. Defaults to two. Fractions round down, values are limited to 1–12, and non-finite numbers select a single column. |
| responsive | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Fits columns to the available space by default. Disable to keep exactly the requested number of tracks, including empty ones. |

### UiSplitComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between the two panes, including when stacked. Defaults to md. |

### UiFlexComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between flex items and wrapped lines. Defaults to md. |
| direction | input | import("@angular/core").InputSignal&lt;"row" \| "column"&gt; | Sets the main axis to a logical row by default. |
| wrap | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows items to wrap by default so actions stay reachable on narrow screens. |
| align | input | import("@angular/core").InputSignal&lt;"start" \| "end" \| "center" \| "stretch" \| "baseline"&gt; | Controls cross-axis alignment. Defaults to stretch. |
| justify | input | import("@angular/core").InputSignal&lt;"start" \| "end" \| "center" \| "space-between" \| "space-around"&gt; | Distributes items on the main axis, beginning at the logical start by default. |

### UiContainerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between sections in the centered column. Defaults to md. |

### UiSectionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between related content groups. Defaults to md. |

### UiClusterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between items and wrapped rows. Defaults to md. |

### UiSurfaceComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between elements inside the surface. Defaults to md. |

### UiSlotDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| uiSlot | input | import("@angular/core").InputSignal&lt;UiSlotName&gt; | Required placement for this template. The first direct child wins when a name repeats. |

### UiPageComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between page sections and named slots. Defaults to md. |
| empty | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows the empty template in place of the body. Defaults to false. Without an empty template the body stays visible. Hidden controls stay mounted and keep form values. |

### UiPageHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between the heading and projected actions. Defaults to md. |
| title | input | import("@angular/core").InputSignal&lt;string&gt; | Optional page heading. Omit it to project your own heading level. |
| description | input | import("@angular/core").InputSignal&lt;string&gt; | Optional supporting text below the heading. Empty by default. |

### UiPageContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between blocks in the main content area. Defaults to md. |

### UiPageFooterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between footer controls. Defaults to md. |

### UiFilterBarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| gap | input | import("@angular/core").InputSignal&lt;UiLayoutGap&gt; | Spacing between filters and wrapped rows. Defaults to md. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/layout-examples.component.ts) for imports, state, and event handlers.

```html
<ui-container>
    <ui-page [empty]="!matches().length">
        <ui-page-header>
            <h3 class="text-lg font-medium">Review queue</h3>
        </ui-page-header>
        <ui-filter-bar aria-label="Review status" gap="sm">
            @for (status of statuses; track status) {
                <button
                    type="button"
                    uiButton
                    [variant]="status === selected() ? 'default' : 'outline'"
                    [attr.aria-pressed]="status === selected()"
                    (click)="selected.set(status)"
                >
                    {{ status }}
                </button>
            }
        </ui-filter-bar>
        <ui-page-content>
            <ui-grid [columns]="3">
                @for (item of matches(); track item.title) {
                    <ui-surface gap="sm">
                        <h4 class="font-medium">{{ item.title }}</h4>
                        <p class="text-muted-foreground">{{ item.status }}</p>
                    </ui-surface>
                }
            </ui-grid>
        </ui-page-content>
        <ng-template uiSlot="empty">
            <p>No archived documents.</p>
        </ng-template>
        <ui-page-footer>
            <output class="text-muted-foreground">
                Showing {{ matches().length }} of {{ items.length }} documents
            </output>
        </ui-page-footer>
    </ui-page>
</ui-container>
```

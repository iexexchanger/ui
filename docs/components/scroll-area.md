# Scroll Area

Keep scrolling inside a region with custom scrollbars.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add scroll-area` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add scroll-area` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add scroll-area` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add scroll-area` | `bun install` |

Import from `@ui/components/scroll-area`.

## Anatomy

- `ui-scroll-area-viewport` → [`UiScrollAreaViewportComponent`](../../packages/ui/components/scroll-area/scroll-area-viewport.component.ts)
- `ui-scroll-area` → [`UiScrollAreaComponent`](../../packages/ui/components/scroll-area/scroll-area.component.ts)
- `ui-scroll-area-scrollbar` → [`UiScrollAreaScrollbarComponent`](../../packages/ui/components/scroll-area/scroll-area-scrollbar.component.ts)
- `ui-scroll-area-thumb` → [`UiScrollAreaThumbComponent`](../../packages/ui/components/scroll-area/scroll-area-thumb.component.ts)
- `ui-scroll-area-corner` → [`UiScrollAreaCornerComponent`](../../packages/ui/components/scroll-area/scroll-area-corner.component.ts)

## API

### UiScrollAreaViewportComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| tabindex | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Adds the viewport to the tab order without extra buttons. Set `tabindex=-1` explicitly for a viewport inside a composite widget. |
| overscrollBehavior | input | import("@angular/core").InputSignal&lt;"none" \| "auto" \| "contain"&gt; | Controls scrolling at the viewport boundary. By default, momentum stays inside the viewport. Set `auto` to allow scrolling to continue on the parent page. |

### UiScrollAreaComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| type | input | import("@angular/core").InputSignal&lt;UiScrollAreaType&gt; | Scrollbar visibility mode. |
| dir | input | import("@angular/core").InputSignal&lt;UiScrollAreaDirection \| null&gt; | Explicit text direction. A `null` value inherits the parent direction. |
| scrollHideDelay | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Delay in milliseconds before hiding the bars after scrolling stops. Zero ends the state on the next task with no additional delay. |
| scrollbarSize | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Scrollbar thickness. |
| minThumbSize | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Minimum thumb size. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables custom scrollbars.  Native scrolling remains available inside the viewport. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiScrollAreaScrollbarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| orientation | input | import("@angular/core").InputSignal&lt;UiScrollAreaOrientation&gt; | Scrollbar orientation. |
| forceMount | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps this part in the layout even when the content fits. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes. |

### UiScrollAreaThumbComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes. |

### UiScrollAreaCornerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| forceMount | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps this part in the layout even when the content fits. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/scroll-area-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
    <div class="grid min-w-0 gap-8 md:grid-cols-2">
        <section class="min-w-0 space-y-3" data-example="scroll-area-vertical">
            <h3 class="text-sm font-medium">Vertical scrolling</h3>
            <ui-scroll-area class="h-72 w-full max-w-64 rounded-lg border">
                <ui-scroll-area-viewport aria-label="Library versions">
                    <div class="p-4">
                        <h4 class="mb-4 text-sm font-medium">Versions</h4>
                        @for (version of versions; track version) {
                            <div class="border-b py-2 text-sm last:border-0">
                                {{ version }}
                            </div>
                        }
                    </div>
                </ui-scroll-area-viewport>
                <ui-scroll-area-scrollbar>
                    <ui-scroll-area-thumb />
                </ui-scroll-area-scrollbar>
                <ui-scroll-area-corner />
            </ui-scroll-area>
        </section>

        <section class="min-w-0 space-y-3" data-example="scroll-area-horizontal">
            <h3 class="text-sm font-medium">Horizontal scrolling</h3>
            <ui-scroll-area class="w-full rounded-lg border">
                <ui-scroll-area-viewport aria-label="Interface palettes">
                    <div class="flex w-max gap-4 p-4 pb-5">
                        @for (palette of palettes; track palette.name) {
                            <figure class="w-40 shrink-0 space-y-2">
                                <div
                                    class="h-36 rounded-md"
                                    [style.background]="palette.color"
                                ></div>
                                <figcaption class="text-xs text-muted-foreground">
                                    {{ palette.name }}
                                </figcaption>
                            </figure>
                        }
                    </div>
                </ui-scroll-area-viewport>
                <ui-scroll-area-scrollbar orientation="horizontal">
                    <ui-scroll-area-thumb />
                </ui-scroll-area-scrollbar>
            </ui-scroll-area>
        </section>

        @for (direction of directions; track direction) {
            <section
                [attr.dir]="direction"
                class="min-w-0 space-y-3"
                [attr.data-example]="'scroll-area-both-' + direction"
            >
                <h3 class="text-sm font-medium">Two scrollbars · {{ direction }}</h3>
                <ui-scroll-area [dir]="direction" class="h-56 w-full rounded-lg border">
                    <ui-scroll-area-viewport [aria-label]="'Grid ' + direction">
                        <div class="grid w-max grid-cols-10 gap-2 p-4">
                            @for (cell of cells; track cell) {
                                <div
                                    class="grid size-12 place-items-center rounded-md bg-muted text-sm"
                                >
                                    {{ cell }}
                                </div>
                            }
                        </div>
                    </ui-scroll-area-viewport>
                    <ui-scroll-area-scrollbar>
                        <ui-scroll-area-thumb />
                    </ui-scroll-area-scrollbar>
                    <ui-scroll-area-scrollbar orientation="horizontal">
                        <ui-scroll-area-thumb />
                    </ui-scroll-area-scrollbar>
                    <ui-scroll-area-corner />
                </ui-scroll-area>
            </section>
        }

        <section class="min-w-0 space-y-3" data-example="scroll-area-dynamic">
            <h3 class="text-sm font-medium">Dynamic content</h3>
            <div class="flex flex-wrap gap-2">
                <button uiButton size="sm" variant="outline" (click)="addRows()">Add rows</button>
                <button uiButton size="sm" variant="outline" (click)="resetRows()">
                    Reset rows
                </button>
            </div>
            <ui-scroll-area class="h-44 w-full rounded-lg border">
                <ui-scroll-area-viewport aria-label="Dynamic list">
                    <div class="space-y-2 p-4">
                        @for (row of rows(); track row) {
                            <p class="text-sm">Item {{ row }}</p>
                        }
                    </div>
                </ui-scroll-area-viewport>
                <ui-scroll-area-scrollbar>
                    <ui-scroll-area-thumb />
                </ui-scroll-area-scrollbar>
            </ui-scroll-area>
        </section>

        <section class="min-w-0 space-y-3" data-example="scroll-area-visibility">
            <h3 class="text-sm font-medium">Scrollbar visibility</h3>
            <div class="flex flex-wrap gap-2">
                @for (mode of modes; track mode) {
                    <button
                        uiButton
                        size="sm"
                        [variant]="visibility() === mode ? 'default' : 'outline'"
                        [attr.aria-pressed]="visibility() === mode"
                        (click)="visibility.set(mode)"
                    >
                        {{ mode }}
                    </button>
                }
            </div>
            <ui-scroll-area [type]="visibility()" class="h-44 w-full rounded-lg border">
                <ui-scroll-area-viewport aria-label="Scrollbar visibility modes">
                    <div class="space-y-2 p-4">
                        @for (version of versions; track version) {
                            <p class="text-sm">{{ version }}</p>
                        }
                    </div>
                </ui-scroll-area-viewport>
                <ui-scroll-area-scrollbar>
                    <ui-scroll-area-thumb />
                </ui-scroll-area-scrollbar>
            </ui-scroll-area>
        </section>
    </div>
    <button
        uiButton
        variant="outline"
        size="sm"
        class="mt-6"
        [attr.aria-pressed]="dark()"
        (click)="toggleTheme()"
    >
        Dark Scroll Area theme
    </button>
</div>
```

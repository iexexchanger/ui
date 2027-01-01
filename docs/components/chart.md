# Chart

Plot numeric data in an accessible SVG chart.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add chart` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add chart` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add chart` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add chart` | `bun install` |

Import from `@ui/components/chart`.

## Anatomy

- `ui-chart` → [`UiChartComponent`](../../packages/ui/components/chart/chart.component.ts)

## API

### UiChartComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| data | input | import("@angular/core").InputSignal&lt;readonly T[]&gt; | Data in observation order. Replacing the array selects the last sample. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Shared accessible name for the figure, slider, and table. |
| variant | input | import("@angular/core").InputSignal&lt;UiChartVariant&gt; | Changing the chart type preserves the selected observation. |
| config | input | import("@angular/core").InputSignal&lt;Readonly&lt;Record&lt;string, import("./chart.types").UiChartConfigEntry&gt;&gt;&gt; | Series and category definitions. Single-series samples use the `value` key. |
| cartesian | input | import("@angular/core").InputSignal&lt;UiChartCartesianOptions&gt; | Axes, grouping, curves, and labels for line, area, and bar charts. |
| polar | input | import("@angular/core").InputSignal&lt;UiChartPolarOptions&gt; | Sector, ring, arc, and radar grid styles. |
| legend | input | import("@angular/core").InputSignal&lt;boolean \| UiChartLegendOptions&gt; | Legend for series or for categories with individually colored segments. |
| tooltip | input | import("@angular/core").InputSignal&lt;boolean \| UiChartTooltipOptions&gt; | Pointer and keyboard tooltip. Set to `false` to hide it while retaining accessible slider and table labels. |
| activeIndex | input | import("@angular/core").InputSignal&lt;number \| undefined&gt; | Original row index including gaps. Without a binding, new data opens at the last available observation. |
| activeIndexChange | output | import("@angular/core").OutputEmitterRef&lt;number&gt; | Row index selected by the user. Supports `[(activeIndex)]`. |
| showCaption | input | import("@angular/core").InputSignal&lt;boolean&gt; | Keeps the caption available to screen readers when an external heading is visible. |
| showCursor | input | import("@angular/core").InputSignal&lt;boolean&gt; | Hides the slider track in compact mode while preserving keyboard controls and a focus ring around the plot. |
| showTableToggle | input | import("@angular/core").InputSignal&lt;boolean&gt; | Allows external control of the table through `showTable`. |
| showTable | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Creates the source data table when opened and releases all rows when closed. |
| formatter | input | import("@angular/core").InputSignal&lt;UiChartFormatter \| null&gt; | Optional formatter for numeric labels and table values. Specify locale and rounding rules explicitly for consistent SSR. |
| emptyText | input | import("@angular/core").InputSignal&lt;string&gt; | Text to display when the chart has no finite values. |
| tableLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Label for the table toggle button. |
| pointChange | output | import("@angular/core").OutputEmitterRef&lt;T&gt; | Original observation selected with the slider. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/chart-examples.component.ts) for imports, state, and event handlers.

```html
<div class="chart-gallery">
    <div class="families" role="group" aria-label="Chart family">
        @for (item of families; track item.key) {
            <button
                type="button"
                [attr.aria-pressed]="family() === item"
                (click)="family.set(item)"
            >
                <ui-icon [icon]="item.icon" aria-hidden="true" />
                {{ item.title }}
            </button>
        }
    </div>
    <div class="toolbar">
        <div class="example-picker">
            <ui-select
                class="min-w-0 max-w-full"
                [items]="examples()"
                [value]="exampleId()"
                (valueChange)="selectExample($event)"
            >
                <ui-select-trigger size="sm" aria-label="Chart example">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false" align="start">
                    @for (option of examples(); track option.value) {
                        <ui-select-item [value]="option.value">
                            {{ option.label }}
                        </ui-select-item>
                    }
                </ui-select-content>
            </ui-select>
            <div class="pager">
                <button type="button" aria-label="Previous example" (click)="move(-1)">
                    <ui-icon [icon]="previousIcon" aria-hidden="true" />
                </button>
                <span class="counter" dir="ltr">
                    {{ position() + 1 }} / {{ family().examples.length }}
                </span>
                <button type="button" aria-label="Next example" (click)="move(1)">
                    <ui-icon [icon]="nextIcon" aria-hidden="true" />
                </button>
            </div>
        </div>
        <div class="palettes" role="group" aria-label="Chart palette">
            @for (item of palettes; track item.name) {
                <button
                    type="button"
                    [title]="item.name"
                    [attr.aria-label]="item.name"
                    [attr.aria-pressed]="palette() === item"
                    [style.--swatch]="item.color"
                    (click)="palette.set(item)"
                ></button>
            }
        </div>
    </div>
    <section
        class="display"
        [attr.data-chart-example]="exampleId()"
        [style.--chart-1]="palette().color"
    >
        <header class="display-header">
            <div>
                <h3>{{ title() }}</h3>
                <p>{{ sample().caption }}</p>
            </div>
            @switch (example().controls) {
                @case ('period') {
                    <ui-select
                        class="min-w-0 max-w-full"
                        [items]="periods"
                        [value]="period().value"
                        (valueChange)="selectPeriod($event)"
                    >
                        <ui-select-trigger size="sm" aria-label="Date range">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content [alignItemWithTrigger]="false" align="start">
                            @for (option of periods; track option.value) {
                                <ui-select-item [value]="option.value">
                                    {{ option.label }}
                                </ui-select-item>
                            }
                        </ui-select-content>
                    </ui-select>
                }
                @case ('device') {
                    <div class="devices" role="group" aria-label="Page views by device">
                        @for (item of devices; track item.key) {
                            <button
                                type="button"
                                [attr.aria-pressed]="device() === item.key"
                                (click)="device.set(item.key)"
                            >
                                {{ item.label }}
                                <strong>{{ item.total }}</strong>
                            </button>
                        }
                    </div>
                }
                @case ('month') {
                    <ui-select
                        class="min-w-0 max-w-full"
                        [items]="months()"
                        [value]="activeMonth()"
                        (valueChange)="selectMonth($event)"
                    >
                        <ui-select-trigger size="sm" aria-label="Active month">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content [alignItemWithTrigger]="false" align="start">
                            @for (option of months(); track option.value) {
                                <ui-select-item [value]="option.value">
                                    {{ option.label }}
                                </ui-select-item>
                            }
                        </ui-select-content>
                    </ui-select>
                }
                @case ('layers') {
                    <div class="layers" role="group" aria-label="Chart layers">
                        @for (name of layerNames; track name) {
                            <button
                                type="button"
                                [attr.aria-pressed]="layers()[name]"
                                (click)="toggleLayer(name)"
                            >
                                <ui-icon [icon]="checkIcon" aria-hidden="true" />
                                {{ name }}
                            </button>
                        }
                    </div>
                }
            }
        </header>
        <div class="plot">
            <ui-chart
                [variant]="example().variant ?? family().variant"
                [data]="sample().rows"
                [config]="sample().config"
                [label]="title()"
                [cartesian]="cartesian()"
                [polar]="example().polar ?? {}"
                [tooltip]="tooltip()"
                [legend]="legend()"
                [showCaption]="false"
                [showCursor]="false"
                [showTableToggle]="false"
                [showTable]="showTable()"
                [(activeIndex)]="activeIndex"
            />
        </div>
        <div class="table-footer">
            <button
                type="button"
                class="table-toggle"
                [attr.aria-describedby]="rowCountId"
                [attr.aria-expanded]="showTable()"
                (click)="showTable.set(!showTable())"
            >
                <ui-icon [icon]="tableIcon" aria-hidden="true" />
                Data table
            </button>
            <span [id]="rowCountId">
                {{ sample().rows.length }}
                {{ sample().rows.length === 1 ? 'row' : 'rows' }}
            </span>
            <ui-icon [icon]="expandIcon" aria-hidden="true" />
        </div>
    </section>
</div>
```

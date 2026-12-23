import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    linkedSignal,
    signal,
} from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Table } from '@lucide/icons';
import {
    UiChartComponent,
    type UiChartCartesianOptions,
    type UiChartMultiDatum,
    type UiChartTooltipOptions,
} from '@ui/components/chart';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectValue, UiSelectOption } from '@ui/components/select';
import { UiIdGenerator } from '@ui/utils/id-generator';
import { ExampleCardComponent } from '../../example-card.component';
import { chartFamilies, type ChartExample, type ChartFamily } from './chart-gallery';
import type { ChartSample } from './chart-samples';
import {
    deviceChoices,
    deviceTotal,
    deviceVisits,
    periodVisits,
    type DeviceKey,
} from './chart-traffic';

/**
 * Independent series in the grouped chart. Start with the Multiple example and let users add
 * the legend.
 */
const defaultLayers = { Grid: true, Axis: true, Tooltip: true, Legend: false };

/**
 * Shared colors for light and dark backgrounds. CSS variable changes stay within the current
 * example.
 */
const palettes = [
    { name: 'Neutral', color: 'var(--foreground)' },
    { name: 'Blue', color: 'light-dark(#1d4ed8, #60a5fa)' },
    { name: 'Green', color: 'light-dark(#047857, #34d399)' },
    { name: 'Amber', color: 'light-dark(#b45309, #fbbf24)' },
    { name: 'Violet', color: 'light-dark(#7c3aed, #a78bfa)' },
    { name: 'Rose', color: 'light-dark(#be123c, #fb7185)' },
] as const;

/**
 * Displays seven chart families and renders only the active SVG. Switching families opens the
 * first example. Switching data sets moves the selection to an available point. The table,
 * keyboard focus, and tooltip share one UiChart instance.
 */
@Component({
    selector: 'iex-chart-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiIconComponent,
        UiChartComponent,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Chart"
            description="Compare trends and proportions across 70 examples. Explore values with the keyboard or open the data table."
            packageName="@ui/components/chart"
        >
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
        </iex-example-card>
    `,
    styleUrl: './chart-examples.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartDetailedExamplesComponent {
    /** The row count supplements the button's stable accessible name when the period changes. */
    protected readonly rowCountId = inject(UiIdGenerator).getId('chart-row-count-');
    protected readonly previousIcon = ChevronLeft;
    protected readonly nextIcon = ChevronRight;
    protected readonly tableIcon = Table;
    protected readonly expandIcon = ChevronDown;
    protected readonly checkIcon = Check;
    protected readonly palettes = palettes;
    protected readonly palette = signal<(typeof palettes)[number]>(palettes[0]);
    protected readonly layers = signal(defaultLayers);
    protected readonly layerNames = ['Grid', 'Axis', 'Tooltip', 'Legend'] as const;
    protected readonly families = chartFamilies;
    protected readonly family = signal<ChartFamily>(chartFamilies[0]);
    protected readonly example = linkedSignal<ChartExample>(() => this.family().examples[0]);
    protected readonly examples = computed(
        /**
         * Include the family in each value so a delayed selection cannot match a different gallery.
         */
        (): readonly UiSelectOption[] => {
            const family = this.family();
            return family.examples.map(
                /**
                 * The recipe ID also identifies the rendered chart.
                 */
                (item: ChartExample): UiSelectOption => ({
                    value: 'chart-' + family.key + '-' + item.key,
                    label: item.title,
                }),
            );
        },
    );
    protected readonly position = computed(() => this.family().examples.indexOf(this.example()));
    protected readonly exampleId = computed(
        /**
         * Keep the menu and the visible example synchronized when a pager button is used.
         */
        (): string => this.examples()[this.position()].value,
    );
    protected readonly showTable = linkedSignal({
        source: this.example,
        computation: (): boolean => false,
    });
    protected readonly title = computed(() => {
        const family = this.family();
        const heading = family.key === 'tooltip' ? family.title : family.title + ' chart';
        return heading + ' · ' + this.example().title;
    });
    protected readonly periods = [
        { value: '90', label: 'Last 90 days', days: 90 },
        { value: '30', label: 'Last 30 days', days: 30 },
        { value: '7', label: 'Last 7 days', days: 7 },
    ];
    protected readonly period = signal(this.periods[0]);
    protected readonly devices = deviceChoices.map((item) => ({
        ...item,
        total: deviceTotal(item.key),
    }));
    protected readonly device = signal<DeviceKey>('desktop');
    protected readonly sample = computed<ChartSample>(() => {
        const example = this.example();
        if (example.controls === 'period') return periodVisits(this.period().days);
        if (example.controls === 'device') return deviceVisits(this.device());
        return example.sample ?? this.family().sample;
    });
    protected readonly activeIndex = linkedSignal(() => Math.min(1, this.sample().rows.length - 1));
    protected readonly activeMonth = computed(
        /**
         * The interactive pie can clear its cursor while switching data sets.
         */
        (): string | null => this.sample().rows[this.activeIndex()]?.label ?? null,
    );
    protected readonly months = computed(
        /**
         * Only the active pie example reads this list. Row order matches the chart cursor.
         */
        (): readonly UiSelectOption[] =>
            this.sample().rows.map(
                /**
                 * Use the same month text as the accessible chart data table.
                 */
                (row: UiChartMultiDatum): UiSelectOption => ({
                    value: row.label,
                    label: row.label,
                }),
            ),
    );
    protected readonly legend = computed(() => {
        if (this.example().controls === 'layers') return this.layers().Legend;
        return this.example().legend ?? false;
    });
    protected readonly cartesian = computed<UiChartCartesianOptions>(() => {
        const example = this.example();
        const options = { ...this.family().cartesian, ...example.cartesian };
        if (example.controls === 'period' || example.controls === 'device') {
            return { ...options, tickFormatter: String };
        }
        if (example.controls === 'layers') {
            return { ...options, axis: this.layers().Axis, grid: this.layers().Grid };
        }
        return options;
    });
    protected readonly tooltip = computed<UiChartTooltipOptions | false>(() => {
        const example = this.example();
        if (example.controls === 'layers' && !this.layers().Tooltip) return false;
        return { persistent: this.family().key === 'tooltip', ...example.tooltip };
    });

    /**
     * Toggles one series and preserves the other settings when the user returns to the example.
     * @param name Series label from the toggle group.
     */
    protected toggleLayer(name: keyof typeof defaultLayers): void {
        this.layers.update((current) => ({ ...current, [name]: !current[name] }));
    }

    /**
     * Cycles through the examples in the current chart family.
     * @param step Direction to move through the list.
     */
    protected move(step: -1 | 1): void {
        const entries = this.family().examples;
        this.example.set(entries[(this.position() + step + entries.length) % entries.length]);
    }

    /**
     * Select a recipe only if it still belongs to the active family.
     * @param value Family-qualified chart ID emitted by the picker.
     */
    protected selectExample(value: UiSelectValue): void {
        for (const [index, option] of this.examples().entries()) {
            if (option.value === value) {
                this.example.set(this.family().examples[index]);
                return;
            }
        }
    }

    /**
     * Change the range for both series without closing the data table.
     * @param value Number of days selected from the supported periods.
     */
    protected selectPeriod(value: UiSelectValue): void {
        for (const option of this.periods) {
            if (option.value === value) {
                this.period.set(option);
                return;
            }
        }
    }

    /**
     * Keep the keyboard cursor and selected slice on the same data row.
     * @param value Month label emitted by the picker.
     */
    protected selectMonth(value: UiSelectValue): void {
        for (const [index, row] of this.sample().rows.entries()) {
            if (row.label === value) {
                this.activeIndex.set(index);
                return;
            }
        }
    }
}

import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    type ElementRef,
    computed,
    inject,
    input,
    linkedSignal,
    model,
    output,
    viewChild,
} from '@angular/core';

import { UiIdGenerator } from '../../utils/id-generator';
import { UiChartCartesianComponent } from './chart-cartesian.component';
import { UiChartPolarComponent } from './chart-polar.component';
import { chartCursor, chartDataset, chartRowText } from './chart-data';
import type { UiChartCartesianOptions } from './chart-cartesian.types';
import type { UiChartPolarOptions } from './chart-polar.types';
import type {
    UiChartConfig,
    UiChartMultiDatum,
    UiChartFormatter,
    UiChartLegendOptions,
    UiChartTooltipOptions,
    UiChartVariant,
} from './chart.types';

/**
 * Matches series by key while preserving row order and gaps. A native slider provides keyboard
 * access to individual samples. The expandable table includes all original rows and gaps. Geometry
 * is identical during SSR and in the browser.
 *
 * @typeParam T Source row type returned with every field intact by `pointChange`.
 */
@Component({
    selector: 'ui-chart',
    templateUrl: './chart.component.html',
    styleUrl: './chart.component.css',
    imports: [UiDraftValueDirective, UiChartCartesianComponent, UiChartPolarComponent],
    host: {
        'data-slot': 'chart',
        '[attr.data-variant]': 'variant()',
        class: 'block min-w-0 w-full',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiChartComponent<T extends UiChartMultiDatum = UiChartMultiDatum> {
    /**
     * Data in observation order. Replacing the array selects the last sample.
     */
    readonly data = input<readonly T[]>([]);

    /**
     * Shared accessible name for the figure, slider, and table.
     */
    readonly label = input($localize`:@@uiChart.label:График`);
    protected readonly localizedLabel = uiLabel(this.label, 'uiChart.label', 'Chart');

    /**
     * Changing the chart type preserves the selected observation.
     */
    readonly variant = input<UiChartVariant>('line');

    /**
     * Series and category definitions. Single-series samples use the `value` key.
     */
    readonly config = input<UiChartConfig>({});

    /**
     * Axes, grouping, curves, and labels for line, area, and bar charts.
     */
    readonly cartesian = input<UiChartCartesianOptions>({});

    /**
     * Sector, ring, arc, and radar grid styles.
     */
    readonly polar = input<UiChartPolarOptions>({});

    /**
     * Legend for series or for categories with individually colored segments.
     */
    readonly legend = input<boolean | UiChartLegendOptions>(false);

    /**
     * Pointer and keyboard tooltip. Set to `false` to hide it while retaining accessible slider and
     * table labels.
     */
    readonly tooltip = input<boolean | UiChartTooltipOptions>(true);

    /**
     * Original row index including gaps. Without a binding, new data opens at the last available
     * observation.
     */
    readonly activeIndex = input<number>();

    /**
     * Row index selected by the user. Supports `[(activeIndex)]`.
     */
    readonly activeIndexChange = output<number>();

    /**
     * Keeps the caption available to screen readers when an external heading is visible.
     */
    readonly showCaption = input(true);

    /**
     * Hides the slider track in compact mode while preserving keyboard controls and a focus ring
     * around the plot.
     */
    readonly showCursor = input(true);

    /**
     * Allows external control of the table through `showTable`.
     */
    readonly showTableToggle = input(true);

    /**
     * Creates the source data table when opened and releases all rows when closed.
     */
    readonly showTable = model(false);

    /**
     * Optional formatter for numeric labels and table values. Specify locale and rounding rules
     * explicitly for consistent SSR.
     */
    readonly formatter = input<UiChartFormatter | null>(null);

    /**
     * Text to display when the chart has no finite values.
     */
    readonly emptyText = input($localize`:@@uiChart.empty:Нет данных`);
    protected readonly localizedEmptyText = uiLabel(this.emptyText, 'uiChart.empty', 'No data');

    /**
     * Label for the table toggle button.
     */
    readonly tableLabel = input($localize`:@@uiChart.table:Таблица значений`);
    protected readonly localizedTableLabel = uiLabel(this.tableLabel, 'uiChart.table', 'Data table');

    /**
     * Original observation selected with the slider.
     */
    readonly pointChange = output<T>();

    protected readonly tooltipId = inject(UiIdGenerator).getId('ui-chart-tooltip-');

    /**
     * Removing a plot or slider may skip `pointerleave` and `blur`. Track focus on the slider and
     * hover, position, and Escape dismissal on the plot. Preserve state for in-place updates.
     */
    private readonly cursor = viewChild<ElementRef<HTMLInputElement>>('cursor');
    private readonly plot = viewChild<ElementRef<HTMLDivElement>>('plot');
    protected readonly focused = linkedSignal({ source: this.cursor, computation: () => false });
    protected readonly pointed = linkedSignal({ source: this.plot, computation: () => false });
    protected readonly dismissed = linkedSignal({ source: this.plot, computation: () => false });
    private readonly pointerAnchor = linkedSignal({
        source: this.plot,
        computation: (): number | null => null,
    });

    protected readonly dataset = computed(() =>
        chartDataset(this.data(), this.localizedLabel(), this.formatter(), this.config()),
    );
    protected readonly legendOptions = computed(() => {
        const legend = this.legend();
        return legend === true ? {} : legend;
    });
    private readonly positiveOnly = computed(() => {
        const variant = this.variant();
        return variant === 'pie' || variant === 'donut' || variant === 'radial';
    });
    protected readonly categoryColors = computed(() => {
        const variant = this.variant();
        if (variant === 'bar') return this.cartesian().colors;
        if (variant === 'radial') return !this.polar().stacked;
        return variant === 'pie' || variant === 'donut';
    });
    protected readonly legendItems = computed(() => {
        const { rows, series } = this.dataset();
        return this.categoryColors() ? this.positions().map((index) => rows[index]) : series;
    });

    /**
     * Rows without positive values have no sector. When other rings contain data, a zero radial
     * value still has an empty track. Keep the cursor and labels on that track.
     */
    protected readonly positions = computed(() => {
        const positiveOnly = this.positiveOnly();
        const firstOnly = positiveOnly && !this.polar().stacked;
        const radial = this.variant() === 'radial';
        let hasPositive = false;
        const positions: number[] = [];
        for (const [index, row] of this.dataset().rows.entries()) {
            const count = firstOnly ? 1 : row.values.length;
            let available = false;
            for (let column = 0; column < count; column++) {
                const value = row.values[column];
                if (value === null) continue;
                if (!positiveOnly || value > 0) {
                    hasPositive = true;
                    available = true;
                    break;
                }
                if (radial && value === 0) available = true;
            }
            if (available) positions.push(index);
        }
        return hasPositive ? positions : [];
    });
    private readonly chosen = linkedSignal(() => {
        this.data();
        return this.activeIndex();
    });
    protected readonly selection = computed(() => chartCursor(this.positions(), this.chosen()));
    protected readonly selectedIndex = computed(() => this.positions()[this.selection()]);
    protected readonly active = computed(() => this.dataset().rows[this.selectedIndex()]);

    /**
     * Cache visible table labels until the data or formatter changes. Cursor movement should never
     * reprocess the entire dataset.
     */
    protected readonly tableValues = computed(() => {
        if (!this.showTable()) return [];
        const { rows, series } = this.dataset();
        return rows.map((row) => chartRowText(row, series));
    });

    protected readonly activeValues = computed(() => {
        const index = this.selectedIndex();
        return this.tableValues()[index] ?? chartRowText(this.active(), this.dataset().series);
    });

    protected readonly activeValue = computed(() => {
        const values = this.activeValues();
        if (values.length === 1) return values[0];
        return this.dataset()
            .series.map((item, index) => item.label + ': ' + values[index])
            .join(', ');
    });

    protected readonly tooltipOptions = computed(() => {
        const tooltip = this.tooltip();
        if (!tooltip || this.dismissed()) return null;
        const options = tooltip === true ? {} : tooltip;
        return options.persistent || this.focused() || this.pointed() ? options : null;
    });

    /**
     * Anchor the tooltip at a percentage of the plot width and offset it by the same percentage of
     * its own width. This keeps labels inside narrow charts.
     */
    protected readonly anchor = computed(() => {
        const pointer = this.pointerAnchor();
        if (this.pointed() && pointer !== null) return pointer + '%';
        if (this.positiveOnly() || this.variant() === 'radar' || this.cartesian().horizontal) {
            return '50%';
        }
        return ((this.selectedIndex() + 0.5) / this.data().length) * 100 + '%';
    });

    /**
     * Compute tooltip values only for the visible row. Reuse table or slider labels unless a
     * separate format is supplied.
     */
    protected readonly tooltipItems = computed(() => {
        const options = this.tooltipOptions();
        const row = this.active();
        if (!options || !row) return [];
        const category = this.categoryColors();
        const series = this.dataset().series;
        return series.map((item, index) => {
            const value = row.values[index];
            const text =
                value !== null && options.formatter
                    ? options.formatter(value, item.key, item.label)
                    : this.activeValues()[index];
            return {
                key: item.key,
                label:
                    category && options.hideLabel && series.length === 1 ? row.label : item.label,
                color: category ? row.color : item.color,
                icon: category ? (row.icon ?? item.icon) : item.icon,
                text,
            };
        });
    });

    protected readonly tooltipLabel = computed(() => {
        const options = this.tooltipOptions();
        if (!options || options.hideLabel) return '';
        const label = this.active().label;
        return options.labelFormatter?.(label) ?? label;
    });

    protected readonly tooltipTotal = computed(() => {
        const options = this.tooltipOptions();
        if (!options?.totalLabel) return '';
        const sum = this.active().values.reduce<number>((total, value) => total + (value ?? 0), 0);
        if (!Number.isFinite(sum)) return '—';
        return (
            options.formatter?.(sum, 'total', options.totalLabel) ??
            this.formatter()?.(sum) ??
            String(sum)
        );
    });

    /**
     * Tracks the pointer without measuring the tooltip. Reads geometry only for visible,
     * interactive charts.
     *
     * @param event Event inside the SVG with coordinates in viewport pixels.
     */
    protected positionTooltip(event: PointerEvent): void {
        const plot = event.currentTarget;
        if (!this.pointed() || !this.tooltipOptions() || !(plot instanceof HTMLElement)) return;
        const bounds = plot.getBoundingClientRect();
        if (!bounds.width) return;
        const x = (event.clientX - bounds.left) / bounds.width;
        const ratio = plot.matches(':dir(rtl)') ? 1 - x : x;
        this.pointerAnchor.set(Math.min(100, Math.max(0, Math.round(100 * ratio))));
    }

    /**
     * Leaves only keyboard or persistent tooltips visible after pointer exit. The next pointer
     * entry supplies a new position.
     */
    protected leavePlot(): void {
        this.pointed.set(false);
        this.pointerAnchor.set(null);
    }

    /**
     * Maps an SVG index to a slider position, selecting the closest available row when the pointer
     * falls in a gap.
     *
     * @param index Position in the original data array.
     */
    protected pick(index: number): void {
        this.pointed.set(true);
        this.select(chartCursor(this.positions(), index));
    }

    /**
     * Selects an available sample and emits the caller's original object.
     *
     * @param index Position among rows with at least one sample.
     */
    protected select(index: number): void {
        this.dismissed.set(false);
        const datum = this.data()[this.positions()[index]];
        if (datum && index !== this.selection()) {
            const sourceIndex = this.positions()[index];
            this.chosen.set(sourceIndex);
            this.activeIndexChange.emit(sourceIndex);
            this.pointChange.emit(datum);
        }
    }
}

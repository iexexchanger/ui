import type {
    UiChartConfig,
    UiChartConfigEntry,
    UiChartFormatter,
    UiChartInput,
    UiChartRow,
    UiChartSeries,
} from './chart.types';

/**
 * Series metadata and a rectangular table in source row order. Columns follow the order in which
 * their keys first appear.
 */
export interface ChartDataset {
    readonly rows: readonly UiChartRow[];
    readonly series: readonly UiChartSeries[];
}

/**
 * Honor application palette overrides. Fall back to system tokens when `--chart-N` is absent so
 * dark mode still works automatically.
 */
const chartPalette = [
    'var(--chart-1, var(--primary))',
    'var(--chart-2, color-mix(in oklch, var(--primary) 60%, var(--background)))',
    'var(--chart-3, color-mix(in oklch, var(--foreground) 78%, var(--background)))',
    'var(--chart-4, color-mix(in oklch, var(--primary) 40%, var(--background)))',
    'var(--chart-5, color-mix(in oklch, var(--foreground) 22%, var(--background)))',
];

/**
 * Accepts CSS colors and token names but excludes external SVG references. Runs identically in the
 * browser and on the server without `CSS.supports`.
 *
 * @param value Color from the data or series configuration.
 * @param fallback Local palette color for invalid input.
 */
function chartColor(value: string | undefined, fallback: string): string {
    const color = value?.trim();
    if (!color) return fallback;
    const token = /^var\(--chart-([1-5])\)$/.exec(color);
    if (token) return chartPalette[Number(token[1]) - 1];
    if (/^(?:#[a-f\d]{3,4}|#[a-f\d]{6}|#[a-f\d]{8}|[a-z]+|var\(--[\w-]+\))$/i.test(color)) {
        return color;
    }
    if (/^(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\([\w\s%.,+/-]+\)$/i.test(color)) {
        return color;
    }
    return fallback;
}

/**
 * Resolves one color for SVG and text indicators. The browser switches light and dark variants with
 * `color-scheme`.
 *
 * @param options Category or series color.
 * @param index Position in the corresponding palette.
 */
function seriesColor(options: UiChartConfigEntry | undefined, index: number): string {
    const fallback = chartPalette[index % chartPalette.length];
    if (!options?.theme) return chartColor(options?.color, fallback);
    const light = chartColor(options.theme.light, fallback);
    const dark = chartColor(options.theme.dark, fallback);
    return 'light-dark(' + light + ', ' + dark + ')';
}

/**
 * Normalizes both input shapes into one matrix. Missing and nonfinite values never shift other row
 * indices.
 *
 * @param data Samples in display order.
 * @param label Single-series label when the data supplies no key.
 * @param formatter Default formatter for finite numbers.
 * @param config Labels, units, and colors by series key or category name.
 * @returns Rows and columns shared by the SVG, table, and keyboard navigation.
 */
export function chartDataset(
    data: readonly UiChartInput[],
    label: string,
    formatter: UiChartFormatter | null,
    config: UiChartConfig,
): ChartDataset {
    const keys = new Set<string>();
    for (const datum of data) {
        if ('values' in datum) {
            for (const key of Object.keys(datum.values)) keys.add(key);
        } else {
            keys.add('value');
        }
    }
    const series = Array.from(keys, (key, index) => {
        const entry = Object.hasOwn(config, key) ? config[key] : undefined;
        return {
            key,
            label: entry?.label ?? (key === 'value' ? label : key),
            color: seriesColor(entry, index),
            icon: entry?.icon,
            formatter: entry?.formatter ?? formatter ?? undefined,
        };
    });
    const rows = data.map((datum, index) => {
        const values = series.map(({ key }) => {
            if (!('values' in datum) && key !== 'value') return null;
            const value = 'values' in datum ? datum.values[key] : datum.value;
            return Number.isFinite(value) ? value : null;
        });
        const entry = Object.hasOwn(config, datum.label) ? config[datum.label] : undefined;
        return {
            label: entry?.label ?? datum.label,
            color: chartColor(datum.color, seriesColor(entry, index)),
            icon: entry?.icon,
            values,
        };
    });
    return { rows, series };
}

/**
 * Formats cells only for the active row or when the full table opens.
 *
 * @param row Row with normalized gaps.
 * @param series Column styles in row value order.
 * @returns Numeric labels with a dash for each missing value.
 */
export function chartRowText(row: UiChartRow, series: readonly UiChartSeries[]): string[] {
    return row.values.map((value, index) =>
        value === null ? '—' : (series[index].formatter?.(value) ?? String(value)),
    );
}

/**
 * Finds the closest available sample in logarithmic time, breaking ties in favor of the earlier
 * row. An omitted index selects the last point.
 *
 * @param positions Sorted indices of available rows.
 * @param index Source index including gaps.
 * @returns Position in the native slider range, or −1 if there are no points.
 */
export function chartCursor(positions: readonly number[], index: number | undefined): number {
    const last = positions.length - 1;
    if (index === undefined || !Number.isFinite(index) || last < 0) return last;
    let left = 0;
    let right = last;
    while (left < right) {
        const middle = Math.floor((left + right) / 2);
        if (positions[middle] < index) left = middle + 1;
        else right = middle;
    }
    if (left > 0 && index - positions[left - 1] <= positions[left] - index) return left - 1;
    return left;
}

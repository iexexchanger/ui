/**
 * Chart types with a shared numeric axis and evenly spaced observations.
 */
export type UiChartCartesianVariant = 'line' | 'bar' | 'area';

/**
 * Polar chart types. Pie charts represent positive shares, while radar charts also support negative
 * values.
 */
export type UiChartPolarVariant = 'pie' | 'donut' | 'radar' | 'radial';

/**
 * Visualization of the same source rows.
 */
export type UiChartVariant = UiChartCartesianVariant | UiChartPolarVariant;

/**
 * Single-series observation in the legacy format. A `null` value preserves a gap. Row colors apply
 * to individual bars and sectors.
 */
export interface UiChartDatum {
    readonly label: string;
    readonly value: number | null;
    readonly color?: string;
}

/**
 * Multi-series observation. Keys in `values` match `config` entries. A missing key represents a
 * gap, distinct from a zero sample.
 */
export interface UiChartMultiDatum {
    readonly label: string;
    readonly values: Readonly<Record<string, number | null>>;
    readonly color?: string;
}

/**
 * Supported input row. Single-series observations use the `value` key.
 */
export type UiChartInput = UiChartDatum | UiChartMultiDatum;

/**
 * Formats a finite number as a label with units.
 */
export type UiChartFormatter = (value: number) => string;

/**
 * Shared series or sector label, optional text icon, and number format. The browser selects the
 * `theme` color pair according to CSS `color-scheme`.
 */
export interface UiChartConfigEntry {
    readonly label?: string;
    readonly icon?: string;
    readonly color?: string;
    readonly theme?: { readonly light: string; readonly dark: string };
    readonly formatter?: UiChartFormatter;
}

/**
 * Settings keyed by series ID or category label, independent of the data. Unused keys never add
 * series.
 */
export type UiChartConfig = Readonly<Record<string, UiChartConfigEntry>>;

/**
 * Render-ready series with a shared label and color for the SVG, table, legend, and tooltip. Its
 * position matches the column in `values`.
 */
export interface UiChartSeries {
    readonly key: string;
    readonly label: string;
    readonly color: string;
    readonly icon?: string | undefined;
    readonly formatter?: UiChartFormatter | undefined;
}

/**
 * Normalized row for geometry calculations. Gaps keep their positions and values follow chart
 * series order.
 */
export interface UiChartRow {
    readonly label: string;
    readonly values: readonly (number | null)[];
    readonly color: string;
    readonly icon?: string | undefined;
}

/**
 * Configures the tooltip independently of table labels. In `persistent` mode it stays visible after
 * pointer exit. Set `totalLabel` to add a total that skips missing values.
 */
export interface UiChartTooltipOptions {
    readonly indicator?: 'dot' | 'line' | 'dashed';
    readonly hideLabel?: boolean;
    readonly hideIndicator?: boolean;
    readonly persistent?: boolean;
    readonly labelFormatter?: (label: string) => string;
    readonly formatter?: (value: number, key: string, label: string) => string;
    readonly totalLabel?: string;
}

/**
 * Positions the legend. When icons are hidden, simple markers still associate each label with its
 * series or sector color.
 */
export interface UiChartLegendOptions {
    readonly position?: 'top' | 'bottom';
    readonly hideIcon?: boolean;
}

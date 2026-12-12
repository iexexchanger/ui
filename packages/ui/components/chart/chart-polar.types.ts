import type { UiChartRow } from './chart.types';

/**
 * Options for pie, donut, radial, and radar charts. Angles run clockwise in degrees from the top.
 * Colors, legends, number formatting, and keyboard navigation follow `UiChart`.
 */
export interface UiChartPolarOptions {
    /** Only radar charts show axis labels by default. */
    readonly labels?: 'none' | 'name' | 'value' | 'percent';
    /** Positions sector labels inside or outside the circle. */
    readonly labelPosition?: 'inside' | 'outside';
    /** Returns plain text for an observation, its index in `rows`, and its original value. */
    readonly labelFormatter?: (row: UiChartRow, index: number, value: number) => string;
    /** Connects outside labels to sectors with thin leader lines. */
    readonly labelLines?: boolean;
    /** Draws separators between sectors. Enabled by default. */
    readonly separator?: boolean;
    /** Highlights the selected category without changing its share or the data order. */
    readonly active?: boolean;
    /**
     * Pie and donut charts allocate one ring per series. Radial charts sum series within each
     * category.
     */
    readonly stacked?: boolean;
    /** Displays the selected category's value or the sum of positive values. */
    readonly center?: 'active' | 'total';
    /** Custom center text that replaces the calculated number. */
    readonly centerText?: string;
    /** Caption below the center number, such as a unit of measure. */
    readonly centerLabel?: string;
    /** Inner radius as a percentage of the outer radius, from 0 to 100. */
    readonly innerRadius?: number;
    /** Starting angle in degrees. Defaults to 0. Use −90 for an upper semicircle. */
    readonly startAngle?: number;
    /** Ending angle in degrees. Defaults to a full turn. Use 90 for an upper semicircle. */
    readonly endAngle?: number;
    /** Positive upper bound for radial or radar charts, such as 100 for percentages. */
    readonly max?: number;
    /** Rounds the ends of radial bars. */
    readonly rounded?: boolean;
    /** Draws a background track behind radial bars. */
    readonly track?: boolean;
    /** Radar grid or concentric circles around radial bars. */
    readonly grid?: 'none' | 'circle' | 'polygon';
    /** Number of radar grid levels from 1 to 12. Defaults to 5. */
    readonly gridLevels?: number;
    /** Draws spokes from the center to radar grid vertices. */
    readonly gridLines?: boolean;
    /** Alternates the fill between grid levels. */
    readonly gridFill?: boolean;
    /** Labels ticks on the radar chart's radial scale. */
    readonly radiusAxis?: boolean;
    /** Fills closed radar series polygons. */
    readonly fill?: boolean;
    /** Draws individual samples over radar series lines. */
    readonly dots?: boolean;
}

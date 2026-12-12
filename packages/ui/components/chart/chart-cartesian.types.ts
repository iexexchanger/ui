/**
 * Cartesian chart options. Defaults to straight segments, a zero baseline, and a marker for the
 * selected value. Missing samples keep their category positions and break the corresponding series
 * path.
 */
export interface UiChartCartesianOptions {
    /** Interpolation between points. Monotone curves introduce no extra extrema. */
    readonly curve?: 'linear' | 'natural' | 'monotone' | 'step';

    /**
     * Stacks positive and negative values separately within each category. In `expand` mode each
     * stack spans 100%.
     */
    readonly stacked?: boolean | 'expand';

    /** Places categories on the left and runs the value axis horizontally. */
    readonly horizontal?: boolean;

    /** Value grid lines. Use `both` to add category dividers. */
    readonly grid?: boolean | 'both';

    /** Category labels. Use `both` to include the value axis. */
    readonly axis?: boolean | 'both';

    /**
     * Shortens axis labels while preserving full text in the table and tooltip.
     *
     * @param label Full category name.
     * @param index Source index before tick sampling.
     */
    readonly tickFormatter?: (label: string, index: number) => string;

    /** Labels points and bars with values, category names, or both. */
    readonly labels?: boolean | 'category' | 'both';

    /** Series-colored circles, category-colored circles, or diamond markers. */
    readonly dots?: boolean | 'colored' | 'diamond';

    /** Fades each area fill toward the zero baseline. */
    readonly gradient?: boolean;

    /** Corner radius at the free end of a bar in 320 × 160 SVG units. */
    readonly radius?: number;

    /** Colors individual bars by category instead of series. */
    readonly colors?: boolean;

    /** Outlines the selected bar, including bars within groups. */
    readonly active?: boolean;

    /** Shows a marker for each series at the selected value. Enabled by default. */
    readonly marker?: boolean;
}

import { rounded, type CartesianGeometry, type CartesianScale } from './chart-cartesian.geometry';
import type { UiChartCartesianOptions } from './chart-cartesian.types';
import type { UiChartCartesianVariant, UiChartRow, UiChartSeries } from './chart.types';

/**
 * Label position in SVG coordinates. Interpolation renders custom formatter output as plain text,
 * including any markup.
 */
export interface CartesianText {
    readonly x: number;
    readonly y: number;
    readonly text: string;
    readonly inside?: boolean;
    readonly suffix?: string;
}

/**
 * One grid path and two sets of ticks. Available axis space limits the markup regardless of the row
 * count.
 */
export interface CartesianAxes {
    readonly grid: string;
    readonly categories: readonly CartesianText[];
    readonly values: readonly CartesianText[];
}

/**
 * Samples categories evenly, including both endpoints.
 *
 * @param count Source row count.
 * @param limit Number of labels that fit on the axis.
 */
function tickIndexes(count: number, limit: number): number[] {
    const size = Math.min(count, limit);
    const interval = (count - 1) / Math.max(1, size - 1);
    return Array.from({ length: size }, (_, index) => Math.round(index * interval));
}

/**
 * Keeps endpoint ticks inside the chart. For long series, space the remaining ticks evenly and snap
 * each to the nearest category.
 *
 * @param count Row count before sampling.
 * @param scale Plot bounds and sample spacing.
 */
function categoryTicks(count: number, scale: CartesianScale): number[] {
    if (count <= 7 || scale.horizontal) return tickIndexes(count, 7);
    const first = Math.max(32, scale.start + scale.step / 2);
    const last = Math.min(288, scale.end - scale.step / 2);
    const indexes = [0];
    for (let part = 1; part < 4; part++) {
        const position = first + ((last - first) * part) / 4;
        indexes.push(Math.floor((position - scale.start) / scale.step));
    }
    indexes.push(count - 1);
    return indexes;
}

/**
 * Truncates tick labels at Unicode code point boundaries.
 *
 * @param label Formatted category text.
 * @param limit Estimated character capacity between ticks.
 */
function compact(label: string, limit: number): string {
    if (label.length <= limit) return label;
    const letters = Array.from(label);
    return letters.length > limit ? letters.slice(0, limit - 1).join('') + '…' : label;
}

/**
 * Formats a position on the value axis. If adding finite terms would overflow `Number`, compute the
 * mantissa before multiplying.
 *
 * @param value Normalized tick.
 * @param scale Original value multiplier.
 * @param expanded Whether to display percentages instead of original units.
 */
function numericLabel(value: number, scale: number, expanded: boolean): string {
    if (expanded) return Math.round(value * 100) + '%';
    const number = value * scale;
    if (!Number.isFinite(number)) {
        return (value * (scale / 1e308)).toPrecision(3) + 'e308';
    }
    if (number === 0) return '0';
    if (Math.abs(number) >= 1e6 || Math.abs(number) < 0.001) return number.toExponential(1);
    return String(Number(number.toPrecision(4)));
}

/**
 * Places axis labels outside the plot and grid lines inside it. Formats only visible ticks.
 *
 * @param scale Axis dimensions and ranges.
 * @param rows Source categories, including gaps.
 * @param options Grid, axis, and label settings.
 */
export function cartesianAxes(
    scale: CartesianScale,
    rows: readonly UiChartRow[],
    options: UiChartCartesianOptions,
): CartesianAxes {
    const grid: string[] = [];
    const categories: CartesianText[] = [];
    const values: CartesianText[] = [];
    const { horizontal, start, end, min, max, low, high } = scale;
    if (options.grid || options.axis === 'both') {
        const levels = min === max ? 1 : 5;
        for (let index = 0; index < levels; index++) {
            const fraction = index / 4;
            const at = rounded(low + (high - low) * fraction);
            if (options.grid && at !== scale.zero) {
                grid.push(horizontal ? `M${at} ${start}V${end}` : `M${start} ${at}H${end}`);
            }
            if (options.axis === 'both') {
                const value = min + (max - min) * fraction;
                const text = numericLabel(value, scale.magnitude, options.stacked === 'expand');
                values.push(
                    horizontal
                        ? { x: Math.min(288, Math.max(32, at)), y: 146, text }
                        : { x: 27, y: at, text },
                );
            }
        }
    }
    if (options.axis || options.grid === 'both') {
        for (const index of categoryTicks(rows.length, scale)) {
            const at = rounded(start + scale.step * (index + 0.5));
            if (options.grid === 'both') {
                grid.push(horizontal ? `M${low} ${at}H${high}` : `M${at} ${low}V${high}`);
            }
            if (options.axis) {
                const label = rows[index].label;
                const text = compact(options.tickFormatter?.(label, index) ?? label, 8);
                const x = Math.min(288, Math.max(32, at));
                categories.push(horizontal ? { x: 33, y: at, text } : { x, y: 146, text });
            }
        }
    }
    return { grid: grid.join(''), categories, values };
}

/**
 * Places labels beyond positive and negative values. Stacked labels show the original sample rather
 * than the cumulative total.
 *
 * @param geometry Points positioned by orientation and group.
 * @param rows Source category names.
 * @param series Value formatters by series.
 * @param options Label and grouping modes.
 * @param variant Allows category labels inside horizontal bars.
 */
export function cartesianLabels(
    geometry: CartesianGeometry,
    rows: readonly UiChartRow[],
    series: readonly UiChartSeries[],
    options: UiChartCartesianOptions,
    variant: UiChartCartesianVariant,
): CartesianText[] {
    if (!options.labels) return [];
    const labels: CartesianText[] = [];
    const { horizontal } = geometry.scale;
    const indexes = tickIndexes(rows.length, horizontal ? 9 : 10);
    for (const [column, points] of geometry.columns.entries()) {
        for (const index of indexes) {
            const point = points[index];
            if (!point) continue;
            const category = compact(rows[index].label, 8);
            const direction = (point.value < 0 ? -1 : 1) * (horizontal ? 1 : -1);
            const length = Math.abs(point.end - point.base);
            const split =
                horizontal &&
                variant === 'bar' &&
                options.labels === 'both' &&
                length >= 8 * category.length + 8;
            if (split) {
                labels.push({
                    x: rounded(point.base + direction * Math.min(40, length / 2)),
                    y: point.category,
                    text: category,
                    inside: true,
                });
            }
            let text = category;
            if (options.labels !== 'category') {
                const value = series[column].formatter?.(point.value) ?? String(point.value);
                text = options.labels === 'both' && !split ? category + ' · ' + value : value;
            }
            const size = options.labels === 'both' && !split ? 14 : 9;
            const offset = horizontal ? Math.min(35, 7 + text.length * 4) : 11;
            const position = point.end + direction * offset;
            const x = horizontal ? position : point.category;
            const y = horizontal ? point.category : position;
            // Show a short prefix for long names in narrow cards. A separate `tspan` preserves the
            // full name without DOM measurements during SSR.
            const narrow = !horizontal && options.labels === 'category' && indexes.length >= 6;
            const letters = Array.from(compact(text, size));
            const suffix = narrow && letters.length > 3 ? letters.splice(3).join('') : '';
            labels.push({
                x: rounded(Math.min(320 - offset, Math.max(offset, x))),
                y: rounded(Math.min(146, Math.max(14, y))),
                text: letters.join(''),
                suffix,
            });
        }
    }
    return labels;
}

import type { UiChartCartesianOptions } from './chart-cartesian.types';
import type { UiChartCartesianVariant, UiChartRow } from './chart.types';

/**
 * Position on independent axes. When rotated, categories run downward and values increase to the
 * right.
 */
export interface CartesianPoint {
    readonly value: number;
    readonly category: number;
    readonly end: number;
    readonly base: number;
    readonly outer: boolean;
}

/**
 * Shared scale for visible series in a 320 × 160 SVG. Normalize both extrema before subtracting to
 * avoid overflow.
 */
export interface CartesianScale {
    readonly horizontal: boolean;
    readonly start: number;
    readonly end: number;
    readonly low: number;
    readonly high: number;
    readonly step: number;
    readonly barWidth: number;
    readonly min: number;
    readonly max: number;
    readonly magnitude: number;
    readonly zero: number;
}

/**
 * Preserve source row indices, including gaps. The active marker can move without searching or
 * recalculating paths.
 */
export interface CartesianGeometry {
    readonly scale: CartesianScale;
    readonly columns: readonly (readonly (CartesianPoint | null)[])[];
}

/**
 * Keeps SVG paths compact while preserving subpixel precision.
 *
 * @param coordinate Position in `viewBox` units.
 */
export function rounded(coordinate: number): number {
    return Math.round(coordinate * 1000) / 1000;
}

/**
 * Finds a common scale for comparing and adding magnitudes. Returns one for all-zero data to avoid
 * division by zero.
 *
 * @param rows Samples in source order.
 * @param count Number of series in the legend.
 */
function largestMagnitude(rows: readonly UiChartRow[], count: number): number {
    let magnitude = 0;
    for (const row of rows) {
        for (let column = 0; column < count; column++) {
            const value = row.values[column];
            if (value != null && Number.isFinite(value)) {
                magnitude = Math.max(magnitude, Math.abs(value));
            }
        }
    }
    return magnitude || 1;
}

/**
 * Computes row proportions without overflow. Negative values retain their sign and never cancel
 * positive contributions. Each row uses its own divisor so extreme values in adjacent rows cannot
 * shrink small proportions.
 *
 * @param values Samples for one category.
 * @param count Number of visible series.
 * @returns Relative values with gaps preserved.
 */
function percentages(values: readonly (number | null)[], count: number): (number | null)[] {
    let positive = 0;
    let negative = 0;
    for (let column = 0; column < count; column++) {
        const value = values[column];
        if (value == null || !Number.isFinite(value)) continue;
        positive = Math.max(positive, value);
        negative = Math.max(negative, -value);
    }
    let above = 0;
    let below = 0;
    const parts: (number | null)[] = [];
    for (let column = 0; column < count; column++) {
        const value = values[column];
        if (value == null || !Number.isFinite(value)) {
            parts.push(null);
            continue;
        }
        const fraction = value / ((value < 0 ? negative : positive) || 1);
        parts.push(fraction);
        if (fraction < 0) below -= fraction;
        else above += fraction;
    }
    return parts.map((part) => {
        if (part === null || part === 0) return part;
        return part / (part < 0 ? below : above);
    });
}

/**
 * Maps a normalized value to the screen. An all-zero series sits at the lower edge with room for a
 * marker.
 *
 * @param scale Value range and plot bounds.
 * @param value Scaled value or row proportion.
 */
function valuePosition(
    scale: Pick<CartesianScale, 'min' | 'max' | 'low' | 'high'>,
    value: number,
): number {
    const fraction = (value - scale.min) / (scale.max - scale.min || 1);
    return rounded(scale.low + fraction * (scale.high - scale.low));
}

/**
 * Places grouped bars or overlapping samples on a common scale. Normalize values to [−1, 1] before
 * summing. Separate positive and negative totals per category prevent cancellation.
 *
 * @param rows Categories with numeric series and gaps.
 * @param count Number of visible series.
 * @param variant Determines whether bar centers need separate positions.
 * @param options Axis orientation and stacking rules.
 * @returns Point coordinates and layer baselines for drawing the return edge of each area.
 */
export function calculateCartesianGeometry(
    rows: readonly UiChartRow[],
    count: number,
    variant: UiChartCartesianVariant,
    options: UiChartCartesianOptions,
): CartesianGeometry {
    const horizontal = options.horizontal === true;
    const expanded = options.stacked === 'expand';
    const magnitude = expanded ? 1 : largestMagnitude(rows, count);
    const start = horizontal || options.axis !== 'both' ? 8 : 56;
    const categoryLimit = options.axis === 'both' ? 131 : 152;
    const end = horizontal ? categoryLimit : 312;
    const step = (end - start) / Math.max(1, rows.length);
    const groups = variant === 'bar' && !options.stacked ? Math.max(1, count) : 1;
    const slot = (step * 0.7) / groups;
    const barWidth = groups === 1 ? slot : slot - Math.min(2, slot * 0.15);
    const columns: (CartesianPoint | null)[][] = Array.from({ length: count }, () => []);
    let min = 0;
    let max = 0;
    for (const [index, row] of rows.entries()) {
        const parts = expanded ? percentages(row.values, count) : row.values;
        let top = -1;
        let bottom = -1;
        if (variant === 'bar' && options.stacked && options.radius) {
            for (let column = 0; column < count; column++) {
                const value = parts[column];
                if (value == null || !Number.isFinite(value)) continue;
                if (value > 0) top = column;
                if (value < 0) bottom = column;
            }
        }
        let above = 0;
        let below = 0;
        for (let column = 0; column < count; column++) {
            const value = row.values[column];
            const part = parts[column];
            if (value == null || part == null || !Number.isFinite(part)) {
                columns[column].push(null);
                continue;
            }
            const base = part < 0 ? below : above;
            const total = base + part / magnitude;
            if (options.stacked) {
                if (part < 0) below = total;
                else above = total;
            }
            min = Math.min(min, total);
            max = Math.max(max, total);
            const offset = groups === 1 ? 0 : (column - (groups - 1) / 2) * slot;
            columns[column].push({
                value,
                category: rounded(start + (index + 0.5) * step + offset),
                base,
                end: total,
                outer: !options.stacked || column === top || column === bottom,
            });
        }
    }
    // Reserve room for outside labels only on sides with visible data.
    const left = options.axis ? 67 : 8;
    const foot = options.axis ? 131 : 152;
    const margin = horizontal ? 48 : 17;
    const lowMargin = options.labels && min < 0 ? margin : 0;
    const highMargin = options.labels ? margin : 0;
    const low = horizontal ? left + lowMargin : foot - lowMargin;
    const topEdge = options.axis === 'both' ? 14 : 8;
    const high = horizontal ? 312 - highMargin : topEdge + highMargin;
    const domain = { min, max, low, high };
    const zero = valuePosition(domain, 0);
    for (const points of columns) {
        for (const [index, point] of points.entries()) {
            if (!point) continue;
            points[index] = {
                ...point,
                base: valuePosition(domain, point.base),
                end: valuePosition(domain, point.end),
            };
        }
    }
    return {
        columns,
        scale: { ...domain, start, end, step, barWidth, horizontal, magnitude, zero },
    };
}

import type { UiChartPolarOptions } from './chart-polar.types';
import type { UiChartPolarVariant, UiChartRow, UiChartSeries } from './chart.types';
import { arcLine, finite, positive, sectorPath, type PolarSector } from './chart-polar-geometry';

/**
 * Shared ring bounds. A positive span runs clockwise and a negative span reverses the arcs.
 */
export interface RingBounds {
    readonly start: number;
    readonly span: number;
    readonly hole: number;
    readonly radius: number;
}

/**
 * Sets aside space for labels and the active sector before dividing the chart into rings.
 *
 * @param variant Chart type that determines the default hole size.
 * @param options Radius percentage and finite start and end angles.
 */
export function ringBounds(variant: UiChartPolarVariant, options: UiChartPolarOptions): RingBounds {
    const start = finite(options.startAngle, 0);
    const span =
        options.endAngle === undefined ? 360 : finite(options.endAngle, start + 360) - start;
    const labels = options.labels ?? (options.labelFormatter ? 'name' : 'none');
    const outside = options.labelPosition
        ? options.labelPosition === 'outside'
        : variant !== 'radial';
    const radius = labels !== 'none' && outside ? 84 : 108;
    const hasCenter = options.center || options.centerText !== undefined;
    let defaultHole = variant === 'radial' ? 28 : 0;
    if (variant === 'donut' || hasCenter) defaultHole = 60;
    const percent = Math.min(100, Math.max(0, finite(options.innerRadius, defaultHole)));
    return {
        start: start % 360,
        span: Math.min(360, Math.max(-360, span)),
        hole: (radius * percent) / 100,
        radius,
    };
}

/**
 * Normalizes each series before summing to prevent overflow to `Infinity`. Hole size never changes
 * angular proportions.
 *
 * @param rows Categories in source order.
 * @param series Series from center to edge.
 * @param options In `stacked` mode, each series gets its own ring.
 * @param bounds Full chart bounds before allocating rings.
 */
export function buildPie(
    rows: readonly UiChartRow[],
    series: readonly UiChartSeries[],
    options: UiChartPolarOptions,
    bounds: RingBounds,
): readonly PolarSector[] {
    const { radius, hole, start, span } = bounds;
    const count = options.stacked ? series.length : 1;
    if (!count || !span || radius === hole) return [];
    const step = (radius - hole) / count;
    const gap = Math.min(4, step * 0.18);
    const sectors: PolarSector[] = [];
    for (let seriesIndex = 0; seriesIndex < count; seriesIndex++) {
        const inner = hole + step * seriesIndex;
        const outermost = seriesIndex === count - 1;
        const outer = inner + step - (outermost ? 0 : gap);
        const values = rows.map((row) => positive(row.values[seriesIndex]));
        const maximum = values.reduce((max, value) => Math.max(max, value), 0);
        if (!maximum) continue;
        const total = values.reduce((sum, value) => sum + value / maximum, 0);
        let offset = 0;
        for (const [index, value] of values.entries()) {
            if (!value) continue;
            const from = start + (offset / total) * span;
            offset += value / maximum;
            const end = start + (offset / total) * span;
            if (from === end) continue;
            const path = sectorPath(inner, outer, from, end);
            const lift = outermost ? 8 : gap * 0.8;
            sectors.push({
                index,
                seriesIndex,
                color: rows[index].color,
                start: from,
                end,
                inner,
                outer,
                fraction: value / maximum / total,
                path,
                activePath: options.active ? sectorPath(inner, outer + lift, from, end) : path,
            });
        }
    }
    return sectors;
}

/**
 * One track per category. Selecting the background also works for zero values.
 */
interface RingTrack {
    readonly index: number;
    readonly path: string;
}

/**
 * Radial bar data. Separate grid geometry allows tracks to be hidden.
 */
export interface RadialLayout {
    readonly tracks: readonly RingTrack[];
    readonly sectors: readonly PolarSector[];
    readonly grid: string;
}

/**
 * Stacks each row's series along one arc. All arcs share a length scale. Skipping gaps preserves
 * source indices.
 *
 * @param rows Categories from the outer ring inward.
 * @param series Segment colors for stacked bars.
 * @param options Maximum, track, grid, and corner settings.
 * @param bounds Allowed angles and radii.
 */
export function buildRadial(
    rows: readonly UiChartRow[],
    series: readonly UiChartSeries[],
    options: UiChartPolarOptions,
    bounds: RingBounds,
): RadialLayout {
    const tracks: RingTrack[] = [];
    const sectors: PolarSector[] = [];
    const grid: string[] = [];
    const { radius, hole, start, span } = bounds;
    const count = options.stacked ? series.length : 1;
    const rings: number[] = [];
    let scale = 0;
    for (const [index, row] of rows.entries()) {
        let visible = false;
        for (let column = 0; column < count; column++) {
            const value = row.values[column];
            if (value !== null && Number.isFinite(value) && value >= 0) {
                visible = true;
                scale = Math.max(scale, value);
            }
        }
        if (visible) rings.push(index);
    }
    if (!scale || !span || hole === radius) return { tracks, sectors, grid: '' };

    // Normalize before summing to avoid overflow even with two `MAX_VALUE` samples.
    const maximum = positive(options.max);
    let limit = 0;
    if (!maximum) {
        for (const index of rings) {
            let sum = 0;
            for (let column = 0; column < count; column++) {
                sum += positive(rows[index].values[column]) / scale;
            }
            limit = Math.max(limit, sum);
        }
    }
    const step = (radius - hole) / rings.length;
    const hasInnerLabels =
        (options.labels || options.labelFormatter) &&
        options.labels !== 'none' &&
        options.labelPosition !== 'outside';
    const gap = Math.min(hasInnerLabels ? 1 : 4, step * 0.2);
    for (const [position, index] of rings.entries()) {
        const row = rows[index];
        const outer = radius - position * step;
        const inner = outer - step + gap;
        if (options.track !== false) {
            tracks.push({
                index,
                path: sectorPath(inner, outer, start, start + span, options.rounded),
            });
        }
        if (options.grid === 'circle') {
            grid.push(arcLine(outer + gap / 2, start, start + span));
        }
        let offset = 0;
        for (let seriesIndex = 0; seriesIndex < count && offset < 1; seriesIndex++) {
            const value = positive(row.values[seriesIndex]);
            if (!value) continue;
            const from = start + span * offset;
            // An explicit maximum sets the scale directly. Dividing both terms by `scale` again
            // could round both to zero.
            const fraction = Math.min(
                1 - offset,
                maximum ? value / maximum : value / scale / limit,
            );
            offset += fraction;
            const end = start + span * offset;
            if (from === end) continue;
            const path = sectorPath(inner, outer, from, end, options.rounded);
            sectors.push({
                index,
                seriesIndex,
                start: from,
                end,
                inner,
                outer,
                fraction,
                path,
                color: options.stacked ? series[seriesIndex].color : row.color,
                activePath: options.active
                    ? sectorPath(inner - gap / 2, outer + gap / 2, from, end, options.rounded)
                    : path,
            });
        }
    }
    return { sectors, tracks, grid: grid.join('') };
}

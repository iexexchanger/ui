import {
    coordinate,
    finite,
    pair,
    polarPoint,
    positive,
    sectorPath,
    type PolarPoint,
} from './chart-polar-geometry';
import type { PolarLabel } from './chart-polar-labels';
import type { UiChartPolarOptions } from './chart-polar.types';
import type { UiChartRow, UiChartSeries } from './chart.types';

/**
 * Series coordinates in category order. Preserve gaps so the selected row index works across all
 * series.
 */
interface RadarSeries {
    readonly points: readonly (PolarPoint | null)[];
    readonly color: string;
    readonly path: string;
    readonly fill: string;
}

/**
 * Express both scale bounds as fractions of the largest magnitude. Their difference stays finite
 * even when the signs differ.
 */
interface RadarScale {
    readonly factor: number;
    readonly minimum: number;
    readonly maximum: number;
}

/**
 * Static radar geometry. Selection changes leave the grid, axis labels, and series paths intact.
 */
export interface RadarLayout {
    readonly grid: string;
    readonly spokes: string;
    readonly labels: readonly PolarLabel[];
    readonly ticks: readonly PolarLabel[];
    readonly polygons: readonly RadarSeries[];
    readonly start: number;
}

/**
 * Builds a shared scale that includes zero.
 *
 * @param rows Value matrix with optional gaps.
 * @param limit Positive upper bound that overrides automatic scaling.
 */
function radarScale(rows: readonly UiChartRow[], limit: number): RadarScale {
    let low = 0;
    let high = 0;
    for (const row of rows) {
        for (const value of row.values) {
            if (value === null || !Number.isFinite(value)) continue;
            low = Math.min(low, value);
            high = Math.max(high, value);
        }
    }
    const factor = Math.max(-low, limit || high) || 1;
    if (!low && !high && !limit) high = 1;
    return { minimum: low / factor, maximum: (limit || high) / factor, factor };
}

/**
 * Connects adjacent samples around the circle. If a sample is missing, start just past the gap and
 * leave the path open and unfilled.
 *
 * @param points Category positions in clockwise order.
 * @param color Semantic series color.
 * @param filled Whether to fill a complete polygon.
 */
function radarSeries(
    points: readonly (PolarPoint | null)[],
    color: string,
    filled: boolean,
): RadarSeries {
    const missing = points.indexOf(null);
    const closed = missing < 0 && points.length >= 3;
    const segments: string[] = [];
    let connected = false;
    for (let step = 1; step <= points.length; step++) {
        const index = (missing + step) % points.length;
        const point = points[index];
        if (!point) {
            connected = false;
            continue;
        }
        segments.push((connected ? 'L' : 'M') + pair(point));
        if (!connected && (!points[(index + 1) % points.length] || points.length === 1)) {
            segments.push('h0');
        }
        connected = true;
    }
    if (closed) segments.push('Z');
    return { points, color, path: segments.join(''), fill: closed && filled ? color : 'none' };
}

/**
 * Places a name or value on each spoke. Skipping labels on dense axes leaves all samples available
 * for selection and in the accessible table.
 *
 * @param rows Chart categories.
 * @param series Series to search for the category's first sample.
 * @param angles Angle of each category.
 * @param options Label mode and custom format.
 * @param scale Value range for percentage labels.
 */
function radarLabels(
    rows: readonly UiChartRow[],
    series: readonly UiChartSeries[],
    angles: readonly number[],
    options: UiChartPolarOptions,
    scale: RadarScale,
): readonly PolarLabel[] {
    if (options.labels === 'none') return [];
    const result: PolarLabel[] = [];
    const step = Math.max(1, Math.ceil(rows.length / 16));
    for (let index = 0; index < rows.length; index += step) {
        const row = rows[index];
        const first = row.values.findIndex((value) => value !== null && Number.isFinite(value));
        const value = row.values[first];
        let text = row.label;
        if (value !== null && value !== undefined) {
            if (options.labelFormatter) text = options.labelFormatter(row, index, value);
            else if (options.labels === 'value')
                text = series[first]?.formatter?.(value) ?? String(value);
            else if (options.labels === 'percent') {
                const fraction =
                    (value / scale.factor - scale.minimum) / (scale.maximum - scale.minimum);
                text = Math.round(Math.min(1, fraction) * 100) + '%';
            }
        }
        // Side labels need more horizontal space than vertical space.
        const point = polarPoint(106, angles[index]);
        const x = coordinate(point.x * 0.91);
        const y = point.y;
        let anchor: PolarLabel['anchor'] = 'middle';
        if (x > 24) anchor = 'start';
        if (x < -24) anchor = 'end';
        result.push({ x, y, text, anchor, width: 155 - Math.abs(x) });
    }
    return result;
}

/**
 * Rounds to four significant digits. Near `Number.MAX_VALUE`, rounding up can overflow, so keep the
 * original tick text in that case.
 *
 * @param value Finite scaled value on the radial axis.
 * @returns Default label for a series without a formatter.
 */
function radarTickText(value: number): string {
    const rounded = Number(value.toPrecision(4));
    return String(Number.isFinite(rounded) ? rounded : value);
}

/**
 * Draws all grid levels in one path with alternating `evenodd` fills. Each series has its own path,
 * keeping the path count independent of the axis count.
 *
 * @param rows Categories with values for each series.
 * @param series Colors and number formats.
 * @param options Grid and polygon settings.
 */
export function buildRadar(
    rows: readonly UiChartRow[],
    series: readonly UiChartSeries[],
    options: UiChartPolarOptions,
): RadarLayout {
    const start = finite(options.startAngle, 0) % 360;
    const angles = rows.map((_, index) => start + (index * 360) / rows.length);
    const scale = radarScale(rows, positive(options.max));
    const levels = Math.min(12, Math.max(1, Math.trunc(finite(options.gridLevels, 5))));
    const radius = options.labels === 'none' ? 106 : 91;
    const grid: string[] = [];
    const ticks: PolarLabel[] = [];
    for (let level = 1; level <= levels; level++) {
        const ratio = level / levels;
        const r = radius * ratio;
        if (options.grid !== 'none') {
            if (options.grid === 'circle' || rows.length < 3) grid.push(sectorPath(0, r, 0, 360));
            else grid.push('M' + angles.map((angle) => pair(polarPoint(r, angle))).join('L') + 'Z');
        }
        if (options.radiusAxis) {
            const normalized = scale.minimum * (1 - ratio) + scale.maximum * ratio;
            const value = normalized * scale.factor;
            const text = series[0]?.formatter?.(value) ?? radarTickText(value);
            ticks.push({ x: 3, y: -r, text, anchor: 'start', width: 54 });
        }
    }
    const spokes =
        options.grid === 'none' || options.gridLines === false
            ? ''
            : angles.map((angle) => 'M0 0L' + pair(polarPoint(radius, angle))).join('');
    const polygons = series.map((item, column) => {
        const points = rows.map((row, index) => {
            const value = row.values[column];
            if (value === null || !Number.isFinite(value)) return null;
            const ratio = (value / scale.factor - scale.minimum) / (scale.maximum - scale.minimum);
            return polarPoint(radius * Math.min(1, ratio), angles[index]);
        });
        return radarSeries(points, item.color, options.fill !== false);
    });
    return {
        grid: grid.join(''),
        spokes,
        polygons,
        ticks,
        start,
        labels: radarLabels(rows, series, angles, options, scale),
    };
}

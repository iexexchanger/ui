import { cartesianCurve } from './chart-cartesian.curves';
import { rounded, type CartesianPoint, type CartesianScale } from './chart-cartesian.geometry';
import type { UiChartCartesianOptions } from './chart-cartesian.types';
import type { UiChartCartesianVariant, UiChartRow } from './chart.types';

/**
 * Combines bars or markers of the same color into one SVG path.
 */
interface PaintedPath {
    readonly color: string;
    readonly path: string;
}

/**
 * Paths for one series. Gaps start new subpaths without adding a DOM node per sample.
 */
export interface CartesianPaths {
    readonly series: string;
    readonly area: string;
    readonly shapes: readonly PaintedPath[];
}

/**
 * Draws a bar from zero or the previous layer to its value. Limit rounding to the bar length and
 * half its width. Keep layer joints square.
 *
 * @param scale Shared bar thickness and orientation.
 * @param point Bar endpoint and baseline.
 * @param radius Outer corner radius in SVG units.
 */
export function barPath(scale: CartesianScale, point: CartesianPoint, radius = 0): string {
    const { base, end, category } = point;
    const left = rounded(category - scale.barWidth / 2);
    const right = rounded(category + scale.barWidth / 2);
    const corner = Math.min(radius, scale.barWidth / 2, Math.abs(end - base));
    if (!point.outer || !Number.isFinite(corner) || corner <= 0) {
        return scale.horizontal
            ? `M${base} ${left}H${end}V${right}H${base}Z`
            : `M${left} ${base}V${end}H${right}V${base}Z`;
    }
    const side = rounded(end - Math.sign(end - base) * corner);
    const first = rounded(left + corner);
    const second = rounded(right - corner);
    if (scale.horizontal) {
        return `M${base} ${left}H${side}Q${end} ${left} ${end} ${first}V${second}Q${end} ${right} ${side} ${right}H${base}Z`;
    }
    return `M${left} ${base}V${side}Q${left} ${end} ${first} ${end}H${second}Q${right} ${end} ${right} ${side}V${base}Z`;
}

/**
 * Builds a closed marker path around its center.
 *
 * @param horizontal Determines screen coordinate order.
 * @param point A sample with a value.
 * @param diamond Draw a diamond instead of a circle.
 */
function dotPath(horizontal: boolean, point: CartesianPoint, diamond: boolean): string {
    const x = horizontal ? point.end : point.category;
    const y = horizontal ? point.category : point.end;
    if (diamond) return `M${x} ${rounded(y - 4)}l4 4-4 4-4-4Z`;
    return `M${rounded(x - 3)} ${y}a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z`;
}

/**
 * Traces a series without bridging gaps. Each area returns along its own baseline to avoid covering
 * adjacent layers.
 *
 * @param points Samples with source indices and explicit gaps.
 * @param scale Shared series scale.
 * @param variant Selects bar, line, or area paths.
 * @param options Interpolation, corner radius, and color accents.
 * @param rows Category colors for individual bars and markers.
 * @param color Series color in the legend.
 */
export function cartesianPaths(
    points: readonly (CartesianPoint | null)[],
    scale: CartesianScale,
    variant: UiChartCartesianVariant,
    options: UiChartCartesianOptions,
    rows: readonly UiChartRow[],
    color: string,
): CartesianPaths {
    const series: string[] = [];
    const area: string[] = [];
    const segment: CartesianPoint[] = [];
    const groups = new Map<string, string[]>();
    const isBar = variant === 'bar';
    const colored = isBar ? options.colors : options.dots === 'colored';
    for (const [index, point] of points.entries()) {
        if (!point) continue;
        if (isBar || options.dots) {
            const fill = colored ? rows[index].color : color;
            const path = isBar
                ? barPath(scale, point, options.radius)
                : dotPath(scale.horizontal, point, options.dots === 'diamond');
            const group = groups.get(fill);
            if (group) group.push(path);
            else groups.set(fill, [path]);
        }
        if (isBar) continue;
        segment.push(point);
        if (points[index + 1]) continue;
        const line = cartesianCurve(segment, 'end', scale, options.curve);
        series.push(line);
        if (variant === 'area') {
            const base = cartesianCurve(segment.reverse(), 'base', scale, options.curve);
            area.push(line + base + 'Z');
        }
        segment.length = 0;
    }
    const shapes = Array.from(groups, ([fill, paths]) => ({ color: fill, path: paths.join('') }));
    return { series: series.join(''), area: area.join(''), shapes };
}

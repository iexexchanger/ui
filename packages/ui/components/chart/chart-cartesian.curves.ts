import { rounded, type CartesianPoint, type CartesianScale } from './chart-cartesian.geometry';
import type { UiChartCartesianOptions } from './chart-cartesian.types';

/**
 * Computes natural cubic spline derivatives in linear time for equally spaced categories. Endpoints
 * have zero second derivatives. Adjacent segments match both first and second derivatives at each
 * interior point.
 *
 * @param values Screen coordinates of at least two consecutive points.
 * @returns Coordinate change per category step at each point.
 */
function naturalSlopes(values: readonly number[]): number[] {
    const last = values.length - 1;
    const upper = [0.5];
    const slopes = [1.5 * (values[1] - values[0])];
    for (let index = 1; index <= last; index++) {
        const diagonal = (index === last ? 2 : 4) - upper[index - 1];
        const delta = values[Math.min(index + 1, last)] - values[index - 1];
        upper.push(1 / diagonal);
        slopes.push((3 * delta - slopes[index - 1]) / diagonal);
    }
    for (let index = last - 1; index >= 0; index--) {
        slopes[index] -= upper[index] * slopes[index + 1];
    }
    return slopes;
}

/**
 * Preserves monotonicity between samples. Tangents are horizontal at extrema and use the harmonic
 * mean of adjacent differences elsewhere.
 *
 * @param values Consecutive samples without gaps.
 */
function monotoneSlopes(values: readonly number[]): number[] {
    const last = values.length - 1;
    return values.map((value, index) => {
        if (index === 0) return values[1] - value;
        if (index === last) return value - values[index - 1];
        const left = value - values[index - 1];
        const right = values[index + 1] - value;
        return left * right > 0 ? (2 * left * right) / (left + right) : 0;
    });
}

/**
 * Orders coordinates for SVG while retaining control point precision.
 *
 * @param horizontal Whether the value axis runs horizontally.
 * @param category Position of a category center or control point.
 * @param value Position along the value axis.
 */
function coordinates(horizontal: boolean, category: number, value: number): string {
    const axis = rounded(category);
    const measurement = rounded(value);
    return horizontal ? `${measurement} ${axis}` : `${axis} ${measurement}`;
}

/**
 * Draws the upper edge or the reversed lower edge of a continuous segment. A round cap on a
 * zero-length line keeps isolated points visible.
 *
 * @param points Points in boundary traversal order.
 * @param field `end` starts the path and `base` continues along the layer baseline.
 * @param scale Plot bounds that limit spline overshoot.
 * @param curve Interpolation between adjacent samples.
 */
export function cartesianCurve(
    points: readonly CartesianPoint[],
    field: 'end' | 'base',
    scale: CartesianScale,
    curve: UiChartCartesianOptions['curve'],
): string {
    const first = coordinates(scale.horizontal, points[0].category, points[0][field]);
    const path = [field === 'end' ? `M${first}h0` : `L${first}`];
    if (points.length === 1) return path[0];
    let slopes: number[] | undefined;
    if (curve === 'natural' || curve === 'monotone') {
        const values = points.map((point) => point[field]);
        slopes = curve === 'natural' ? naturalSlopes(values) : monotoneSlopes(values);
    }
    const min = Math.min(scale.low, scale.high);
    const max = Math.max(scale.low, scale.high);
    for (let index = 1; index < points.length; index++) {
        const previous = points[index - 1];
        const point = points[index];
        const to = coordinates(scale.horizontal, point.category, point[field]);
        if (curve === 'step') {
            const middle = rounded((point.category + previous.category) / 2);
            path.push(
                scale.horizontal
                    ? `V${middle}H${point[field]}V${point.category}`
                    : `H${middle}V${point[field]}H${point.category}`,
            );
        } else if (slopes) {
            const third = (point.category - previous.category) / 3;
            const left = Math.max(min, Math.min(max, previous[field] + slopes[index - 1] / 3));
            const right = Math.max(min, Math.min(max, point[field] - slopes[index] / 3));
            const start = coordinates(scale.horizontal, previous.category + third, left);
            const end = coordinates(scale.horizontal, point.category - third, right);
            path.push(`C${start} ${end} ${to}`);
        } else {
            path.push(`L${to}`);
        }
    }
    return path.join('');
}

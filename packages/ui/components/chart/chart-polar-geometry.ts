/**
 * SVG user coordinates relative to the chart center.
 */
export interface PolarPoint {
    readonly x: number;
    readonly y: number;
}

/**
 * Sector linked to its original row after empty samples are removed. Angles use degrees and radii
 * use SVG units.
 */
export interface PolarSector {
    readonly index: number;
    readonly seriesIndex: number;
    readonly color: string;
    readonly fraction: number;
    readonly activePath: string;
    readonly start: number;
    readonly end: number;
    readonly inner: number;
    readonly outer: number;
    readonly path: string;
}

/**
 * Limits SVG path precision and suppresses rounding noise near the origin.
 *
 * @param value Coordinate in chart units.
 */
export function coordinate(value: number): number {
    return Math.round(value * 1000) / 1000;
}

/**
 * Converts polar coordinates to screen coordinates without DOM access.
 *
 * @param radius Distance from the center.
 * @param angle Degrees clockwise from the upward vertical.
 */
export function polarPoint(radius: number, angle: number): PolarPoint {
    const radians = (angle * Math.PI) / 180;
    return {
        x: coordinate(radius * Math.sin(radians)),
        y: coordinate(-radius * Math.cos(radians)),
    };
}

/**
 * Formats an SVG coordinate pair.
 *
 * @param point Endpoint of a line or arc.
 */
export function pair(point: PolarPoint): string {
    return point.x + ' ' + point.y;
}

/**
 * Draws an arc from the current path position. A full circle needs two `A` commands because SVG
 * skips arcs with identical endpoints. Rounding can also make nearly complete arcs share an
 * endpoint.
 *
 * @param radius Circle radius.
 * @param start Starting angle.
 * @param end Ending angle within one revolution.
 */
function arc(radius: number, start: number, end: number): string {
    const sweep = end > start ? 1 : 0;
    const span = Math.abs(end - start);
    const r = coordinate(radius);
    const prefix = 'A' + r + ' ' + r + ' 0 ';
    const destination = pair(polarPoint(radius, end));
    if (span > 180 && destination === pair(polarPoint(radius, start))) {
        const half = prefix + '0 ' + sweep + ' ';
        return half + pair(polarPoint(radius, (start + end) / 2)) + half + destination;
    }
    return prefix + (span > 180 ? 1 : 0) + ' ' + sweep + ' ' + destination;
}

/**
 * Builds an open arc for labels and grid lines. Omitting the line to the center keeps it clear of
 * text inside partial rings.
 *
 * @param radius Distance from the center.
 * @param start Start of the visible arc.
 * @param end Endpoint in traversal order.
 */
export function arcLine(radius: number, start: number, end: number): string {
    return 'M' + pair(polarPoint(radius, start)) + arc(radius, start, end);
}

/**
 * Builds a filled sector or ring segment with a reversed inner arc. Separate paths prevent a radial
 * seam on full circles.
 *
 * @param inner Hole radius, or zero for solid sectors.
 * @param outer Outer radius.
 * @param start Sector start angle.
 * @param end Sector end angle.
 * @param rounded Whether to round radial bar corners.
 */
export function sectorPath(
    inner: number,
    outer: number,
    start: number,
    end: number,
    rounded = false,
): string {
    const full = Math.abs(end - start) >= 360 - 1e-8;
    if (rounded && !full && inner > 0) return roundedBar(inner, outer, start, end);
    const edge = arcLine(outer, start, end);
    if (!inner) return full ? edge + 'Z' : edge + 'L0 0Z';
    const reverse = pair(polarPoint(inner, end)) + arc(inner, end, start);
    return edge + (full ? 'ZM' : 'L') + reverse + 'Z';
}

/**
 * Joins arcs with short quadratic curves. Limit corner rounding by the inner arc length to prevent
 * narrow segments from crossing.
 *
 * @param inner Inner radius.
 * @param outer Outer radius.
 * @param start Starting angle.
 * @param end Ending angle in traversal order.
 */
function roundedBar(inner: number, outer: number, start: number, end: number): string {
    const turn = Math.sign(end - start);
    const corner = Math.min(
        6,
        (outer - inner) / 2,
        (Math.abs(end - start) * Math.PI * inner) / 720,
    );
    const a = (turn * corner * 180) / (Math.PI * outer);
    const b = (turn * corner * 180) / (Math.PI * inner);
    return [
        'M',
        pair(polarPoint(outer, start + a)),
        arc(outer, start + a, end - a),
        'Q',
        pair(polarPoint(outer, end)),
        pair(polarPoint(outer - corner, end)),
        'L',
        pair(polarPoint(inner + corner, end)),
        'Q',
        pair(polarPoint(inner, end)),
        pair(polarPoint(inner, end - b)),
        arc(inner, end - b, start + b),
        'Q',
        pair(polarPoint(inner, start)),
        pair(polarPoint(inner + corner, start)),
        'L',
        pair(polarPoint(outer - corner, start)),
        'Q',
        pair(polarPoint(outer, start)),
        pair(polarPoint(outer, start + a)),
        'Z',
    ].join(' ');
}

/**
 * Skips values that cannot represent a positive slice.
 *
 * @param value Cell value, possibly missing for this series.
 */
export function positive(value: number | null | undefined): number {
    return value !== null && value !== undefined && Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Resolves a finite option while preserving zero.
 *
 * @param value Optional chart setting.
 * @param fallback Value to use when the setting is missing or invalid.
 */
export function finite(value: number | undefined, fallback: number): number {
    return value !== undefined && Number.isFinite(value) ? value : fallback;
}

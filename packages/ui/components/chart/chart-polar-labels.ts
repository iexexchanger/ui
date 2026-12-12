import type { UiChartPolarOptions } from './chart-polar.types';
import type { UiChartRow, UiChartSeries } from './chart.types';
import {
    arcLine,
    coordinate,
    pair,
    polarPoint,
    positive,
    type PolarPoint,
    type PolarSector,
} from './chart-polar-geometry';

/**
 * Label position independent of fonts and DOM layout. Available width accounts for the distance to
 * the SVG edge.
 */
export interface PolarLabel extends PolarPoint {
    readonly text: string;
    readonly anchor: 'start' | 'middle' | 'end';
    readonly line?: string;
    readonly guide?: string;
    readonly surface?: string;
    readonly width: number;
}

/**
 * Two lines of text inside a ring. Long numbers use a smaller font.
 */
export interface PolarCenter {
    readonly text: string;
    readonly label: string;
    readonly size: number;
    readonly width: number;
}

/**
 * Applies a custom label or the default value format.
 *
 * @param row Category text and data.
 * @param series Series with a unit formatter.
 * @param options Selected label mode.
 * @param sector Position and normalized share of the value.
 */
function formatSector(
    row: UiChartRow,
    series: UiChartSeries,
    options: UiChartPolarOptions,
    sector: PolarSector,
): string {
    const value = positive(row.values[sector.seriesIndex]);
    if (options.labelFormatter) return options.labelFormatter(row, sector.index, value);
    if (options.labels === 'percent') return Math.round(sector.fraction * 100) + '%';
    if (options.labels === 'value') return series.formatter?.(value) ?? String(value);
    return row.label;
}

/**
 * Spaces outside labels vertically on one side before drawing leader lines. When space runs out,
 * keep the largest slices in their original order.
 *
 * @param items Sectors on one side of the circle.
 * @param side Sign of the horizontal coordinate.
 * @param lines Whether to draw lines from the circle edge.
 */
function arrangeSide(
    items: { sector: PolarSector; edge: PolarPoint; text: string }[],
    side: number,
    lines: boolean,
): readonly PolarLabel[] {
    const visible = items
        .sort((a, b) => b.sector.fraction - a.sector.fraction)
        .slice(0, 16)
        .sort((a, b) => a.edge.y - b.edge.y);
    let next = -108;
    return visible.map(({ edge, text }, index) => {
        const bottom = 108 - (visible.length - index - 1) * 14;
        const y = coordinate(Math.max(next, Math.min(bottom, edge.y * 1.18)));
        next = y + 14;
        const x = coordinate(side * Math.max(22, Math.sqrt(Math.max(0, 10000 - y * y))));
        return {
            x,
            y,
            text,
            anchor: side > 0 ? 'start' : 'end',
            width: 156 - Math.abs(x),
            line: lines ? 'M' + pair(edge) + 'L' + pair({ x: x - side * 4, y }) : '',
        };
    });
}

/**
 * Labels slices independently of the cursor. Outside labels use the outermost nonempty ring to keep
 * leader lines clear of adjacent series.
 *
 * @param sectors Geometry of all visible slices.
 * @param rows Source rows.
 * @param series Numeric series definitions.
 * @param options Label mode and optional formatter.
 * @param radial Radial bar labels follow the arc by default.
 */
export function sectorLabels(
    sectors: readonly PolarSector[],
    rows: readonly UiChartRow[],
    series: readonly UiChartSeries[],
    options: UiChartPolarOptions,
    radial: boolean,
): readonly PolarLabel[] {
    if (options.labels === 'none' || (!options.labels && !options.labelFormatter)) return [];
    if (radial && options.labelPosition !== 'outside') {
        const labels: PolarLabel[] = [];
        for (const sector of sectors) {
            const radius = (sector.inner + sector.outer) / 2;
            const span = sector.end - sector.start;
            const width = (radius * Math.abs(span) * Math.PI) / 180 - 10;
            if (width < 12 || sector.outer - sector.inner < 9) continue;
            const inset = (Math.sign(span) * 5 * 180) / (Math.PI * radius);
            const guide = arcLine(radius, sector.start + inset, sector.end - inset);
            const text = formatSector(
                rows[sector.index],
                series[sector.seriesIndex],
                options,
                sector,
            );
            labels.push({ x: 0, y: 0, text, width, guide, anchor: 'start', surface: sector.color });
        }
        return labels;
    }
    if (options.labelPosition === 'inside') {
        const result: PolarLabel[] = [];
        for (const sector of sectors) {
            const radius = sector.inner ? (sector.inner + sector.outer) / 2 : sector.outer * 0.64;
            const width = Math.min(
                80,
                ((Math.abs(sector.end - sector.start) * Math.PI) / 180) * radius,
            );
            if (width < 12) continue;
            const position = polarPoint(radius, (sector.start + sector.end) / 2);
            const text = formatSector(
                rows[sector.index],
                series[sector.seriesIndex],
                options,
                sector,
            );
            result.push({ ...position, text, width, anchor: 'middle', surface: sector.color });
        }
        return result;
    }
    const outer = sectors.at(-1)?.seriesIndex;
    const items = sectors
        .filter((item) => item.seriesIndex === outer)
        .map((sector) => ({
            sector,
            edge: polarPoint(sector.outer, (sector.start + sector.end) / 2),
            text: formatSector(rows[sector.index], series[sector.seriesIndex], options, sector),
        }));
    const lines = options.labelLines !== false;
    return [
        ...arrangeSide(
            items.filter((item) => item.edge.x >= 0),
            1,
            lines,
        ),
        ...arrangeSide(
            items.filter((item) => item.edge.x < 0),
            -1,
            lines,
        ),
    ];
}

/**
 * Sums visible series. With an active category, read only that row and skip the rest.
 *
 * @param rows Source observations.
 * @param series Series in display order.
 * @param options Center text, caption, and aggregation mode.
 * @param hole Available center radius.
 * @param index Active category when showing its value.
 */
export function centerLabel(
    rows: readonly UiChartRow[],
    series: readonly UiChartSeries[],
    options: UiChartPolarOptions,
    hole: number,
    index: number,
): PolarCenter | null {
    if (!hole || (!options.center && options.centerText === undefined)) return null;
    const active = options.center === 'active' ? rows[index] : undefined;
    if (options.center === 'active' && !active) return null;
    let text = options.centerText;
    if (text === undefined) {
        let total = 0;
        const count = options.stacked ? series.length : 1;
        for (const row of active ? [active] : rows) {
            for (let column = 0; column < count; column++) total += positive(row.values[column]);
        }
        text = Number.isFinite(total) ? (series[0]?.formatter?.(total) ?? String(total)) : '—';
    }
    const label = options.centerLabel ?? active?.label ?? '';
    const width = hole * 1.72;
    const size = Math.min(26, hole * 0.6, width / Math.max(1, text.length * 0.62));
    return { text, label, size, width };
}

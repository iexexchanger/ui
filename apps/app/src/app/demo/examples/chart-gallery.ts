import type { UiIcon } from '@ui/utils';
import {
    ChartArea,
    ChartColumn,
    ChartLine,
    ChartPie,
    ChartRadar,
    Gauge,
    MessageSquare,
} from '@lucide/icons';
import type {
    UiChartCartesianOptions,
    UiChartPolarOptions,
    UiChartRow,
    UiChartTooltipOptions,
    UiChartVariant,
} from '@ui/components/chart';
import { chartSamples, type ChartSample } from './chart-samples';

/**
 * Each variant overrides only the settings it needs. Reusing the same chart keeps the number of
 * SVGs and tables constant as variants are added.
 */
export interface ChartExample {
    readonly key: string;
    readonly title: string;
    readonly sample?: ChartSample;
    readonly variant?: UiChartVariant;
    readonly cartesian?: UiChartCartesianOptions;
    readonly polar?: UiChartPolarOptions;
    readonly tooltip?: UiChartTooltipOptions;
    readonly legend?: boolean;
    readonly controls?: 'period' | 'device' | 'month' | 'layers';
}

/**
 * Opening a family selects its first view. A nonempty tuple guarantees that view exists without
 * a type assertion or fallback layout.
 */
export interface ChartFamily {
    readonly key: 'area' | 'bar' | 'line' | 'pie' | 'radar' | 'radial' | 'tooltip';
    readonly title: string;
    readonly icon: UiIcon;
    readonly variant: UiChartVariant;
    readonly sample: ChartSample;
    readonly cartesian?: UiChartCartesianOptions;
    readonly examples: readonly [ChartExample, ...ChartExample[]];
}

/**
 * Short labels fit on the axis. The table and tooltip retain full names and values.
 * @param label English month name.
 */
function monthTick(label: string): string {
    return label.slice(0, 3);
}

/**
 * Labels a radar chart vertex with both series in drawing order.
 * @param row Monthly observation containing the two values.
 */
function radarLabel(row: UiChartRow): string {
    return row.values.join(' / ');
}

/**
 * All activity log entries in the example fall in July.
 * @param label Abbreviated date in Jul D format.
 */
function activityDate(label: string): string {
    return 'July ' + label.slice(4) + ', 2024';
}

/**
 * Keeps units on each series and its total.
 * @param value Energy for a single session or the entire day.
 */
function calories(value: number): string {
    return value + ' kcal';
}

/**
 * Row with a shared heading in place of a specific day.
 */
function activityTitle(): string {
    return 'Activities';
}

const axes: UiChartCartesianOptions = {
    axis: true,
    grid: true,
    curve: 'natural',
    marker: false,
    tickFormatter: monthTick,
};
const stacked = { stacked: true } satisfies UiChartCartesianOptions;
const lineIndicator = { indicator: 'line' } satisfies UiChartTooltipOptions;
const outsideValues = { labels: 'value', labelPosition: 'outside' } satisfies UiChartPolarOptions;
const total = { center: 'total', centerLabel: 'Visitors' } satisfies UiChartPolarOptions;
const activities = chartSamples.activities;

/**
 * Catalog of variants across seven chart families. Each entry supplies reproducible data and
 * settings for the public Angular API. Keys match the source registry even when several
 * variants share a chart type.
 */
export const chartFamilies: readonly ChartFamily[] = [
    {
        key: 'area',
        title: 'Area',
        icon: ChartArea,
        variant: 'area',
        sample: chartSamples.desktop,
        cartesian: axes,
        examples: [
            {
                key: 'interactive',
                title: 'Interactive',
                controls: 'period',
                sample: chartSamples.devices,
                cartesian: { stacked: true, gradient: true },
            },
            { key: 'default', title: 'Default', tooltip: lineIndicator },
            {
                key: 'linear',
                title: 'Linear',
                cartesian: { curve: 'linear' },
                tooltip: { hideLabel: true },
            },
            { key: 'step', title: 'Step', cartesian: { curve: 'step' } },
            {
                key: 'legend',
                title: 'Legend',
                sample: chartSamples.devices,
                legend: true,
                cartesian: stacked,
            },
            { key: 'stacked', title: 'Stacked', sample: chartSamples.devices, cartesian: stacked },
            {
                key: 'stacked-expand',
                title: 'Stacked to 100%',
                sample: chartSamples.share,
                cartesian: { stacked: 'expand', axis: 'both' },
            },
            {
                key: 'icons',
                title: 'Icons',
                sample: chartSamples.icons,
                legend: true,
                cartesian: stacked,
            },
            {
                key: 'gradient',
                title: 'Gradient',
                sample: chartSamples.devices,
                cartesian: { stacked: true, gradient: true },
            },
            {
                key: 'axes',
                title: 'Axes',
                sample: chartSamples.devices,
                cartesian: { stacked: true, axis: 'both', grid: 'both' },
            },
        ],
    },
    {
        key: 'bar',
        title: 'Bar',
        icon: ChartColumn,
        variant: 'bar',
        sample: chartSamples.desktop,
        cartesian: { ...axes, radius: 5 },
        examples: [
            {
                key: 'interactive',
                title: 'Interactive',
                controls: 'device',
                cartesian: { radius: 0 },
            },
            { key: 'default', title: 'Default' },
            {
                key: 'horizontal',
                title: 'Horizontal',
                cartesian: { horizontal: true, grid: false },
            },
            {
                key: 'multiple',
                title: 'Multiple',
                sample: chartSamples.devices,
                controls: 'layers',
                tooltip: { indicator: 'dashed' },
            },
            {
                key: 'stacked',
                title: 'Stacked with legend',
                sample: chartSamples.devices,
                cartesian: stacked,
                legend: true,
            },
            { key: 'label', title: 'Label', cartesian: { labels: true } },
            {
                key: 'label-custom',
                title: 'Custom label',
                cartesian: { horizontal: true, labels: 'both', axis: false },
                tooltip: lineIndicator,
            },
            {
                key: 'mixed',
                title: 'Mixed',
                sample: chartSamples.browsers,
                cartesian: { horizontal: true, colors: true, tickFormatter: String, grid: false },
            },
            {
                key: 'active',
                title: 'Active',
                sample: chartSamples.browsers,
                cartesian: { active: true, colors: true, tickFormatter: String },
            },
            {
                key: 'negative',
                title: 'Negative',
                sample: chartSamples.changes,
                cartesian: { colors: true, labels: 'category', axis: false, radius: 0 },
                tooltip: { hideIndicator: true },
            },
        ],
    },
    {
        key: 'line',
        title: 'Line',
        icon: ChartLine,
        variant: 'line',
        sample: chartSamples.desktop,
        cartesian: axes,
        examples: [
            {
                key: 'interactive',
                title: 'Interactive',
                controls: 'device',
                cartesian: { curve: 'monotone' },
            },
            { key: 'default', title: 'Default' },
            { key: 'linear', title: 'Linear', cartesian: { curve: 'linear' } },
            { key: 'step', title: 'Step', cartesian: { curve: 'step' } },
            {
                key: 'multiple',
                title: 'Multiple',
                sample: chartSamples.devices,
                cartesian: { curve: 'monotone' },
            },
            { key: 'dots', title: 'Dots', cartesian: { dots: true } },
            { key: 'dots-custom', title: 'Custom dots', cartesian: { dots: 'diamond' } },
            {
                key: 'dots-colors',
                title: 'Colored dots',
                sample: chartSamples.browsers,
                cartesian: { axis: false, dots: 'colored' },
            },
            {
                key: 'label',
                title: 'Label',
                cartesian: { dots: true, labels: true },
                tooltip: lineIndicator,
            },
            {
                key: 'label-custom',
                title: 'Custom label',
                sample: chartSamples.browsers,
                cartesian: { axis: false, dots: 'colored', labels: 'category' },
            },
        ],
    },
    {
        key: 'pie',
        title: 'Pie',
        icon: ChartPie,
        variant: 'pie',
        sample: chartSamples.browsers,
        examples: [
            { key: 'simple', title: 'Simple' },
            { key: 'separator-none', title: 'No separators', polar: { separator: false } },
            { key: 'label', title: 'Label', polar: { ...outsideValues, labelLines: true } },
            {
                key: 'label-custom',
                title: 'Custom label',
                polar: { ...outsideValues, labelLines: false },
            },
            {
                key: 'label-list',
                title: 'Label list',
                polar: { labels: 'name', labelPosition: 'inside' },
            },
            { key: 'legend', title: 'Legend', legend: true },
            { key: 'donut', title: 'Donut', variant: 'donut' },
            {
                key: 'donut-active',
                title: 'Active donut',
                variant: 'donut',
                polar: { active: true },
            },
            { key: 'donut-text', title: 'Donut with text', variant: 'donut', polar: total },
            {
                key: 'stacked',
                title: 'Stacked',
                sample: chartSamples.rings,
                polar: { stacked: true },
                tooltip: lineIndicator,
            },
            {
                key: 'interactive',
                title: 'Interactive',
                controls: 'month',
                variant: 'donut',
                sample: chartSamples.months,
                polar: { active: true, center: 'active', centerLabel: 'Visitors' },
            },
        ],
    },
    {
        key: 'radar',
        title: 'Radar',
        icon: ChartRadar,
        variant: 'radar',
        sample: chartSamples.desktop,
        examples: [
            { key: 'default', title: 'Default' },
            { key: 'dots', title: 'Dots', polar: { dots: true } },
            {
                key: 'lines-only',
                title: 'Lines only',
                sample: chartSamples.devices,
                polar: { fill: false },
            },
            {
                key: 'label-custom',
                title: 'Custom label',
                sample: chartSamples.devices,
                polar: { labelFormatter: radarLabel },
            },
            { key: 'grid-custom', title: 'Custom grid', polar: { gridLevels: 3 } },
            { key: 'grid-none', title: 'No grid', polar: { grid: 'none' } },
            { key: 'grid-circle', title: 'Circular grid', polar: { grid: 'circle' } },
            {
                key: 'grid-circle-no-lines',
                title: 'Circles without spokes',
                polar: { grid: 'circle', gridLines: false },
            },
            {
                key: 'grid-circle-fill',
                title: 'Filled circles',
                polar: { grid: 'circle', gridFill: true },
            },
            { key: 'grid-fill', title: 'Filled grid', polar: { gridFill: true } },
            { key: 'multiple', title: 'Multiple', sample: chartSamples.devices },
            { key: 'legend', title: 'Legend', sample: chartSamples.devices, legend: true },
            { key: 'icons', title: 'Icons', sample: chartSamples.icons, legend: true },
            {
                key: 'radius',
                title: 'Radius axis',
                sample: chartSamples.devices,
                polar: { radiusAxis: true, labels: 'none' },
            },
        ],
    },
    {
        key: 'radial',
        title: 'Radial',
        icon: Gauge,
        variant: 'radial',
        sample: chartSamples.browsers,
        examples: [
            { key: 'simple', title: 'Simple', polar: { track: true, innerRadius: 25 } },
            {
                key: 'label',
                title: 'Label',
                polar: { labels: 'name', track: true, innerRadius: 25 },
            },
            {
                key: 'grid',
                title: 'Grid',
                polar: { grid: 'circle', track: false, innerRadius: 25 },
            },
            {
                key: 'text',
                title: 'Text',
                sample: chartSamples.goal,
                polar: { ...total, endAngle: 250, innerRadius: 80, track: true, rounded: true },
            },
            {
                key: 'shape',
                title: 'Shape',
                sample: chartSamples.goal,
                polar: {
                    ...total,
                    endAngle: 260,
                    innerRadius: 65,
                    grid: 'circle',
                    track: true,
                    rounded: false,
                },
            },
            {
                key: 'stacked',
                title: 'Stacked',
                sample: chartSamples.combined,
                polar: { ...total, startAngle: -90, endAngle: 90, innerRadius: 70, stacked: true },
            },
        ],
    },
    {
        key: 'tooltip',
        title: 'Tooltip',
        icon: MessageSquare,
        variant: 'bar',
        sample: activities,
        cartesian: { axis: true, stacked: true, radius: 4, marker: false },
        examples: [
            { key: 'default', title: 'Default' },
            { key: 'indicator-line', title: 'Line indicator', tooltip: lineIndicator },
            { key: 'indicator-none', title: 'No indicator', tooltip: { hideIndicator: true } },
            {
                key: 'label-custom',
                title: 'Custom label',
                tooltip: { labelFormatter: activityTitle, indicator: 'line' },
            },
            {
                key: 'label-formatter',
                title: 'Date formatter',
                tooltip: { labelFormatter: activityDate },
            },
            {
                key: 'label-none',
                title: 'No label',
                tooltip: { hideLabel: true, hideIndicator: true },
            },
            { key: 'formatter', title: 'Value formatter', tooltip: { formatter: calories } },
            {
                key: 'icons',
                title: 'Icons',
                tooltip: { hideLabel: true },
                sample: {
                    ...activities,
                    config: {
                        running: { ...activities.config.running, icon: '↗' },
                        swimming: { ...activities.config.swimming, icon: '≈' },
                    },
                },
            },
            {
                key: 'advanced',
                title: 'Advanced',
                tooltip: { formatter: calories, totalLabel: 'Total' },
            },
        ],
    },
];

import type { UiChartConfig, UiChartMultiDatum } from '@ui/components/chart';

/**
 * The plot, legend, and table share the same slice of data. The caption identifies units and
 * period, and configuration keys match the numeric series.
 */
export interface ChartSample {
    readonly caption: string;
    readonly rows: readonly UiChartMultiDatum[];
    readonly config: UiChartConfig;
}

export const deviceConfig = {
    desktop: { label: 'Desktop', color: 'var(--chart-1)' },
    mobile: { label: 'Mobile', color: 'var(--chart-2)' },
} satisfies UiChartConfig;

const visitors: UiChartConfig = { value: { label: 'Visitors', color: 'var(--chart-1)' } };
const firstHalf = 'January – June 2024';
const monthly = [
    { label: 'January', desktop: 186, mobile: 80, other: 42 },
    { label: 'February', desktop: 305, mobile: 200, other: 68 },
    { label: 'March', desktop: 237, mobile: 120, other: 92 },
    { label: 'April', desktop: 73, mobile: 190, other: 47 },
    { label: 'May', desktop: 209, mobile: 130, other: 72 },
    { label: 'June', desktop: 214, mobile: 140, other: 81 },
] as const;

/**
 * Sectors follow the local palette. A sixth shade keeps the first and last sectors distinct
 * where they meet.
 */
const categoryColors = [
    'var(--chart-1)',
    'var(--chart-2)',
    'var(--chart-3)',
    'var(--chart-4)',
    'var(--chart-5)',
    'var(--chart-6)',
] as const;

const desktopRows: readonly UiChartMultiDatum[] = monthly.map(({ label, desktop }) => ({
    label,
    values: { value: desktop },
}));

const deviceRows: readonly UiChartMultiDatum[] = monthly.map(({ label, desktop, mobile }) => ({
    label,
    values: { desktop, mobile },
}));

/**
 * Reuse small data sets across style changes. The sign in the changes table indicates the
 * direction of the deviation.
 */
export const chartSamples = {
    desktop: {
        caption: 'Desktop visitors · ' + firstHalf,
        rows: desktopRows,
        config: { value: deviceConfig.desktop },
    },
    devices: {
        caption: 'Visitors by device · ' + firstHalf,
        rows: deviceRows,
        config: deviceConfig,
    },
    icons: {
        caption: 'Visitors by device · ' + firstHalf,
        rows: deviceRows,
        config: {
            desktop: { ...deviceConfig.desktop, icon: '↗' },
            mobile: { ...deviceConfig.mobile, icon: '↘' },
        },
    },
    share: {
        caption: 'Share of monthly visitors · ' + firstHalf,
        rows: monthly.map(({ label, desktop, mobile, other }) => ({
            label,
            values: { desktop, mobile, other },
        })),
        config: {
            ...deviceConfig,
            other: { label: 'Other', color: 'var(--chart-3)' },
        },
    },
    changes: {
        caption: 'Change in subscribers · ' + firstHalf,
        rows: [
            { label: 'January', values: { value: 186 }, color: 'var(--chart-1)' },
            { label: 'February', values: { value: 205 }, color: 'var(--chart-1)' },
            { label: 'March', values: { value: -207 }, color: 'var(--chart-3)' },
            { label: 'April', values: { value: 173 }, color: 'var(--chart-1)' },
            { label: 'May', values: { value: -209 }, color: 'var(--chart-3)' },
            { label: 'June', values: { value: 214 }, color: 'var(--chart-1)' },
        ],
        config: { value: { label: 'Net change' } },
    },
    browsers: {
        caption: 'Visitors by browser · ' + firstHalf,
        rows: [
            { label: 'Chrome', values: { value: 275 }, color: 'var(--chart-1)' },
            { label: 'Safari', values: { value: 200 }, color: 'var(--chart-2)' },
            { label: 'Firefox', values: { value: 187 }, color: 'var(--chart-3)' },
            { label: 'Edge', values: { value: 173 }, color: 'var(--chart-4)' },
            { label: 'Other', values: { value: 90 }, color: 'var(--chart-5)' },
        ],
        config: visitors,
    },
    months: {
        caption: 'Desktop visitors · ' + firstHalf,
        rows: desktopRows.map((row, index) => ({ ...row, color: categoryColors[index] })),
        config: visitors,
    },
    rings: {
        caption: 'Desktop and mobile visitors · ' + firstHalf,
        rows: deviceRows.map((row, index) => ({ ...row, color: categoryColors[index] })),
        config: deviceConfig,
    },
    goal: {
        caption: 'Safari visitors · January 2024',
        rows: [{ label: 'Safari', values: { value: 1260 }, color: 'var(--chart-2)' }],
        config: visitors,
    },
    combined: {
        caption: 'Visitors by device · January 2024',
        rows: [{ label: 'January', values: { desktop: 1260, mobile: 570 } }],
        config: deviceConfig,
    },
    activities: {
        caption: 'Calories burned · July 15 – 20, 2024',
        rows: [
            { label: 'Jul 15', values: { running: 450, swimming: 300 } },
            { label: 'Jul 16', values: { running: 380, swimming: 420 } },
            { label: 'Jul 17', values: { running: 520, swimming: 120 } },
            { label: 'Jul 18', values: { running: 140, swimming: 550 } },
            { label: 'Jul 19', values: { running: 600, swimming: 350 } },
            { label: 'Jul 20', values: { running: 480, swimming: 400 } },
        ],
        config: {
            running: { label: 'Running', color: 'var(--chart-1)' },
            swimming: { label: 'Swimming', color: 'var(--chart-2)' },
        },
    },
} satisfies Record<string, ChartSample>;

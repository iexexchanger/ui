import type { UiChartMultiDatum } from '@ui/components/chart';
import { deviceConfig, type ChartSample } from './chart-samples';

/**
 * Fixed 90-day history ending June 30, 2024. Each pair records desktop and mobile views for one
 * day. All periods and totals use slices of this same history.
 */
const pageViews = [
    [222, 150],
    [97, 180],
    [167, 120],
    [242, 260],
    [373, 290],
    [301, 340],
    [245, 180],
    [409, 320],
    [59, 110],
    [261, 190],
    [327, 350],
    [292, 210],
    [342, 380],
    [137, 220],
    [120, 170],
    [138, 190],
    [446, 360],
    [364, 410],
    [243, 180],
    [89, 150],
    [137, 200],
    [224, 170],
    [138, 230],
    [387, 290],
    [215, 250],
    [75, 130],
    [383, 420],
    [122, 180],
    [315, 240],
    [454, 350],
    [165, 177],
    [293, 251],
    [351, 399],
    [204, 191],
    [331, 258],
    [216, 161],
    [345, 369],
    [137, 183],
    [284, 295],
    [417, 337],
    [313, 329],
    [279, 237],
    [417, 344],
    [394, 426],
    [177, 198],
    [132, 108],
    [316, 272],
    [281, 203],
    [144, 122],
    [376, 407],
    [421, 302],
    [184, 222],
    [94, 151],
    [224, 217],
    [165, 157],
    [295, 387],
    [309, 215],
    [431, 328],
    [164, 201],
    [257, 173],
    [426, 386],
    [289, 231],
    [160, 204],
    [364, 298],
    [125, 187],
    [374, 419],
    [416, 386],
    [272, 299],
    [92, 121],
    [145, 176],
    [317, 376],
    [295, 239],
    [382, 428],
    [115, 151],
    [225, 178],
    [413, 348],
    [368, 387],
    [202, 170],
    [163, 214],
    [81, 99],
    [256, 163],
    [367, 262],
    [248, 181],
    [425, 358],
    [216, 237],
    [394, 415],
    [269, 182],
    [153, 201],
    [366, 299],
    [424, 378],
] as const;

const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
});
const countFormat = new Intl.NumberFormat('en-US');
const daily = pageViews.map(([desktop, mobile], index) => ({
    label: dateFormat.format(Date.UTC(2024, 3, index + 2)),
    values: { desktop, mobile },
})) satisfies readonly UiChartMultiDatum[];

/**
 * Associates the visible label above the interactive chart with the numeric key used to select
 * the column and calculate its total.
 */
export const deviceChoices = [
    { key: 'desktop', label: 'Desktop' },
    { key: 'mobile', label: 'Mobile' },
] as const;

/**
 * Numeric series key available for every day in the log.
 */
export type DeviceKey = (typeof deviceChoices)[number]['key'];

/**
 * Displays the total for one device over the entire period.
 * @param key Selected column in the log.
 */
export function deviceTotal(key: DeviceKey): string {
    const total = daily.reduce((sum, row) => sum + row.values[key], 0);
    return countFormat.format(total);
}

/**
 * Selects the last days of the period, including the end date. Both series remain in the table.
 * @param days Length of a supported range in days.
 */
export function periodVisits(days: number): ChartSample {
    const rows = daily.slice(-days);
    return {
        caption: 'Page views · ' + rows[0].label + ' – Jun 30, 2024',
        rows,
        config: deviceConfig,
    };
}

/**
 * Selects a single column for the full period and preserves its color and label.
 * @param key Device selected in the summary above the chart.
 */
export function deviceVisits(key: DeviceKey): ChartSample {
    return {
        caption: 'Page views · Apr 2 – Jun 30, 2024',
        rows: daily.map((day) => ({ label: day.label, values: { value: day.values[key] } })),
        config: { value: deviceConfig[key] },
    };
}

import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    signal,
    ViewEncapsulation,
} from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiChartComponent } from '@ui/components/chart';
import type { CreateDesign } from '../create-design';
import { SampleIconComponent } from './sample-icon.component';

const periods = [
    {
        period: '7d',
        label: 'Last 7 days',
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        visits: [1320, 1860, 1510, 1930, 1580, 2250, 2032],
        growth: '+12.4%',
    },
    {
        period: '4w',
        label: 'Last 4 weeks',
        days: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        visits: [10501, 13392, 12561, 12482],
        growth: '+8.2%',
    },
];

const numbers = new Intl.NumberFormat('en-US');

/**
 * Shows one data set as an area or bar chart. Labels, total visits, and points share the same
 * source. CSS variables update the SVG on theme changes while preserving the selected period
 * and chart focus.
 */
@Component({
    selector: 'iex-sample-analytics',
    imports: [UiButtonComponent, UiChartComponent, SampleIconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    host: { class: 'flex flex-col justify-between gap-1.5 min-w-0 flex-1' },
    template: `
        <header class="flex flex-wrap items-center justify-between gap-2">
            <h3>Total visits</h3>
            <div
                role="group"
                aria-label="Time range"
                class="flex gap-0.5 rounded-lg bg-muted p-0.5"
            >
                @for (option of periods; track option.period) {
                    <button
                        uiButton
                        type="button"
                        size="xs"
                        variant="ghost"
                        [attr.aria-label]="option.label"
                        [attr.aria-pressed]="option === selected()"
                        class="range-button"
                        (click)="selected.set(option)"
                    >
                        {{ option.period }}
                    </button>
                }
            </div>
        </header>
        <div class="flex flex-wrap items-center gap-2.5" aria-live="polite">
            <strong
                class="text-[clamp(2rem,7cqi,2.625rem)] font-semibold tracking-tight leading-none tabular-nums"
            >
                {{ total() }}
            </strong>
            <span
                class="flex items-center gap-1 rounded-md bg-muted px-1.5 py-1 text-xs font-medium"
            >
                <iex-sample-icon name="chart" [library]="design().iconLibrary" />
                <bdi dir="ltr">{{ selected().growth }}</bdi>
            </span>
        </div>
        <ui-chart
            [label]="'Visits · ' + selected().label"
            [variant]="design().sample === 'preview' ? 'bar' : 'area'"
            [data]="points()"
            [config]="{ value: { label: 'Visits', color: 'var(--chart-1)' } }"
            [cartesian]="{
                curve: 'natural',
                grid: 'both',
                axis: 'both',
                gradient: true,
                marker: false,
                colors: true,
                radius: 4,
            }"
            [showCaption]="false"
            [showCursor]="false"
            [showTableToggle]="false"
        />
    `,
    styleUrl: './sample-analytics.component.css',
})
export class SampleAnalyticsComponent {
    readonly design = input.required<CreateDesign>();
    protected readonly periods = periods;
    protected readonly selected = signal(periods[0]);
    protected readonly points = computed(() => {
        const selection = this.selected();
        return selection.visits.map((value, index) => ({
            values: { value },
            label: selection.days[index],
            color: 'var(--chart-' + ((index % 5) + 1) + ')',
        }));
    });
    protected readonly total = computed(() =>
        numbers.format(this.selected().visits.reduce((sum, visits) => sum + visits, 0)),
    );
}

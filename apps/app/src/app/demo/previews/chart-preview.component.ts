import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
    UiChartComponent,
    type UiChartCartesianOptions,
    type UiChartCartesianVariant,
} from '@ui/components/chart';

/**
 * Compares three views of one week without loading the full gallery. A shared index ties
 * keyboard focus and pointer selection to the full day label. Switching views preserves the
 * selected day and table visibility.
 */
@Component({
    selector: 'iex-chart-preview',
    imports: [UiChartComponent],
    templateUrl: './chart-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartPreviewComponent {
    protected readonly variants = [
        { value: 'area', label: 'Area' },
        { value: 'line', label: 'Line' },
        { value: 'bar', label: 'Bar' },
    ] as const;
    protected readonly variant = signal<UiChartCartesianVariant>('area');
    protected readonly visits = [
        { label: 'Mon', day: 'Monday', values: { value: 65 } },
        { label: 'Tue', day: 'Tuesday', values: { value: 105 } },
        { label: 'Wed', day: 'Wednesday', values: { value: 82 } },
        { label: 'Thu', day: 'Thursday', values: { value: 141 } },
        { label: 'Fri', day: 'Friday', values: { value: 119 } },
        { label: 'Sat', day: 'Saturday', values: { value: 165 } },
        { label: 'Sun', day: 'Sunday', values: { value: 148 } },
    ] as const;
    protected readonly total = this.visits.reduce((sum, day) => sum + day.values.value, 0);
    protected readonly dayIndex = signal(this.visits.length - 1);
    protected readonly currentDay = computed(() => this.visits[this.dayIndex()]);
    protected readonly showTable = signal(false);
    protected readonly axes: UiChartCartesianOptions = {
        curve: 'natural',
        grid: true,
        axis: true,
        gradient: true,
        radius: 5,
        marker: false,
    };
}

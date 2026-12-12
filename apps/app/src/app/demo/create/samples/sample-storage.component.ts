import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { CreateDesign } from '../create-design';
import { SampleSelectComponent } from './sample-select.component';

const plans = [
    { name: 'Basic', capacity: 100 },
    { name: 'Plus', capacity: 250 },
    { name: 'Pro', capacity: 500 },
] as const;

const percentage = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });

/**
 * Shows storage use in gigabytes for the selected plan. Changing plans updates only the sample
 * capacity. The selection survives theme and control changes.
 */
@Component({
    selector: 'iex-sample-storage',
    imports: [SampleSelectComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sample-storage.component.html',
    styleUrl: './sample-storage.component.css',
})
export class SampleStorageComponent {
    readonly design = input.required<CreateDesign>();

    protected readonly options = plans.map((plan) => plan.name);
    protected readonly plan = signal<(typeof plans)[number]>(plans[0]);
    protected readonly categories = [
        { name: 'Images', size: 32, color: 'var(--chart-1)' },
        { name: 'Videos', size: 18, color: 'var(--chart-2)' },
        { name: 'Documents', size: 12, color: 'var(--chart-3)' },
        { name: 'Other', size: 6, color: 'var(--chart-4)' },
    ] as const;
    protected readonly used = this.categories.reduce((total, entry) => total + entry.size, 0);
    protected readonly share = computed(() => percentage.format(this.used / this.plan().capacity));

    /**
     * Accepts plans from the list shared by UiSelect and the native control.
     *
     * @param name Selected plan label without units.
     */
    protected choosePlan(name: string): void {
        const selected = plans.find((plan) => plan.name === name);
        if (selected) {
            this.plan.set(selected);
        }
    }
}

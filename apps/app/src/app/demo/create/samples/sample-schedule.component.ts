import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import type { CalendarDate } from '@internationalized/date';
import { UiButtonComponent } from '@ui/components/button';
import type { CreateDesign } from '../create-design';
import { SampleIconComponent } from './sample-icon.component';

/**
 * Selected time and booking step for one calendar day. Keep the previous slot available while
 * editing.
 */
interface MeetingSelection {
    readonly time: string | null;
    readonly confirmed: boolean;
}

/**
 * Selects a time for the day chosen in the adjacent calendar. Confirmation stays local to the
 * demo. UTC formatting keeps the calendar date consistent across server and browser renders.
 */
@Component({
    selector: 'iex-sample-schedule',
    imports: [SampleIconComponent, UiButtonComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sample-schedule.component.html',
    styleUrl: './sample-schedule.component.css',
})
export class SampleScheduleComponent {
    readonly design = input.required<CreateDesign>();
    readonly date = input.required<CalendarDate>();

    private readonly formatter = new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });

    protected readonly slots = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00'];
    protected readonly day = computed(() => this.formatter.format(this.date().toDate('UTC')));
    protected readonly selection = linkedSignal<string, MeetingSelection>({
        source: () => this.date().toString(),
        computation: () => ({ time: null, confirmed: false }),
    });

    /**
     * Confirms the time or reopens it for editing. The same button stays in the DOM to preserve
     * focus between steps.
     */
    protected toggleConfirmation(): void {
        const { time, confirmed } = this.selection();
        if (time) this.selection.set({ time, confirmed: !confirmed });
    }
}

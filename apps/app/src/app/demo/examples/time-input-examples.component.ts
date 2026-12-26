import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiTimeInputDirective } from '@ui/components/time-input';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Compares 15-minute intervals with second-level precision. A native reset restores the
 * original local time without converting it to UTC.
 */
@Component({
    selector: 'iex-time-input-detailed-examples',
    imports: [ExampleCardComponent, UiTimeInputDirective],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Time Input"
            description="Set local time with a fixed interval or include seconds."
            packageName="@ui/components/time-input"
        >
            <form class="grid w-full min-w-0 gap-4 text-sm">
                <label class="grid min-w-0 gap-2">
                    Start time
                    <input
                        uiTimeInput
                        type="time"
                        name="startTime"
                        min="08:00"
                        max="18:00"
                        step="900"
                        value="09:30"
                        required
                        aria-describedby="time-input-start-help"
                    />
                </label>
                <p id="time-input-start-help" dir="auto" class="text-muted-foreground">
                    08:00 to 18:00 in 15-minute steps.
                </p>
                <label class="grid min-w-0 gap-2">
                    Reminder
                    <input uiTimeInput type="time" name="reminder" step="1" value="09:29:30" />
                </label>
                <button
                    type="reset"
                    class="justify-self-start text-primary underline underline-offset-4 pointer-coarse:min-h-11"
                >
                    Reset times
                </button>
            </form>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimeInputDetailedExamplesComponent {}

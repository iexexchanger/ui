import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input/input.directive';

/**
 * Inclusive, date-only boundaries in the native input format. No time zone is implied.
 */
export interface CalendarFilter {
    readonly start: string;
    readonly end: string;
}

/**
 * Apply a complete date interval or clear both boundaries in one action. Calendar controls
 * use native validity checks, including the earliest allowed end date.
 */
@Component({
    selector: 'iex-date-range-filter',
    imports: [UiButtonComponent, UiInputDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form
            class="flex min-w-0 flex-wrap items-end gap-3"
            (submit)="apply($event, start, end)"
            (reset)="reset()"
        >
            <label class="grid min-w-0 flex-1 basis-36 gap-2 text-sm">
                <span i18n>Start date</span>
                <input
                    #start
                    uiInput
                    type="date"
                    name="start"
                    required
                    [disabled]="disabled()"
                    (input)="minimum.set(start.value)"
                />
            </label>
            <label class="grid min-w-0 flex-1 basis-36 gap-2 text-sm">
                <span i18n>End date</span>
                <input
                    #end
                    uiInput
                    type="date"
                    name="end"
                    required
                    [disabled]="disabled()"
                    [attr.min]="minimum() || null"
                />
            </label>
            <button uiButton type="submit" [disabled]="disabled()" i18n>Apply dates</button>
            <button uiButton type="reset" variant="outline" [disabled]="disabled()" i18n>
                Clear
            </button>
        </form>
    `,
})
export class DateRangeFilterComponent {
    /**
     * Disable both fields and actions, for example during a query.
     */
    readonly disabled = input(false);
    /**
     * Emit complete, inclusive boundaries on submit and null when the user clears the filter.
     */
    readonly applied = output<CalendarFilter | null>();
    protected readonly minimum = signal('');

    /**
     * A form reset may originate outside the Clear button. Drop the previous date constraint
     * before announcing that both boundaries are clear.
     */
    protected reset(): void {
        this.minimum.set('');
        this.applied.emit(null);
    }

    /**
     * Validate the date order again when a browser fills the inputs without firing input events.
     * Reading the original date strings avoids UTC conversion.
     */
    protected apply(event: SubmitEvent, start: HTMLInputElement, end: HTMLInputElement): void {
        event.preventDefault();
        if (this.disabled()) {
            return;
        }
        if (!start.reportValidity() || !end.reportValidity()) {
            return;
        }
        if (end.valueAsNumber < start.valueAsNumber) {
            this.minimum.set(start.value);
            return;
        }
        this.applied.emit({ start: start.value, end: end.value });
    }
}

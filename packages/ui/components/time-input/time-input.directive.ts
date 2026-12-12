import { Directive, computed } from '@angular/core';
import { UiInputDirective } from '../input/input.directive';
import { timeInputVariants } from './time-input.variants';

/**
 * Styles `input type="time"` while preserving system language, 12- or 24-hour display, and
 * keyboard input. The string model holds local time, such as `09:30` or `09:30:45` with
 * `step="1"`. HTML measures the step in seconds.
 */
@Directive({
    selector: 'input[uiTimeInput][type=time]',
    host: { 'data-slot': 'time-input' },
})
export class UiTimeInputDirective extends UiInputDirective {
    /**
     * Uses the shared Input dimensions and state styles for time fields.
     */
    protected override readonly hostClasses = computed<string>(() =>
        timeInputVariants({ size: this.uiSize(), className: this.className() }),
    );
}

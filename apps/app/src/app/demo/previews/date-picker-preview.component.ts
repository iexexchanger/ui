import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiDatePickerComponent } from '@ui/components/date-picker';

/**
 * The Date Picker preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-date-picker-preview',
    imports: [UiDatePickerComponent],
    templateUrl: './date-picker-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatePickerPreviewComponent {}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiCalendarComponent } from '@ui/components/calendar';

/**
 * The Calendar preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-calendar-preview',
    imports: [UiCalendarComponent],
    templateUrl: './calendar-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarPreviewComponent {}

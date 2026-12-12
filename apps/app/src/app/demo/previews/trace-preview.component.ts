import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiTraceComponent,
    UiTraceStepComponent,
    UiTraceTriggerDirective,
    UiTraceDetailsComponent,
    UiTraceTitleComponent,
    UiTraceDescriptionComponent,
} from '@ui/components/trace';

/**
 * Demonstrates expanding a Trace step locally. Text labels convey status, and stable
 * aria-controls IDs link each trigger to its details.
 */
@Component({
    selector: 'iex-trace-preview',
    imports: [
        UiTraceComponent,
        UiTraceStepComponent,
        UiTraceTriggerDirective,
        UiTraceDetailsComponent,
        UiTraceTitleComponent,
        UiTraceDescriptionComponent,
    ],
    templateUrl: './trace-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TracePreviewComponent {}

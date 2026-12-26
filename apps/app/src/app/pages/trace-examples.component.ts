import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiTraceComponent,
    UiTraceStepComponent,
    UiTraceTriggerDirective,
    UiTraceDetailsComponent,
    UiTraceLineComponent,
    UiTraceTitleComponent,
    UiTraceDescriptionComponent,
    UiTraceMetaComponent,
    type UiTraceStatus,
} from '@ui/components/trace';

/**
 * Separates step status from controlled detail expansion. The host handles user requests and
 * remains responsible for running the steps.
 */
@Component({
    selector: 'iex-trace-examples',
    imports: [
        UiButtonComponent,
        UiTraceComponent,
        UiTraceStepComponent,
        UiTraceTriggerDirective,
        UiTraceDetailsComponent,
        UiTraceLineComponent,
        UiTraceTitleComponent,
        UiTraceDescriptionComponent,
        UiTraceMetaComponent,
    ],
    template: `
        <div class="w-full space-y-4">
            <ol uiTrace aria-label="Document processing">
                <li uiTraceStep status="success">
                    <ui-trace-line>
                        <ui-trace-title>Read attachment</ui-trace-title>
                        <ui-trace-meta>120 ms</ui-trace-meta>
                    </ui-trace-line>
                    <ui-trace-description>Source file is available.</ui-trace-description>
                </li>
                <li uiTraceStep [status]="status()" [(open)]="expanded">
                    <ui-trace-line>
                        <button uiTraceTrigger>
                            <ui-trace-title>Extract content</ui-trace-title>
                        </button>
                        <ui-trace-meta>Step 2 of 3</ui-trace-meta>
                    </ui-trace-line>
                    <ui-trace-details>
                        <p>Details stay mounted while the step is collapsed.</p>
                        <label class="grid gap-1">
                            Note
                            <input
                                class="min-w-0 max-w-full rounded border border-input px-2 py-1"
                                value="Review extracted text"
                            />
                        </label>
                    </ui-trace-details>
                </li>
                <li uiTraceStep [status]="status() === 'success' ? 'running' : 'pending'">
                    <ui-trace-title>Prepare summary</ui-trace-title>
                </li>
            </ol>
            <button uiButton variant="outline" (click)="complete()">Complete current step</button>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TraceExamplesComponent {
    protected readonly status = signal<UiTraceStatus>('running');
    protected readonly expanded = signal(true);

    /**
     * Confirms the step result and leaves the user in control of the details.
     */
    protected complete(): void {
        this.status.set('success');
    }
}

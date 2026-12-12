import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiResizableComponent } from '@ui/components/resizable';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Reorients the same pair of panels without rebuilding their contents. A bound value shows the
 * first panel's share during keyboard and pointer resizing.
 */
@Component({
    selector: 'iex-resizable-detailed-examples',
    imports: [ExampleCardComponent, UiResizableComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Resizable"
            description="Drag the divider or use the arrow keys, Home and End. Escape cancels a drag."
            packageName="@ui/components/resizable"
        >
            <div class="grid w-full min-w-0 gap-3 text-sm">
                <div class="flex flex-wrap justify-between gap-2">
                    <label class="inline-flex items-center gap-2">
                        <input #axis type="checkbox" (change)="stack.set(axis.checked)" />
                        Stack vertically
                    </label>
                    <span class="tabular-nums">Files {{ size() }}%</span>
                </div>
                <ui-resizable
                    label="Files"
                    [(size)]="size"
                    [minSize]="20"
                    [maxSize]="80"
                    [orientation]="stack() ? 'vertical' : 'horizontal'"
                    class="h-48 overflow-hidden rounded-lg border"
                >
                    <div
                        uiResizablePrimary
                        class="grid h-full place-items-center bg-muted font-medium"
                    >
                        Files
                    </div>
                    <div
                        uiResizableSecondary
                        class="grid h-full place-items-center bg-card font-medium"
                    >
                        Preview
                    </div>
                </ui-resizable>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResizableDetailedExamplesComponent {
    protected readonly stack = signal(false);
    protected readonly size = signal(40);
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiLabelDirective } from '@ui/components/label';
import { UiResizableComponent } from '@ui/components/resizable';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Reorients the same pair of panels without rebuilding their contents. A bound value shows the
 * first panel's share during keyboard and pointer resizing. The checkbox changes only the axis.
 */
@Component({
    selector: 'iex-resizable-detailed-examples',
    imports: [UiCheckboxComponent, UiLabelDirective, ExampleCardComponent, UiResizableComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Resizable"
            description="Drag the divider or use the arrow keys, Home and End. Escape cancels a drag."
            packageName="@ui/components/resizable"
        >
            <div class="grid w-full min-w-0 gap-3 text-sm">
                <div class="flex flex-wrap justify-between gap-2">
                    <label uiLabel>
                        <ui-checkbox [(checked)]="stack" />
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

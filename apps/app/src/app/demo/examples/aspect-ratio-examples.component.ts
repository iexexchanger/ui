import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiAspectRatioComponent } from '@ui/components/aspect-ratio';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Shows how a media container reserves height for different aspect ratios.
 */
@Component({
    selector: 'iex-aspect-ratio-detailed-examples',
    imports: [ExampleCardComponent, UiAspectRatioComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Aspect Ratio"
            description="Switch between 16:9, square, and portrait frames to see how much space each reserves."
            packageName="@ui/components/aspect-ratio"
        >
            <div class="grid w-full max-w-xs gap-3">
                <label class="flex items-center justify-between gap-3 text-sm">
                    Frame
                    <select
                        #frame
                        class="rounded-md border bg-background px-2 py-1"
                        (change)="selected.set(frame.selectedIndex)"
                    >
                        @for (choice of choices; track choice.title) {
                            <option>{{ choice.title }}</option>
                        }
                    </select>
                </label>
                <ui-aspect-ratio [ratio]="choices[selected()].ratio" clip class="rounded-lg border">
                    <div
                        class="grid h-full place-content-center bg-gradient-to-br from-primary/20 via-muted to-accent text-center"
                    >
                        <div class="text-2xl font-semibold tabular-nums">
                            {{ choices[selected()].title }}
                        </div>
                        <span class="text-xs text-muted-foreground">Preview</span>
                    </div>
                </ui-aspect-ratio>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AspectRatioDetailedExamplesComponent {
    protected readonly choices = [
        { title: '16:9', ratio: 16 / 9 },
        { title: '1:1', ratio: 1 },
        { title: '3:4', ratio: 3 / 4 },
    ];
    protected readonly selected = signal(0);
}

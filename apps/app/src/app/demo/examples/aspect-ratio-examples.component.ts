import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiAspectRatioComponent } from '@ui/components/aspect-ratio';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Updates the frame and its caption from one selected ratio. The choices also supply
 * the initial label before the listbox opens.
 */
@Component({
    selector: 'iex-aspect-ratio-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiAspectRatioComponent,
        UiLabelDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Aspect Ratio"
            description="Switch between 16:9, square, and portrait frames to see how much space each reserves."
            packageName="@ui/components/aspect-ratio"
        >
            <div class="grid w-full max-w-xs gap-3">
                <label uiLabel class="flex-wrap justify-between">
                    Frame
                    <ui-select
                        class="w-28 max-w-full"
                        [items]="choices"
                        [value]="selected().value"
                        (valueChange)="selectFrame($event)"
                    >
                        <ui-select-trigger size="sm" aria-label="Frame">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content [alignItemWithTrigger]="false" align="start">
                            @for (option of choices; track option.value) {
                                <ui-select-item [value]="option.value">
                                    {{ option.label }}
                                </ui-select-item>
                            }
                        </ui-select-content>
                    </ui-select>
                </label>
                <ui-aspect-ratio [ratio]="selected().ratio" clip class="rounded-lg border">
                    <div
                        class="grid h-full place-content-center bg-gradient-to-br from-primary/20 via-muted to-accent text-center"
                    >
                        <div class="text-2xl font-semibold tabular-nums">
                            {{ selected().label }}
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
        { value: '16:9', label: '16:9', ratio: 16 / 9 },
        { value: '1:1', label: '1:1', ratio: 1 },
        { value: '3:4', label: '3:4', ratio: 3 / 4 },
    ];
    protected readonly selected = signal(this.choices[0]);

    /**
     * Apply only frames offered by this example so a cleared selection preserves the preview.
     * @param value Ratio identifier emitted by the single-select trigger.
     */
    protected selectFrame(value: UiSelectValue): void {
        for (const choice of this.choices) {
            if (choice.value === value) {
                this.selected.set(choice);
                return;
            }
        }
    }
}

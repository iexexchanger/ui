import { ChangeDetectionStrategy, Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { UiSliderDirective } from '@ui/components/slider';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Displays the most recently committed value. Tabbing out commits the number through the
 * standard Reactive Forms value accessor.
 */
@Component({
    selector: 'iex-slider-detailed-examples',
    imports: [ExampleCardComponent, UiSliderDirective, ReactiveFormsModule],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Slider"
            description="Adjust the volume with the arrow keys and press Tab to save your choice."
            packageName="@ui/components/slider"
        >
            <div class="flex w-full min-w-0 items-center gap-4 text-sm">
                <div class="grid min-w-0 flex-1 gap-2">
                    <label class="grid min-w-0 gap-1">
                        Volume
                        <input
                            uiSlider
                            type="range"
                            min="0"
                            max="100"
                            step="1"
                            [formControl]="volume"
                        />
                    </label>
                    <output class="text-muted-foreground tabular-nums">
                        Saved: {{ saved() }}%
                    </output>
                    <label class="grid min-w-0 gap-1">
                        Balance
                        <input
                            uiSlider
                            type="range"
                            min="-10"
                            max="10"
                            step="1"
                            value="0"
                            disabled
                        />
                    </label>
                </div>
                <label class="flex flex-col items-center gap-1">
                    Gain
                    <input
                        uiSlider
                        type="range"
                        orientation="vertical"
                        min="0"
                        max="10"
                        value="6"
                    />
                </label>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SliderDetailedExamplesComponent {
    protected readonly volume = new FormControl(50, { nonNullable: true, updateOn: 'blur' });
    protected readonly saved = toSignal(this.volume.valueChanges, {
        initialValue: this.volume.value,
    });
}

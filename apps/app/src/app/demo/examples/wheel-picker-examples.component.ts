import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiWheelPickerComponent } from '@ui/components/wheel-picker';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Select a value with native scrolling, a tap or arrow keys.
 */
@Component({
    selector: 'iex-wheel-picker-detailed-examples',
    imports: [ExampleCardComponent, UiWheelPickerComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Wheel Picker"
            packageName="@ui/components/wheel-picker"
            description="Select a value with native scrolling, a tap or arrow keys."
        >
            <div class="grid w-full min-w-0 grid-cols-1 gap-3">
                <ui-wheel-picker label="Start time" [items]="times" [(value)]="time" />
                <output class="text-sm text-muted-foreground">Start time {{ time() }}</output>
            </div>
        </iex-example-card>
    `,
})
export class WheelPickerDetailedExamplesComponent {
    protected readonly times = ['08:00', '08:30', '09:00', '09:30', '10:00'];
    protected readonly time = signal<string | null>('09:00');
}

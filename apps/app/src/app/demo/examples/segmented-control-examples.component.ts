import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiSegmentedControlComponent,
    type UiSegmentedControlOption,
    type UiSegmentedControlValue,
} from '@ui/components/segmented-control';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Segmented Control examples and their local state. The component page loads this
 * module independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-segmented-control-detailed-examples',
    imports: [ExampleCardComponent, UiSegmentedControlComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Segmented Control"
            description="Switch between automatic and manual verification while the third option stays disabled."
            packageName="@ui/components/segmented-control"
        >
            <ui-segmented-control
                ariaLabel="Verification mode"
                [options]="segmentedOptions"
                [(value)]="segmentedValue"
            />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SegmentedControlDetailedExamplesComponent {
    protected readonly segmentedValue = signal<UiSegmentedControlValue>('auto');

    protected readonly segmentedOptions: readonly UiSegmentedControlOption[] = [
        {
            label: 'Auto',
            value: 'auto',
            tooltip: 'Automatic validation',
        },
        {
            label: 'Manual',
            value: 'manual',
        },
        {
            label: 'Off',
            value: 'off',
            disabled: true,
        },
    ];
}

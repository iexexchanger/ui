import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiNumberFieldComponent } from '@ui/components/number-field';

/**
 * Uses the public NumberField component to preview localized numbers. A native label identifies
 * the internal spinbutton, and the model keeps a numeric value.
 */
@Component({
    selector: 'iex-number-field-preview',
    imports: [UiNumberFieldComponent],
    templateUrl: './number-field-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NumberFieldPreviewComponent {
    protected readonly quantity = signal<number | null>(3);
}

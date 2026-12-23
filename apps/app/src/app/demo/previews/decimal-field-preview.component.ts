import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiAmountFieldComponent, UiDecimalFieldComponent } from '@ui/components/decimal-field';

/**
 * Keeps unit selection independent from the quantity, even halfway through typing a number.
 */
@Component({
    selector: 'iex-decimal-field-preview',
    imports: [UiAmountFieldComponent, UiDecimalFieldComponent],
    templateUrl: './decimal-field-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DecimalFieldPreviewComponent {}

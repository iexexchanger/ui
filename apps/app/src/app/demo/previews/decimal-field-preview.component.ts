import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiAmountFieldComponent, UiDecimalFieldComponent } from '@ui/components/decimal-field';
import { provideUiSelectEditor } from '@ui/integrations/form-editors/select';

/**
 * Use the adaptive unit selector while keeping an unfinished quantity unchanged.
 */
@Component({
    selector: 'iex-decimal-field-preview',
    imports: [UiAmountFieldComponent, UiDecimalFieldComponent],
    providers: [provideUiSelectEditor()],
    templateUrl: './decimal-field-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DecimalFieldPreviewComponent {}

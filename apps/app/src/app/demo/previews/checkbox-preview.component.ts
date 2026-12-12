import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiLabelDirective } from '@ui/components/label';

/**
 * The Checkbox preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-checkbox-preview',
    imports: [UiCheckboxComponent, UiLabelDirective],
    templateUrl: './checkbox-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckboxPreviewComponent {}

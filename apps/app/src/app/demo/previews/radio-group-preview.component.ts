import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import { UiLabelDirective } from '@ui/components/label';

/**
 * The Radio Group preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-radio-group-preview',
    imports: [UiRadioGroupComponent, UiRadioGroupItemComponent, UiLabelDirective],
    templateUrl: './radio-group-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RadioGroupPreviewComponent {}

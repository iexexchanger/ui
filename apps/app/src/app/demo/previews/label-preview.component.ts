import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiLabelDirective } from '@ui/components/label';

/**
 * The Label preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-label-preview',
    imports: [UiCheckboxComponent, UiLabelDirective],
    templateUrl: './label-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabelPreviewComponent {}

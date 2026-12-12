import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiLabelDirective } from '@ui/components/label';

/**
 * The Switch preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-switch-preview',
    imports: [UiSwitchComponent, UiLabelDirective],
    templateUrl: './switch-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SwitchPreviewComponent {}

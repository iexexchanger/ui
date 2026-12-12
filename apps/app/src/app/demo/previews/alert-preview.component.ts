import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Check } from '@lucide/icons';
import {
    UiAlertComponent,
    UiAlertTitleComponent,
    UiAlertDescriptionComponent,
} from '@ui/components/alert';

/**
 * The Alert preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-alert-preview',
    imports: [
        UiIconComponent,
        UiAlertComponent,
        UiAlertTitleComponent,
        UiAlertDescriptionComponent,
    ],
    templateUrl: './alert-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertPreviewComponent {
    protected readonly check = Check;
}

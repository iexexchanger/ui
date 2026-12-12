import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Ellipsis } from '@lucide/icons';
import { UiButtonGroupComponent } from '@ui/components/button-group';
import { UiButtonComponent } from '@ui/components/button';

/**
 * The Button Group preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-button-group-preview',
    imports: [UiIconComponent, UiButtonGroupComponent, UiButtonComponent],
    templateUrl: './button-group-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonGroupPreviewComponent {
    protected readonly moreIcon = Ellipsis;
}

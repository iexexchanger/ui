import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { ArrowUp } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';

/**
 * The Button preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-button-preview',
    imports: [UiIconComponent, UiButtonComponent],
    templateUrl: './button-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonPreviewComponent {
    protected readonly arrow = ArrowUp;
}

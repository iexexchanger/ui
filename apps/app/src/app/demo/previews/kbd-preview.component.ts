import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiKbdComponent, UiKbdGroupComponent } from '@ui/components/kbd';

/**
 * The KBD preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-kbd-preview',
    imports: [UiKbdComponent, UiKbdGroupComponent],
    templateUrl: './kbd-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KbdPreviewComponent {}

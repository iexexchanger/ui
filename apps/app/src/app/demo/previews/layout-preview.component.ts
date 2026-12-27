import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiGridComponent, UiStackComponent, UiSurfaceComponent } from '@ui/components/layout';

/**
 * The same summary occupies one or two tracks according to the preview width.
 */
@Component({
    selector: 'iex-layout-preview',
    imports: [UiGridComponent, UiStackComponent, UiSurfaceComponent],
    templateUrl: './layout-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutPreviewComponent {}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiEmptyComponent,
    UiEmptyHeaderComponent,
    UiEmptyTitleComponent,
    UiEmptyDescriptionComponent,
    UiEmptyContentComponent,
} from '@ui/components/empty';
import { UiButtonComponent } from '@ui/components/button';

/**
 * The Empty preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-empty-preview',
    imports: [
        UiEmptyComponent,
        UiEmptyHeaderComponent,
        UiEmptyTitleComponent,
        UiEmptyDescriptionComponent,
        UiEmptyContentComponent,
        UiButtonComponent,
    ],
    templateUrl: './empty-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyPreviewComponent {}

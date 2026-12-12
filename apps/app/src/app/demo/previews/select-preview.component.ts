import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
} from '@ui/components/select';

/**
 * The Select preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-select-preview',
    imports: [
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
    ],
    templateUrl: './select-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectPreviewComponent {}

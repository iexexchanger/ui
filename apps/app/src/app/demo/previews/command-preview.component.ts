import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandListComponent,
    UiCommandItemComponent,
    UiCommandEmptyComponent,
    UiCommandGroupComponent,
} from '@ui/components/command';

/**
 * The Command preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-command-preview',
    imports: [
        UiCommandComponent,
        UiCommandInputComponent,
        UiCommandListComponent,
        UiCommandItemComponent,
        UiCommandEmptyComponent,
        UiCommandGroupComponent,
    ],
    templateUrl: './command-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandPreviewComponent {}

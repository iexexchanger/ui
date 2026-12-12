import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiPopoverComponent,
    UiPopoverTriggerDirective,
    UiPopoverContentComponent,
    UiPopoverTitleComponent,
    UiPopoverDescriptionComponent,
} from '@ui/components/popover';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';

/**
 * The Popover preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-popover-preview',
    imports: [
        UiPopoverComponent,
        UiPopoverTriggerDirective,
        UiPopoverContentComponent,
        UiPopoverTitleComponent,
        UiPopoverDescriptionComponent,
        UiButtonComponent,
        UiInputDirective,
        UiLabelDirective,
    ],
    templateUrl: './popover-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PopoverPreviewComponent {}

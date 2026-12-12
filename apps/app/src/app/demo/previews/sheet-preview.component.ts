import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiSheetComponent,
    UiSheetContentComponent,
    UiSheetTriggerDirective,
    UiSheetCloseDirective,
    UiSheetHeaderComponent,
    UiSheetFooterComponent,
    UiSheetTitleComponent,
    UiSheetDescriptionComponent,
} from '@ui/components/sheet';

/**
 * Shows a standard Sheet with an editable field and a close action. The live preview and View
 * Code share the same template.
 */
@Component({
    selector: 'iex-sheet-preview',
    imports: [
        UiButtonComponent,
        UiInputDirective,
        UiLabelDirective,
        UiSheetComponent,
        UiSheetContentComponent,
        UiSheetTriggerDirective,
        UiSheetCloseDirective,
        UiSheetHeaderComponent,
        UiSheetFooterComponent,
        UiSheetTitleComponent,
        UiSheetDescriptionComponent,
    ],
    templateUrl: './sheet-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SheetPreviewComponent {}

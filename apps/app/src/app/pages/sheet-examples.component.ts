import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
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
import type { UiSheetSide } from '@ui/components/sheet';

/**
 * Shows Sheets on all four edges using the shared Drawer implementation. Each example owns its
 * state and accessible portal labels.
 */
@Component({
    selector: 'app-sheet-examples',
    imports: [
        UiButtonComponent,
        UiSheetComponent,
        UiSheetContentComponent,
        UiSheetTriggerDirective,
        UiSheetCloseDirective,
        UiSheetHeaderComponent,
        UiSheetFooterComponent,
        UiSheetTitleComponent,
        UiSheetDescriptionComponent,
    ],
    template: `
        <section id="sheet-examples" class="grid min-w-0 gap-4">
            <h3 class="font-medium">Sides</h3>
            <p class="text-sm text-muted-foreground">
                Open a sheet from any edge. Physical sides remain the same in RTL.
            </p>
            <div class="flex flex-wrap gap-2">
                @for (side of sides; track side) {
                    <ui-sheet>
                        <button uiButton uiSheetTrigger variant="outline">{{ side }}</button>
                        <ui-sheet-content [side]="side">
                            <ui-sheet-header>
                                <ui-sheet-title>{{ side }} sheet</ui-sheet-title>
                                <ui-sheet-description>
                                    Content stays accessible through the shared overlay and focus
                                    system.
                                </ui-sheet-description>
                            </ui-sheet-header>
                            <p class="px-6 text-sm">
                                Press Escape or use the close button to return.
                            </p>
                            <ui-sheet-footer>
                                <button uiButton uiSheetClose>Done</button>
                            </ui-sheet-footer>
                        </ui-sheet-content>
                    </ui-sheet>
                }
            </div>
        </section>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SheetExamplesComponent {
    protected readonly sides: readonly UiSheetSide[] = ['top', 'right', 'bottom', 'left'];
}

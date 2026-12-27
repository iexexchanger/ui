import { Directive, TemplateRef, inject } from '@angular/core';
import { UiPanelTarget } from '../../core/overlay/adaptive';
import { createUiPanel } from '../../core/overlay/create-panel';

/**
 * Creates the connected overlay in the template's injection context on first open. Keeping
 * the renderer and the projected rows in the same deferred view avoids an empty first frame.
 */
@Directive({
    selector: 'ng-template[uiSelectPanel]',
    exportAs: 'uiSelectPanel',
})
export class UiSelectPanelDirective {
    readonly template = inject<TemplateRef<unknown>>(TemplateRef);
    readonly layer = createUiPanel(inject(UiPanelTarget));
}

import { afterNextRender, ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';

/**
 * Composes three installed families without importing showcase code. A real select in
 * the dialog forces the browser to load the deferred panel after Angular hydrates.
 */
@Component({
    selector: 'consumer-root',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { '[attr.data-ready]': 'ready()' },
    imports: [
        UiButtonComponent,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogDescriptionComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <ui-dialog>
            <button uiButton uiDialogTrigger>Choose currency</button>
            <ui-dialog-content>
                <ui-dialog-title>Currency</ui-dialog-title>
                <ui-dialog-description>Choose a display currency.</ui-dialog-description>
                <ui-select name="currency">
                    <ui-select-trigger aria-label="Display currency">
                        <ui-select-value placeholder="Select currency" />
                    </ui-select-trigger>
                    <ui-select-content>
                        <ui-select-item value="USD">US dollar</ui-select-item>
                        <ui-select-item value="EUR">Euro</ui-select-item>
                    </ui-select-content>
                </ui-select>
            </ui-dialog-content>
        </ui-dialog>
    `,
})
export class ArchiveApp {
    protected readonly ready = signal(false);

    /**
     * Mark the first client render separately so browser assertions never interact
     * with the server document before Angular has attached event handlers.
     */
    constructor() {
        afterNextRender((): void => this.ready.set(true));
    }
}

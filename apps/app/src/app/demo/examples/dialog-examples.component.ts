import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogFooterComponent,
    UiDialogHeaderComponent,
    UiDialogScrollableComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Dialog examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-dialog-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiDialogComponent,
        UiButtonComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogHeaderComponent,
        UiDialogTitleComponent,
        UiDialogDescriptionComponent,
        UiDialogScrollableComponent,
        UiDialogFooterComponent,
        UiDialogCloseDirective,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Dialog"
            description="Open a dialog with scrollable content, then close it to return focus to the trigger."
            packageName="@ui/components/dialog"
        >
            <ui-dialog>
                <button uiButton uiDialogTrigger>Open dialog</button>
                <ui-dialog-content size="lg" scrollMode="content" stickyFooter>
                    <ui-dialog-header>
                        <ui-dialog-title>Direction settings</ui-dialog-title>
                        <ui-dialog-description>
                            Runtime focus and scroll-lock behavior can be checked here.
                        </ui-dialog-description>
                    </ui-dialog-header>
                    <ui-dialog-scrollable>
                        <div class="example-stack">
                            <p class="text-sm text-muted-foreground">
                                The dialog uses primitive composition and returns focus to the
                                trigger after closing.
                            </p>
                            <div class="example-muted-panel text-sm">Scrollable content slot</div>
                        </div>
                    </ui-dialog-scrollable>
                    <ui-dialog-footer>
                        <button uiButton variant="outline" uiDialogClose>Cancel</button>
                        <button uiButton uiDialogClose>Save</button>
                    </ui-dialog-footer>
                </ui-dialog-content>
            </ui-dialog>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogDetailedExamplesComponent {}

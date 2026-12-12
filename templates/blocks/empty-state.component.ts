import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiEmptyComponent,
    UiEmptyContentComponent,
    UiEmptyDescriptionComponent,
    UiEmptyHeaderComponent,
    UiEmptyTitleComponent,
} from '@ui/components/empty';

/**
 * Explains why the list is empty and offers an accessible way to recover. The application supplies
 * the title, description, and action.
 */
@Component({
    selector: 'iex-empty-state',
    imports: [
        UiButtonComponent,
        UiEmptyComponent,
        UiEmptyHeaderComponent,
        UiEmptyTitleComponent,
        UiEmptyDescriptionComponent,
        UiEmptyContentComponent,
    ],
    template: `
        <ui-empty class="rounded-lg border border-dashed border-border">
            <ui-empty-header>
                <ui-empty-title>
                    <h2>{{ heading() }}</h2>
                </ui-empty-title>
                <ui-empty-description>{{ description() }}</ui-empty-description>
            </ui-empty-header>
            <ui-empty-content>
                <button uiButton type="button" variant="outline" (click)="action.emit()">
                    {{ actionLabel() }}
                </button>
            </ui-empty-content>
        </ui-empty>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyStateComponent {
    readonly heading = input<string>($localize`:@@iex.block.empty:Ничего не найдено`);
    readonly description = input<string>(
        $localize`:@@iex.block.emptyHint:Попробуйте изменить фильтры.`,
    );
    readonly actionLabel = input<string>($localize`:@@iex.block.clear:Сбросить`);
    readonly action = output<void>();
}

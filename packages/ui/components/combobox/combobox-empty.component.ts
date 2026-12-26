import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { cn } from '../../utils';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';

/**
 * Displays empty results as a block with outer spacing. Native projection fallback supports custom
 * templates without reading the host's `textContent`, so the label survives subsequent view checks.
 */
@Component({
    selector: 'ui-combobox-empty',
    template: `
        <ng-content>{{ localizedText() }}</ng-content>
    `,
    host: {
        'data-slot': 'combobox-empty',
        role: 'status',
        '[style.display]': 'hasResults() ? "none" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxEmptyComponent {
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);
    protected readonly hasResults = computed(() =>
        this.combobox.hasVisibleItems?.() ?? this.combobox.getVisibleItems().length > 0,
    );
    readonly text = input($localize`:@@uiCombobox.empty:Ничего не найдено`);
    protected readonly localizedText = uiLabel(this.text, 'uiCombobox.empty', 'No results');
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('block px-4 py-6 text-center text-sm text-muted-foreground', this.className()),
    );
}

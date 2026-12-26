import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { X } from '@lucide/icons';
import { UiButtonComponent } from '../button';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';

/**
 * Standalone clear action for custom layouts. Respects the root's `readonly` and `disabled` states
 * and renders only when a value is selected. Projected content replaces the icon while preserving
 * the button's accessible name.
 */
@Component({
    selector: 'ui-combobox-clear',
    imports: [UiButtonComponent, UiControlGlyphComponent],
    template: `
        @if (combobox.hasSelection()) {
            <button
                uiButton
                type="button"
                variant="ghost"
                size="icon-xs"
                [class]="className()"
                [attr.aria-label]="localizedAriaLabel()"
                [disabled]="combobox.isDisabled() || (combobox.isReadonly?.() ?? false)"
                (click)="clear($event)"
            >
                <ng-content>
                    <svg [uiControlGlyph]="icon" />
                </ng-content>
            </button>
        }
    `,
    host: { 'data-slot': 'combobox-clear', '[attr.aria-label]': 'null' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxClearComponent {
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);
    protected readonly icon = X;
    readonly className = input('', { alias: 'class' });
    readonly ariaLabel = input($localize`:@@ui.combobox.clear:Очистить выбор`, { alias: 'aria-label' });
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.combobox.clear', 'Clear selection');

    /**
     * Clears the selection and query, then returns focus to an available trigger.
     */
    protected clear(event: MouseEvent): void {
        event.stopPropagation();
        this.combobox.clearSelection();
        this.combobox.clearSearch();
        this.combobox.focusTrigger();
    }
}

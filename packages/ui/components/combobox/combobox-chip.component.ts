import { injectUiText } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, ElementRef, booleanAttribute, computed, inject, input } from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { X } from '@lucide/icons';

import { cn } from '../../utils';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';

/**
 * Displays one selection in a multi-select field. Removing the chip keeps focus inside the control
 * without reopening the list. The remove button owns the accessible name and hides its icon from
 * screen readers.
 */
@Component({
    selector: 'ui-combobox-chip',
    imports: [UiControlGlyphComponent],
    template: `
        <span [class]="chipClass()">
            <span class="truncate">
                <ng-content />
            </span>

            @if (showRemove()) {
                <button
                    type="button"
                    [class]="removeButtonClass()"
                    [disabled]="combobox.isDisabled() || (combobox.isReadonly?.() ?? false)"
                    [attr.aria-label]="uiRemoveSelectedItemText()"
                    (click)="onRemoveClick($event)"
                >
                    <svg [uiControlGlyph]="closeIcon" class="size-3!" />
                </button>
            }
        </span>
    `,
    styles: [
        `
            :host {
                display: inline-flex;
                max-width: 100%;
            }
        `,
    ],
    host: {
        'data-slot': 'combobox-chip',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxChipComponent {
    private readonly translateUi = injectUiText();
    protected readonly uiRemoveSelectedItemText = computed(() => this.translateUi('ui.combobox.removeSelectedItem', $localize`:@@ui.combobox.removeSelectedItem:Удалить выбранный элемент`, 'Remove selected item'));
    /**
     * Shared combobox context.
     */
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * Icon for removing the selected chip.
     */
    protected readonly closeIcon = X;

    /**
     * Value to remove from the model on activation.
     */
    readonly value = input.required<string>();

    /**
     * Controls button visibility independently so read-only selections retain their labels.
     */
    readonly showRemove = input(true, { transform: booleanAttribute });

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Chip padding and height follow the surrounding control's density.
     */
    protected readonly chipClass = computed<string>(() => {
        return cn(
            'inline-flex h-[var(--ui-chip-height,26px)] max-w-full items-center gap-1 rounded-md bg-muted px-1.5 text-xs font-medium text-foreground',
            this.className(),
        );
    });

    /**
     * Gives the remove button its own hit area and visible focus indicator. Limit its height to the
     * chip so it fits compact XS and SM fields.
     */
    protected readonly removeButtonClass = computed<string>(() => {
        return cn(
            '-me-1 inline-flex size-[min(1.5rem,var(--ui-chip-height,26px))] items-center justify-center rounded-sm text-muted-foreground transition-colors',
            'hover:text-foreground',
            'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/20',
        );
    });

    /**
     * Removes only this value without activating the field container.
     *
     * @param event Click to stop before it bubbles to the container.
     */
    protected onRemoveClick(event: MouseEvent): void {
        event.preventDefault();
        event.stopPropagation();

        if (this.combobox.isDisabled() || this.combobox.isReadonly?.()) {
            return;
        }

        // Move focus back to the input before updating the model removes the button. This keeps Tab
        // in the form and prevents focus from falling back to the document body.
        if (this.hostElement.contains(this.hostElement.ownerDocument.activeElement)) {
            this.combobox.focusTrigger();
        }

        this.combobox.removeValue(this.value());
    }
}

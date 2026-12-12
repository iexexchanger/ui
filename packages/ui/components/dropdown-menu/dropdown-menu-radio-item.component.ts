import { UiIdGenerator } from '../../utils/id-generator';
import {
    type AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    viewChild,
    booleanAttribute,
    computed,
    inject,
    input,
    output,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import { Check } from '@lucide/icons';

import { getDropdownMenuItemText } from './dropdown-menu-keyboard';
import { dropdownMenuItemClass } from './dropdown-menu-item.styles';
import type { UiDropdownMenuItemVariant } from './dropdown-menu.types';
import { UI_DROPDOWN_MENU_CONTEXT } from './dropdown-menu.tokens';
import { UiDropdownMenuRadioGroupComponent } from './dropdown-menu-radio-group.component';

/**
 * Selects one value within a group of menu items.
 */
@Component({
    selector: 'ui-dropdown-menu-radio-item',
    imports: [UiIconComponent],
    template: `
        <button
            #button
            [id]="itemId"
            [attr.aria-disabled]="disabled() ? 'true' : null"
            [attr.data-inset]="inset() ? '' : null"
            [attr.data-variant]="variant()"
            type="button"
            role="menuitemradio"
            [disabled]="disabled()"
            [attr.aria-checked]="isChecked() ? 'true' : 'false'"
            [attr.tabindex]="menu.isItemHighlighted(itemId) ? '0' : '-1'"
            [attr.data-highlighted]="menu.isItemHighlighted(itemId) ? 'true' : null"
            [attr.data-disabled]="disabled() ? 'true' : null"
            [class]="buttonClass()"
            (click)="selectSelf()"
            (focus)="onFocus()"
            (pointermove)="onPointerMove($event)"
        >
            <span class="absolute end-2 flex size-4 items-center justify-center">
                @if (isChecked()) {
                    <ui-icon [icon]="checkIcon" class="text-xs" />
                }
            </span>

            <ng-content />
        </button>
    `,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'dropdown-menu-radio-item',
        '[style.display]': 'hidden() ? "none" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuRadioItemComponent implements AfterViewInit, OnDestroy {
    /**
     * Counter for fallback menu item IDs.
     */

    /**
     * Menu context.
     */
    protected readonly menu = inject(UI_DROPDOWN_MENU_CONTEXT);

    /**
     * Single-selection group.
     */
    private readonly radioGroup = inject(UiDropdownMenuRadioGroupComponent);

    /**
     * Icon marking the group's selected value.
     */
    protected readonly checkIcon = Check;

    /**
     * Value assigned to the group on selection.
     */
    readonly value = input.required<string>();

    /**
     * Prevents selection and excludes the item from arrow key navigation.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Color for a standard or destructive action.
     */
    readonly variant = input<UiDropdownMenuItemVariant>('default');

    /**
     * Aligns the label with items that have leading icons.
     */
    readonly inset = input(false, { transform: booleanAttribute });

    /**
     * Hides the item and removes it from keyboard navigation.
     */
    readonly hidden = input(false, { transform: booleanAttribute });

    /**
     * Closes the entire menu tree on selection. Checkbox items keep it open by default.
     */
    readonly closeOnClick = input(false, { transform: booleanAttribute });

    /**
     * Typeahead label. Defaults to the item text excluding keyboard shortcuts.
     */
    readonly textValue = input<string | null>(null);

    /**
     * Cancelable event before selection. `preventDefault` blocks both the change and dismissal.
     */
    readonly selectEvent = output<Event>();

    /**
     * Emits the selected value to the application.
     */
    readonly selected = output<string>();

    /**
     * Button reference.
     */
    private readonly buttonRef = viewChild.required<ElementRef<HTMLButtonElement>>('button');

    /**
     * Unique item ID for highlighting and registration.
     */
    protected readonly itemId = inject(UiIdGenerator).getId('ui-dropdown-menu-radio-item-');

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Shared button and state styles.
     */
    protected readonly buttonClass = computed<string>(() => {
        return dropdownMenuItemClass({
            variant: this.variant(),
            inset: this.inset(),
            indicator: true,
            className: this.className(),
        });
    });

    /**
     * Registers the mounted button, availability, and actions at this menu level.
     */
    public ngAfterViewInit(): void {
        const element = this.buttonRef().nativeElement;
        this.menu.registerItem({
            id: this.itemId,
            element,
            disabled: () => this.disabled() || this.hidden(),
            focus: () => element.focus({ preventScroll: true }),
            textValue: () => getDropdownMenuItemText(element, this.textValue()),
            select: () => this.selectSelf(),
        });
    }

    /**
     * Removes the item from navigation when the view is destroyed.
     */
    public ngOnDestroy(): void {
        this.menu.unregisterItem(this.itemId);
    }

    /**
     * Checks whether this item matches the current group value.
     */
    protected isChecked(): boolean {
        return this.radioGroup.getValue() === this.value();
    }

    /**
     * Highlights the item on mouse movement while accounting for travel toward a submenu.
     */
    protected onPointerMove(event: PointerEvent): void {
        if (this.disabled() || this.hidden()) {
            return;
        }

        this.menu.highlightFromPointer(this.itemId, event);
    }

    /**
     * Keeps highlighting in sync with actual button focus.
     */
    protected onFocus(): void {
        if (this.hidden()) {
            return;
        }

        this.menu.setHighlightedItem(this.itemId);
    }

    /**
     * Selects the group value and applies the dismissal policy.
     */
    protected selectSelf(): void {
        if (this.disabled() || this.hidden()) {
            return;
        }

        const event = new Event('select', { cancelable: true });
        this.selectEvent.emit(event);
        if (event.defaultPrevented) {
            return;
        }
        this.radioGroup.setValue(this.value());
        this.selected.emit(this.value());
        if (this.closeOnClick()) {
            this.menu.closeMenu({ restoreFocus: true, closeParents: true });
        }
    }
}

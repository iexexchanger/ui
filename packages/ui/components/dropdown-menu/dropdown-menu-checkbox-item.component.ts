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
    linkedSignal,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import { Check, Minus } from '@lucide/icons';

import { getDropdownMenuItemText } from './dropdown-menu-keyboard';
import { dropdownMenuItemClass } from './dropdown-menu-item.styles';
import type { UiDropdownMenuItemVariant } from './dropdown-menu.types';
import { UI_DROPDOWN_MENU_CONTEXT } from './dropdown-menu.tokens';

/**
 * Toggles an independent menu option without requiring dismissal.
 */
@Component({
    selector: 'ui-dropdown-menu-checkbox-item',
    imports: [UiIconComponent],
    template: `
        <button
            #button
            [id]="itemId"
            [attr.aria-disabled]="disabled() ? 'true' : null"
            [attr.data-inset]="inset() ? '' : null"
            [attr.data-variant]="variant()"
            type="button"
            role="menuitemcheckbox"
            [disabled]="disabled()"
            [attr.aria-checked]="indeterminate() ? 'mixed' : resolvedChecked() ? 'true' : 'false'"
            [attr.tabindex]="menu.isItemHighlighted(itemId) ? '0' : '-1'"
            [attr.data-highlighted]="menu.isItemHighlighted(itemId) ? 'true' : null"
            [attr.data-disabled]="disabled() ? 'true' : null"
            [class]="buttonClass()"
            (click)="toggle()"
            (focus)="onFocus()"
            (pointermove)="onPointerMove($event)"
        >
            <span class="absolute end-2 flex size-4 items-center justify-center">
                @if (resolvedChecked() || indeterminate()) {
                    <ui-icon [icon]="indeterminate() ? minusIcon : checkIcon" class="text-xs" />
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
        'data-slot': 'dropdown-menu-checkbox-item',
        '[style.display]': 'hidden() ? "none" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuCheckboxItemComponent implements AfterViewInit, OnDestroy {
    /**
     * Counter for fallback menu item IDs.
     */

    /**
     * Menu context.
     */
    protected readonly menu = inject(UI_DROPDOWN_MENU_CONTEXT);

    /**
     * Icons for checked and mixed states.
     */
    protected readonly checkIcon = Check;
    protected readonly minusIcon = Minus;

    /**
     * Externally supplied checkbox value.
     */
    readonly checked = input(false, { transform: booleanAttribute });

    /**
     * Displays a distinct indicator and `aria-checked="mixed"` for the mixed state.
     */
    readonly indeterminate = input(false, { transform: booleanAttribute });
    protected readonly resolvedChecked = linkedSignal(() => this.checked());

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
     * Emits the new boolean value.
     */
    readonly checkedChange = output<boolean>();

    /**
     * Button reference.
     */
    private readonly buttonRef = viewChild.required<ElementRef<HTMLButtonElement>>('button');

    /**
     * Unique item ID for highlighting and registration.
     */
    protected readonly itemId = inject(UiIdGenerator).getId('ui-dropdown-menu-checkbox-item-');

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
            select: () => this.toggle(),
        });
    }

    /**
     * Removes the item from navigation when the view is destroyed.
     */
    public ngOnDestroy(): void {
        this.menu.unregisterItem(this.itemId);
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
     * Toggles the option and closes the menu only when `closeOnClick` is enabled.
     */
    protected toggle(): void {
        if (this.disabled() || this.hidden()) {
            return;
        }

        const event = new Event('select', { cancelable: true });
        this.selectEvent.emit(event);
        if (event.defaultPrevented) {
            return;
        }
        const checked = this.indeterminate() || !this.resolvedChecked();
        this.resolvedChecked.set(checked);
        this.checkedChange.emit(checked);
        if (this.closeOnClick()) {
            this.menu.closeMenu({ restoreFocus: true, closeParents: true });
        }
    }
}

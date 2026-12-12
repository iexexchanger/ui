import { UiIdGenerator } from '../../utils/id-generator';
import { NgTemplateOutlet } from '@angular/common';
import type { OnDestroy } from '@angular/core';
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    ElementRef,
    inject,
    input,
    output,
    viewChild,
} from '@angular/core';

import { getDropdownMenuItemText } from './dropdown-menu-keyboard';
import { dropdownMenuItemClass } from './dropdown-menu-item.styles';
import type { UiDropdownMenuItemVariant } from './dropdown-menu.types';
import { UI_DROPDOWN_MENU_CONTEXT } from './dropdown-menu.tokens';

/**
 * Runs the selected menu item's action.
 */
@Component({
    selector: 'ui-dropdown-menu-item',
    imports: [NgTemplateOutlet],
    template: `
        <ng-template #content><ng-content /></ng-template>
        @if (href() !== null) {
            <a
                #button
                [id]="itemId"
                role="menuitem"
                [attr.aria-disabled]="disabled() ? 'true' : null"
                [attr.tabindex]="menu.isItemHighlighted(itemId) ? '0' : '-1'"
                [attr.data-highlighted]="menu.isItemHighlighted(itemId) ? 'true' : null"
                [attr.data-disabled]="disabled() ? '' : null"
                [attr.data-inset]="inset() ? '' : null"
                [attr.data-variant]="variant()"
                [class]="buttonClass()"
                (click)="selectSelf($event)"
                (focus)="onFocus()"
                (pointermove)="onPointerMove($event)"
                [attr.href]="disabled() ? null : href()"
                [attr.target]="target()"
                [attr.rel]="rel()"
            >
                <ng-container [ngTemplateOutlet]="content" />
            </a>
        } @else {
            <button
                #button
                [id]="itemId"
                role="menuitem"
                [attr.aria-disabled]="disabled() ? 'true' : null"
                [attr.tabindex]="menu.isItemHighlighted(itemId) ? '0' : '-1'"
                [attr.data-highlighted]="menu.isItemHighlighted(itemId) ? 'true' : null"
                [attr.data-disabled]="disabled() ? '' : null"
                [attr.data-inset]="inset() ? '' : null"
                [attr.data-variant]="variant()"
                [class]="buttonClass()"
                (click)="selectSelf($event)"
                (focus)="onFocus()"
                (pointermove)="onPointerMove($event)"
                type="button"
                [disabled]="disabled()"
            >
                <ng-container [ngTemplateOutlet]="content" />
            </button>
        }
    `,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'dropdown-menu-item',
        '[style.display]': 'hidden() ? "none" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuItemComponent implements OnDestroy {
    /**
     * Counter for fallback menu item IDs.
     */

    /**
     * Menu context.
     */
    protected readonly menu = inject(UI_DROPDOWN_MENU_CONTEXT);

    /**
     * Prevents selection and excludes the item from arrow key navigation.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Color for a standard or destructive action.
     */
    readonly variant = input<UiDropdownMenuItemVariant>('default');

    /**
     * A URL renders a native link that supports opening in a new tab. Without a URL, the item
     * renders a button. Neither requires a nested interactive element.
     */
    readonly href = input<string | null>(null);
    readonly target = input<string | null>(null);
    readonly rel = input<string | null>(null);

    /**
     * Adds padding to align the item with adjacent icons.
     */
    readonly inset = input(false, { transform: booleanAttribute });

    /**
     * Hides the item and removes it from keyboard navigation.
     */
    readonly hidden = input(false, { transform: booleanAttribute });

    /**
     * Closes the entire menu tree on selection. Checkbox items keep it open by default.
     */
    readonly closeOnClick = input(true, { transform: booleanAttribute });

    /**
     * Typeahead label. Defaults to the item text excluding keyboard shortcuts.
     */
    readonly textValue = input<string | null>(null);

    /**
     * Cancelable event before selection. `preventDefault` blocks both the change and dismissal.
     */
    readonly selectEvent = output<Event>();

    /**
     * Notifies the application after an accepted selection.
     */
    readonly selected = output<void>();

    /**
     * Button reference.
     */
    private readonly buttonRef = viewChild<ElementRef<HTMLElement>>('button');

    /**
     * Unique item ID for highlighting and registration.
     */
    protected readonly itemId = inject(UiIdGenerator).getId('ui-dropdown-menu-item-');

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
            indicator: false,
            className: this.className(),
        });
    });

    /**
     * Registers the mounted button, availability, and actions at this menu level.
     */
    constructor() {
        effect((onCleanup) => {
            const element = this.buttonRef()?.nativeElement;
            if (!element) {
                return;
            }
            this.menu.registerItem({
                id: this.itemId,
                element,
                disabled: () => this.disabled() || this.hidden(),
                focus: () => element.focus({ preventScroll: true }),
                textValue: () => getDropdownMenuItemText(element, this.textValue()),
                select: () => element.click(),
            });
            onCleanup(() => this.menu.unregisterItem(this.itemId));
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
     * Runs the action if the item is available and selection was not canceled.
     */
    public selectSelf(click?: MouseEvent): void {
        if (this.disabled() || this.hidden()) {
            return;
        }

        if (click?.defaultPrevented) {
            return;
        }
        const event = new Event('select', { cancelable: true });
        this.selectEvent.emit(event);
        if (event.defaultPrevented) {
            click?.preventDefault();
            return;
        }
        this.selected.emit();
        if (this.closeOnClick()) {
            this.menu.closeMenu({ restoreFocus: true, closeParents: true });
        }
    }
}

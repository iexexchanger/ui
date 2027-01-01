import { UiPanelTarget } from '../../core/overlay/adaptive';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    input,
    booleanAttribute,
    viewChild,
} from '@angular/core';
import type { AfterViewInit, ElementRef, OnDestroy } from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import { ChevronRight } from '@lucide/icons';
import { UiDropdownMenuSubComponent } from './dropdown-menu-sub.component';
import { dropdownMenuItemClass } from './dropdown-menu-item.styles';
import type { UiDropdownMenuItemVariant } from './dropdown-menu.types';

/**
 * Opens a nested branch on hover, activation, or a horizontal arrow key.
 *
 * A short delay prevents accidental opening as the pointer crosses the item. On pointer exit,
 * the parent tracks movement toward the child panel. The local reading direction determines both
 * the arrow orientation and the key that opens the submenu.
 */
@Component({
    selector: 'ui-dropdown-menu-sub-trigger',
    imports: [UiIconComponent],
    template: `
        <button
            #button
            type="button"
            role="menuitem"
            [attr.aria-haspopup]="target.dialogId() ? 'dialog' : 'menu'"
            [id]="itemId"
            [disabled]="disabled()"
            [attr.aria-disabled]="disabled() ? 'true' : null"
            [attr.aria-expanded]="sub.isOpen() ? 'true' : 'false'"
            [attr.aria-controls]="sub.isOpen() ? target.dialogId() ?? sub.getContentId() : null"
            [attr.tabindex]="parent.isItemHighlighted(itemId) ? 0 : -1"
            [attr.data-highlighted]="parent.isItemHighlighted(itemId) ? 'true' : null"
            [attr.data-disabled]="disabled() ? '' : null"
            [attr.data-state]="sub.isOpen() ? 'open' : 'closed'"
            [attr.data-inset]="inset() ? '' : null"
            [class]="buttonClass()"
            (click)="openFromKeyboard()"
            (focus)="parent.setHighlightedItem(itemId)"
            (pointermove)="onPointerMove($event)"
            (pointerleave)="onPointerLeave($event)"
            (keydown)="onKeydown($event)"
        >
            <ng-content />
            <ui-icon [icon]="chevron" aria-hidden="true" class="ms-auto [&:dir(rtl)]:rotate-180" />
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
        'data-slot': 'dropdown-menu-sub-trigger',
        '[style.display]': 'hidden() ? "none" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuSubTriggerComponent implements AfterViewInit, OnDestroy {
    protected readonly target = inject(UiPanelTarget);
    protected readonly sub = inject(UiDropdownMenuSubComponent);
    protected readonly parent = this.sub.getParentMenuContext();
    private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
    protected readonly itemId = inject(UiIdGenerator).getId('ui-dropdown-menu-sub-trigger-');
    protected readonly chevron = ChevronRight;
    private openTimer: ReturnType<typeof setTimeout> | null = null;

    /**
     * Disabled or hidden triggers cannot open the branch through any interaction.
     */
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly hidden = input(false, { transform: booleanAttribute });
    readonly inset = input(false, { transform: booleanAttribute });
    readonly variant = input<UiDropdownMenuItemVariant>('default');
    readonly className = input<string>('', { alias: 'class' });
    protected readonly buttonClass = computed(() =>
        dropdownMenuItemClass({
            variant: this.variant(),
            inset: this.inset(),
            className: this.className(),
        }),
    );

    /**
     * Cancels pending opening when the parent closes or the trigger becomes disabled.
     */
    constructor() {
        effect(() => {
            if (!this.parent.isOpen() || this.disabled() || this.hidden()) {
                this.cancelOpen();
                this.sub.closeMenu({ restoreFocus: false });
            }
        });
    }

    /**
     * Registers one element as both a parent menu item and the child branch anchor.
     */
    ngAfterViewInit(): void {
        const element = this.button().nativeElement;
        this.sub.registerSubTrigger(element);
        this.parent.registerItem({
            id: this.itemId,
            element,
            disabled: () => this.disabled() || this.hidden(),
            focus: () => element.focus({ preventScroll: true }),
            select: () => this.openFromKeyboard(),
        });
    }

    /**
     * Clears the timer and both element registrations on view destruction.
     */
    ngOnDestroy(): void {
        this.cancelOpen();
        this.sub.unregisterSubTrigger(this.button().nativeElement);
        this.parent.unregisterItem(this.itemId);
    }

    /**
     * Moves focus to the first item on explicit activation, even if the branch is already open.
     */
    protected openFromKeyboard(): void {
        if (this.disabled() || this.hidden()) {
            return;
        }
        this.cancelOpen();
        this.parent.setHighlightedItem(this.itemId);
        this.sub.openMenu({ focus: 'first' });
    }

    /**
     * Opens the submenu only after sustained mouse hover.
     */
    protected onPointerMove(event: PointerEvent): void {
        if (event.pointerType !== 'mouse' || this.disabled() || this.hidden()) {
            return;
        }
        this.parent.highlightFromPointer(this.itemId, event);
        if (
            !this.parent.isItemHighlighted(this.itemId) ||
            this.sub.isOpen() ||
            this.openTimer !== null
        ) {
            return;
        }
        this.openTimer = setTimeout(() => {
            this.openTimer = null;
            if (this.parent.isItemHighlighted(this.itemId) && !this.disabled() && !this.hidden()) {
                this.sub.openMenu({ focus: 'none' });
            }
        }, 100);
    }

    /**
     * Cancels accidental opening and permits diagonal travel into a visible branch.
     */
    protected onPointerLeave(event: PointerEvent): void {
        this.cancelOpen();
        if (this.sub.isOpen()) {
            this.parent.beginPointerTransit(event);
        }
    }

    /**
     * Handles the opening arrow key. The button handles Enter and Space. Preventing the event
     * keeps the panel keyboard handler from handling it twice.
     */
    protected onKeydown(event: KeyboardEvent): void {
        const element = this.button().nativeElement;
        const rtl =
            element.ownerDocument.defaultView?.getComputedStyle(element).direction === 'rtl';
        if (!event.defaultPrevented && event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
            event.preventDefault();
            event.stopPropagation();
            this.openFromKeyboard();
        }
    }

    /**
     * Clears the single opening timer so the next interaction can proceed.
     */
    private cancelOpen(): void {
        if (this.openTimer !== null) {
            clearTimeout(this.openTimer);
            this.openTimer = null;
        }
    }
}

import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    ViewChild,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import { ChevronDown } from '@lucide/icons';

import { cn } from '../../utils';
import { UiNavigationMenuComponent } from './navigation-menu.component';
import { UiNavigationMenuItemComponent } from './navigation-menu-item.component';

/**
 * Opens a submenu and moves keyboard focus into its panel. Horizontal triggers share
 * the toolbar's link spacing. Vertical triggers point toward the panel in LTR and RTL.
 */
@Component({
    selector: 'ui-navigation-menu-trigger',
    imports: [UiIconComponent],
    template: `
        <button
            #button
            [id]="root.getTriggerId(item.value())"
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            [disabled]="item.disabled()"
            [attr.data-state]="state()"
            [attr.data-active]="visualActive() ? 'true' : null"
            [attr.data-disabled]="item.disabled() ? 'true' : null"
            [attr.aria-expanded]="root.isActive(item.value()) ? 'true' : 'false'"
            [attr.aria-controls]="item.getContentId()"
            [attr.tabindex]="root.getItemTabIndex(item.value())"
            [class]="buttonClass()"
            (pointerenter)="onPointerEnter($event)"
            (pointerleave)="root.cancelPendingOpen()"
            (focus)="onFocus()"
            (click)="onClick()"
            (keydown)="onKeydown($event)"
        >
            <span
                class="inline-flex min-w-0 items-center"
                [class]="
                    vertical() ? 'gap-1.5' : 'gap-[var(--ui-navigation-menu-chevron-gap,0.375rem)]'
                "
                [class.w-full]="vertical()"
                [class.justify-between]="vertical()"
            >
                <span class="min-w-0 truncate">
                    <ng-content />
                </span>

                @if (showChevron()) {
                    <ui-icon
                        [icon]="chevronDownIcon"
                        class="shrink-0 opacity-70 transition-transform duration-200 motion-reduce:transition-none"
                        [class]="
                            vertical()
                                ? 'text-[0.75em]'
                                : 'text-[length:var(--ui-navigation-menu-chevron-size,0.75em)]'
                        "
                        [class.rotate-180]="!vertical() && root.isActive(item.value())"
                        [class.-rotate-90]="vertical()"
                        [class.rtl:rotate-90]="vertical()"
                        aria-hidden="true"
                    />
                }
            </span>
        </button>
    `,
    styles: [
        `
            :host {
                display: flex;
                min-width: 0;
                font-size: inherit;
            }
        `,
    ],
    host: {
        'data-slot': 'navigation-menu-trigger',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiNavigationMenuTriggerComponent implements AfterViewInit, OnDestroy {
    /**
     * Decorative arrow indicating the opening direction.
     */
    protected readonly chevronDownIcon = ChevronDown;

    /**
     * The parent navigation menu.
     */
    protected readonly root = inject(UiNavigationMenuComponent);

    /**
     * Positions the text and arrow for the list orientation.
     */
    protected readonly vertical = computed(() => this.root.orientation() === 'vertical');

    /**
     * The item that owns the trigger and panel.
     */
    protected readonly item = inject(UiNavigationMenuItemComponent);

    /**
     * Native button that receives keyboard focus.
     */
    @ViewChild('button', { static: true })
    private readonly buttonRef!: ElementRef<HTMLButtonElement>;

    /**
     * Additional classes supplied to the component.
     */
    readonly className = input<string | null>(null, {
        alias: 'class',
    });

    /**
     * Active state supplied by the caller.
     */
    readonly active = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Shows the built-in decorative arrow.
     */
    readonly showChevron = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Exposes the trigger state to CSS and automated tests.
     */
    protected readonly state = computed<'open' | 'closed'>(() => {
        return this.root.isActive(this.item.value()) ? 'open' : 'closed';
    });

    /**
     * Effective active state for styling.
     */
    protected readonly visualActive = computed<boolean>(() => {
        return (
            this.root.isActive(this.item.value()) ||
            this.item.hasActiveRouteDescendant() ||
            this.active()
        );
    });

    /**
     * Aligns a horizontal trigger with its neighboring links. Vertical menus keep a
     * full-width target so the user can open a panel from anywhere on the row.
     */
    protected readonly buttonClass = computed<string>(() => {
        return cn(
            /**
             * Inherit the header font size to keep buttons and plain links visually consistent.
             */
            'group inline-flex min-w-0 max-w-full items-center rounded-lg',
            this.vertical()
                ? 'h-9 w-full justify-start px-3'
                : 'min-h-[var(--ui-navigation-menu-item-height,2.25rem)] justify-center px-[var(--ui-navigation-menu-item-padding,0.5rem)]',
            'text-[inherit] font-medium leading-5',
            'transition-[background-color,color,transform] duration-200 motion-reduce:transition-none',
            'bg-transparent text-[var(--ui-navigation-menu-resolved-foreground)]',
            'hover:bg-[var(--ui-navigation-menu-resolved-accent)] hover:text-[var(--ui-navigation-menu-resolved-accent-foreground)]',
            'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--ui-navigation-menu-resolved-ring)]',
            'focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ui-navigation-menu-resolved-background)]',
            'disabled:pointer-events-none disabled:opacity-50',
            this.visualActive() && [
                'bg-[var(--ui-navigation-menu-resolved-accent)]',
                'text-[var(--ui-navigation-menu-resolved-accent-foreground)]',
            ],
            this.className(),
        );
    });

    /** Registers the button after the view initializes. */
    public ngAfterViewInit(): void {
        this.item.registerTriggerElement(this.buttonRef.nativeElement);
        this.item.registerFocusCallback(() => {
            this.buttonRef.nativeElement.focus();
        });
    }

    /** Releases references to the button on destruction. */
    public ngOnDestroy(): void {
        this.item.unregisterTriggerElement(this.buttonRef.nativeElement);
        this.item.unregisterFocusCallback();
    }

    /**
     * Opens the panel once the mouse has hovered long enough.
     */
    protected onPointerEnter(event: PointerEvent): void {
        this.root.handleTriggerPointerEnter(this.item.value(), event.pointerType);
    }

    /**
     * Toggles the panel on click or tap.
     */
    protected onClick(): void {
        this.root.handleTriggerClick(this.item.value());
    }

    /**
     * Makes this button the only top-level tab stop.
     */
    protected onFocus(): void {
        this.root.setFocusedItem(this.item.value());
    }

    /**
     * Handles panel opening and movement between neighboring items. Leaves keys with the IME
     * during composition, including in browsers that signal it only through legacy `keyCode` 229.
     *
     * @param event Native keyboard event.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey
        ) {
            return;
        }
        const orientation = this.root.orientation();

        switch (event.key) {
            case 'ArrowRight':
                if (orientation === 'horizontal') {
                    event.preventDefault();
                    this.root.focusRelativeItem(
                        this.item.value(),
                        this.root.isRtl() ? 'prev' : 'next',
                    );
                } else if (!this.root.isRtl()) {
                    event.preventDefault();
                    this.root.openAndFocusContent(this.item.value());
                }

                return;

            case 'ArrowLeft':
                if (orientation === 'horizontal') {
                    event.preventDefault();
                    this.root.focusRelativeItem(
                        this.item.value(),
                        this.root.isRtl() ? 'next' : 'prev',
                    );
                } else if (this.root.isRtl()) {
                    event.preventDefault();
                    this.root.openAndFocusContent(this.item.value());
                }

                return;

            case 'ArrowDown':
                if (orientation === 'vertical') {
                    event.preventDefault();
                    this.root.focusRelativeItem(this.item.value(), 'next');

                    return;
                }

                event.preventDefault();
                this.root.openAndFocusContent(this.item.value());

                return;

            case 'ArrowUp':
                if (orientation === 'vertical') {
                    event.preventDefault();
                    this.root.focusRelativeItem(this.item.value(), 'prev');
                } else {
                    event.preventDefault();
                    this.root.openAndFocusContent(this.item.value(), 'last');
                }

                return;

            case 'Home':
                event.preventDefault();
                this.root.focusRelativeItem(this.item.value(), 'first');

                return;

            case 'End':
                event.preventDefault();
                this.root.focusRelativeItem(this.item.value(), 'last');

                return;

            case 'Enter':
            case ' ':
                event.preventDefault();
                this.root.openAndFocusContent(this.item.value());

                return;

            case 'Escape':
                // The root dismisses an open panel. Once closed, leave the key
                // available to an enclosing dialog or other container.
                this.root.cancelPendingOpen();
                return;

            default:
                return;
        }
    }
}

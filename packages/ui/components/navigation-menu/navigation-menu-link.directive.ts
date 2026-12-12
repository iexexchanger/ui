import { UiIdGenerator } from '../../utils/id-generator';
import {
    Directive,
    ElementRef,
    booleanAttribute,
    computed,
    inject,
    input,
    signal,
    type Signal,
} from '@angular/core';
import type { AfterViewInit, DoCheck, OnDestroy } from '@angular/core';
import {
    Router,
    RouterLink,
    isActive,
    type IsActiveMatchOptions,
    type UrlTree,
} from '@angular/router';

import { cn } from '../../utils';
import { UiNavigationMenuComponent } from './navigation-menu.component';
import { UiNavigationMenuItemComponent } from './navigation-menu-item.component';

/** Visual style of a navigation link. */
export type UiNavigationMenuLinkVariant = 'inline' | 'card';

/**
 * A top-level link or action inside a dropdown panel. Route state follows `RouterLink`. A natively
 * disabled button drops out of keyboard navigation just like a disabled item.
 *
 * Use for top-level links without submenus, cards on the second or third level, and menu buttons.
 *
 * This directive centralizes transitions. The `isActive(...)` function from `@angular/router`
 * tracks the current route. `text-[inherit]` keeps top-level links and expansion triggers at the
 * same font size.
 */
@Directive({
    selector: 'a[uiNavigationMenuLink], button[uiNavigationMenuLink]',
    host: {
        role: 'menuitem',
        '[attr.aria-current]': 'isCurrentPage() ? "page" : null',
        '[class]': 'hostClass()',
        '[attr.data-active]': 'visualActive() ? "true" : null',
        '[attr.data-variant]': 'variant()',
        '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
        '[attr.tabindex]': 'resolvedTabIndex()',
        '(click)': 'onClick($event)',
        '(pointerenter)': 'onPointerEnter($event)',
        '(focus)': 'onFocus()',
        '(keydown)': 'onKeydown($event)',
    },
})
export class UiNavigationMenuLinkDirective implements AfterViewInit, DoCheck, OnDestroy {
    /**
     * Counter for generated IDs.
     */

    /**
     * Optional application router.
     */
    private readonly router = inject(Router, {
        optional: true,
    });

    /**
     * `RouterLink` attached to the same element.
     */
    private readonly routerLink = inject(RouterLink, {
        optional: true,
        self: true,
    });

    /**
     * Native link or button element.
     */
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * Parent menu that manages top-level navigation.
     */
    private readonly root = inject(UiNavigationMenuComponent, {
        optional: true,
    });

    /**
     * Parent navigation item.
     */
    private readonly parentItem = inject(UiNavigationMenuItemComponent, {
        optional: true,
    });

    /**
     * Whether the link directly controls its item.
     */
    private readonly isTopLevelLink = signal(false);

    /**
     * Mirrors the native button state without taking over its `disabled` binding.
     */
    private readonly nativeDisabled = signal(false);

    /**
     * Unique identifier.
     */
    private readonly linkId = inject(UiIdGenerator).getId('ui-navigation-menu-link-');

    /**
     * Active state supplied by the caller.
     */
    readonly active = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Visual style for a navigation row or a card inside the panel.
     */
    readonly variant = input<UiNavigationMenuLinkVariant>('inline');

    /**
     * Whether to track `routerLink` automatically.
     */
    readonly autoRouteActive = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Requires an exact route match instead of a prefix match.
     */
    readonly exact = input(false, {
        transform: booleanAttribute,
    });

    /** Snapshot of the public `urlTree` after Angular applies the `RouterLink` inputs. */
    private readonly routeUrl = signal<UrlTree | null>(null);

    /**
     * Creates one computed predicate for the current URL and match mode. Angular Router tracks
     * route changes without extra subscriptions.
     */
    private readonly routeMatcher = computed<Signal<boolean> | null>(() => {
        const url = this.routeUrl();
        return this.router && url && this.autoRouteActive()
            ? isActive(url, this.router, this.createMatchOptions(this.exact()))
            : null;
    });

    /** Checks activity against the current URL after input initialization. */
    private readonly routeActive = computed(() => this.routeMatcher()?.() ?? false);

    /**
     * Effective active state for styling.
     */
    protected readonly visualActive = computed<boolean>(() => {
        return this.active() || this.routeActive();
    });

    /**
     * Marks the current page only on a navigation control.
     *
     * An active disclosure button can represent a selected branch or contain the current page
     * among its descendants. The button itself does not represent a page. A button with its own
     * `RouterLink` retains link semantics.
     */
    protected readonly isCurrentPage = computed<boolean>(() => {
        return this.visualActive() && (this.element.localName === 'a' || this.routerLink !== null);
    });

    /**
     * An item can block any of its links independently of the button's disabled state.
     */
    protected readonly isDisabled = computed<boolean>(() => {
        return this.nativeDisabled() || (this.parentItem?.disabled() ?? false);
    });

    /**
     * Only the current top-level item participates in the tab order.
     */
    protected readonly resolvedTabIndex = computed<string | null>(() => {
        if (this.isDisabled()) {
            return '-1';
        }

        if (!this.isTopLevelLink() || !this.root || !this.parentItem) {
            return this.root ? '-1' : null;
        }

        return this.root.getItemTabIndex(this.parentItem.value());
    });

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Computes link styles from the variant and active state.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            /**
             * Share color and transform transitions across navigation links. Avoid
             * `transition-all` so unrelated properties do not animate.
             */
            'outline-hidden',
            'transition-[background-color,color,border-color,transform] duration-200 motion-reduce:transition-none',

            /**
             * Top-level link without a nested panel.
             */
            this.variant() === 'inline' && [
                'inline-flex min-h-9 min-w-0 items-center gap-2.5 rounded-lg px-2 py-2',
                'text-[inherit] font-medium leading-5',
                this.root && (!this.isTopLevelLink() || this.root.orientation() === 'vertical')
                    ? 'w-full justify-start px-3 text-start'
                    : 'justify-center',
                'aria-disabled:opacity-50 disabled:opacity-50',
                'text-[var(--ui-navigation-menu-resolved-foreground)]',
                'hover:bg-[var(--ui-navigation-menu-resolved-accent)] hover:text-[var(--ui-navigation-menu-resolved-accent-foreground)]',
                'focus-visible:ring-2 focus-visible:ring-[var(--ui-navigation-menu-resolved-ring)]',
                'focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ui-navigation-menu-resolved-background)]',
                'data-[active=true]:bg-[var(--ui-navigation-menu-resolved-accent)]',
                'data-[active=true]:text-[var(--ui-navigation-menu-resolved-accent-foreground)]',
            ],

            /**
             * Card inside a multilevel panel.
             */
            this.variant() === 'card' && [
                'block w-full rounded-lg border border-transparent bg-background/35 p-3 text-start text-sm',
                'text-foreground hover:border-border hover:bg-accent/70 hover:text-accent-foreground',
                'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                'data-[active=true]:border-border data-[active=true]:bg-accent data-[active=true]:text-accent-foreground',
            ],

            /**
             * Apply active styles even without attribute selectors.
             */
            this.visualActive() &&
                this.variant() === 'inline' && [
                    'border-[var(--ui-navigation-menu-resolved-border)]',
                    'bg-[var(--ui-navigation-menu-resolved-accent)]',
                    'text-[var(--ui-navigation-menu-resolved-accent-foreground)]',
                ],
            this.visualActive() &&
                this.variant() === 'card' &&
                'border-border bg-accent text-accent-foreground',

            /**
             * Apply caller classes last.
             */
            this.className(),
        );
    });

    /** Reports the link's route activity to its parent item. */
    public constructor() {
        this.parentItem?.registerRouteLink(this.linkId, () => this.visualActive());
    }

    /**
     * Angular 22 reads `RouterLink.urlTree` without signal tracking. Check the public value after
     * input binding to support dynamic links. Read native button state after binding `disabled` as
     * well, so the set of available items changes only when the disabled state changes.
     */
    public ngDoCheck(): void {
        this.routeUrl.set(this.routerLink?.urlTree ?? null);
        const disabled = 'disabled' in this.element && this.element.disabled === true;
        if (disabled !== this.nativeDisabled()) {
            this.nativeDisabled.set(disabled);
            this.syncTopLevelTrigger();
        }
    }

    /**
     * Registers only a top-level link, excluding panels and wrappers. Checks direct parentage
     * after content projection.
     */
    public ngAfterViewInit(): void {
        this.isTopLevelLink.set(
            this.element.parentElement?.getAttribute('data-ui-navigation-menu-item-root') ===
                'true',
        );

        this.syncTopLevelTrigger();
    }

    /**
     * Includes only available controls in keyboard navigation. When a button becomes disabled, the
     * registry assigns the menu's single tab stop to another item.
     */
    private syncTopLevelTrigger(): void {
        if (!this.isTopLevelLink() || !this.parentItem) {
            return;
        }
        if (this.nativeDisabled()) {
            this.unregisterTopLevelTrigger();
            return;
        }

        this.parentItem.registerTriggerElement(this.element);
        this.parentItem.registerFocusCallback(() => {
            this.element.focus();
        });
    }

    /**
     * Prevents navigation and action handlers on a disabled item.
     */
    protected onClick(event: Event): void {
        if (!this.isDisabled()) {
            if (this.isTopLevelLink()) {
                this.root?.closeMenu(true);
            }
            return;
        }

        event.preventDefault();
        event.stopImmediatePropagation();
    }

    /**
     * Closes the previous branch when the mouse moves to a standalone link. A short delay allows
     * diagonal movement across the link toward the open panel.
     *
     * @param event Pointer entry into the menu item.
     */
    protected onPointerEnter(event: Event): void {
        if (!this.root || !this.isTopLevelLink() || this.root.disablePointerLeaveClose()) {
            return;
        }
        if ('pointerType' in event && event.pointerType === 'mouse' && this.root.isOpen()) {
            this.root.closeMenu(false);
        }
    }

    /**
     * Makes a directly focused link the only tab stop.
     */
    protected onFocus(): void {
        if (this.isTopLevelLink() && this.parentItem && this.root) {
            this.root.setFocusedItem(this.parentItem.value());
        }
    }

    /**
     * Unregisters route tracking and releases focus when the link is removed.
     */
    public ngOnDestroy(): void {
        this.parentItem?.unregisterRouteLink(this.linkId);
        this.unregisterTopLevelTrigger();
    }

    /**
     * Preserves a replacement button if the template has already swapped it in before the previous
     * button is destroyed or disabled.
     */
    private unregisterTopLevelTrigger(): void {
        if (this.parentItem?.getTriggerElement() === this.element) {
            this.parentItem.unregisterTriggerElement(this.element);
            this.parentItem.unregisterFocusCallback();
        }
    }

    /**
     * Includes regular links in arrow-key navigation alongside submenu buttons. Space activates
     * links with `role="menuitem"` at both levels without scrolling. Angular types events on the
     * combined selector as `Event`. Checking the constructor from the element's document narrows
     * the type safely across windows. Arrow keys remain with the IME during composition.
     *
     * @param event Native keyboard event on the top-level link.
     */
    protected onKeydown(event: Event): void {
        if (!this.parentItem || !this.root || this.isDisabled()) {
            return;
        }

        const KeyboardEventType = this.element.ownerDocument.defaultView?.KeyboardEvent;
        if (
            !KeyboardEventType ||
            !(event instanceof KeyboardEventType) ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey
        ) {
            return;
        }
        if (event.key === ' ' && this.element.localName === 'a') {
            event.preventDefault();
            if (!event.repeat) {
                this.element.click();
            }
            return;
        }
        if (!this.isTopLevelLink()) {
            return;
        }
        const orientation = this.root.orientation();

        switch (event.key) {
            case 'ArrowRight':
                if (orientation === 'horizontal') {
                    event.preventDefault();
                    this.root.focusRelativeItem(
                        this.parentItem.value(),
                        this.root.isRtl() ? 'prev' : 'next',
                    );
                }

                return;

            case 'ArrowLeft':
                if (orientation === 'horizontal') {
                    event.preventDefault();
                    this.root.focusRelativeItem(
                        this.parentItem.value(),
                        this.root.isRtl() ? 'next' : 'prev',
                    );
                }

                return;

            case 'ArrowDown':
                if (orientation === 'vertical') {
                    event.preventDefault();
                    this.root.focusRelativeItem(this.parentItem.value(), 'next');
                }

                return;

            case 'ArrowUp':
                if (orientation === 'vertical') {
                    event.preventDefault();
                    this.root.focusRelativeItem(this.parentItem.value(), 'prev');
                }

                return;

            case 'Home':
                event.preventDefault();
                this.root.focusRelativeItem(this.parentItem.value(), 'first');
                return;

            case 'End':
                event.preventDefault();
                this.root.focusRelativeItem(this.parentItem.value(), 'last');
                return;

            default:
                return;
        }
    }

    /**
     * Builds path and query string matching options.
     *
     * @param exact Whether to require an exact match.
     */
    private createMatchOptions(exact: boolean): IsActiveMatchOptions {
        if (exact) {
            return {
                paths: 'exact',
                queryParams: 'exact',
                fragment: 'ignored',
                matrixParams: 'ignored',
            };
        }

        return {
            paths: 'subset',
            queryParams: 'ignored',
            fragment: 'ignored',
            matrixParams: 'ignored',
        };
    }
}

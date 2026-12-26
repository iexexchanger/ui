import { uiLabel } from '../../utils/locale';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Injector,
    afterNextRender,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    model,
    signal,
} from '@angular/core';
import type { OnInit } from '@angular/core';

import { cn, isDomNode, UiItemRegistry } from '../../utils';
import { uiLayerContainsNode } from '../../core/overlay';
import {
    focusNavigationMenuControl,
    getNavigationMenuControls,
    getNavigationMenuScale,
} from './navigation-menu.dom';
import type { UiNavigationMenuOrientation } from './navigation-menu.types';

/** Top-level entry whose callbacks read the item component's latest inputs. */
interface UiNavigationMenuRegistryItem {
    readonly id: string;
    readonly value: () => string;
    readonly disabled: () => boolean;
    readonly focus: () => void;
    readonly getTriggerElement: () => HTMLElement | null;
    readonly getContentElement?: () => HTMLElement | null;
}

/** Direction of travel within one navigation level. */
export type UiNavigationMenuFocusDirection = 'next' | 'prev' | 'first' | 'last';

/**
 * Coordinates the open item, focus, and hover delays.
 *
 * Registrations follow the lifetime of their item components. Measurements run after rendering and
 * share a single animation frame. Global listeners attach only while the menu is open. Local
 * indicator coordinates stay independent of the header's scale. Associated child portals remain
 * part of the menu. Disabling hover cancels pending opens.
 */
@Component({
    selector: 'ui-navigation-menu',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                --ui-navigation-menu-resolved-background: var(
                    --ui-navigation-menu-background,
                    var(--background)
                );
                --ui-navigation-menu-resolved-foreground: var(
                    --ui-navigation-menu-foreground,
                    var(--foreground)
                );
                --ui-navigation-menu-resolved-accent: var(
                    --ui-navigation-menu-accent,
                    var(--accent)
                );
                --ui-navigation-menu-resolved-accent-foreground: var(
                    --ui-navigation-menu-accent-foreground,
                    var(--accent-foreground)
                );
                --ui-navigation-menu-resolved-border: var(
                    --ui-navigation-menu-border,
                    var(--border)
                );
                --ui-navigation-menu-resolved-ring: var(--ui-navigation-menu-ring, var(--ring));
                display: block;
                position: relative;
            }
        `,
    ],
    exportAs: 'uiNavigationMenu',
    host: {
        'data-slot': 'navigation-menu',
        role: 'navigation',
        '[attr.id]': 'id()',
        '[attr.aria-label]': 'localizedAriaLabel()',
        '[attr.data-orientation]': 'orientation()',
        '[class]': 'hostClass()',
        '(pointerenter)': 'cancelClose()',
        '(pointerleave)': 'onPointerLeave($event)',
        '(focusout)': 'onFocusOut($event)',
        '(keydown)': 'onRootKeydown($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiNavigationMenuComponent implements OnInit {
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly injector = inject(Injector);
    private readonly destroyRef = inject(DestroyRef);
    private readonly registry = new UiItemRegistry<UiNavigationMenuRegistryItem>();
    private readonly listElement = signal<HTMLElement | null>(null);
    private readonly focusedItemValue = signal<string | null>(null);
    private readonly indicator = signal({ left: 0, top: 0, width: 0, height: 0 });
    /** Excludes removed or disabled items from the open state. */
    private readonly activeItem = computed(() => {
        const value = this.value();
        const item = value === null ? undefined : this.findItem(value);
        return item && !item.disabled() ? item : null;
    });
    private openTimeoutId: ReturnType<typeof setTimeout> | null = null;
    private closeTimeoutId: ReturnType<typeof setTimeout> | null = null;
    private measureFrameId: number | null = null;

    /** Unique DOM ID prefix. An explicit ID keeps server and client rendering in sync. */
    readonly id = input(inject(UiIdGenerator).getId('ui-navigation-menu-'));
    /** Accessible name for the navigation region and its list. */
    readonly ariaLabel = input($localize`:@@ui.navigationMenu.label:Основная навигация`, {
        alias: 'aria-label',
    });
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.navigationMenu.label', 'Main navigation');
    /** Item to open initially. Applied once after input initialization. */
    readonly defaultValue = input<string | null>(null);
    /** Controlled value of the open item. `null` closes all panels. */
    readonly value = model<string | null>(null);
    /** Top-level orientation determines how the arrow keys navigate. */
    readonly orientation = input<UiNavigationMenuOrientation>('horizontal');
    /** Delay in milliseconds before hover opens a panel. */
    readonly delayDuration = input(120);
    /** Delay in milliseconds before closing after the mouse leaves. */
    readonly closeDelay = input(120);
    /** Disables hover activation while preserving keyboard navigation. */
    readonly disableHoverTrigger = input(false, { transform: booleanAttribute });
    /** Disables click-to-toggle behavior. */
    readonly disableClickTrigger = input(false, { transform: booleanAttribute });
    /** Keeps the menu open when the pointer leaves. */
    readonly disablePointerLeaveClose = input(false, { transform: booleanAttribute });
    /** Custom classes that extend the default layout. */
    readonly className = input('', { alias: 'class' });

    /**
     * Size to content within the available column by default. Supply a width class to fill the
     * column.
     */
    protected readonly hostClass = computed(() =>
        cn('relative block w-fit min-w-0 max-w-full text-sm', this.className()),
    );
    /** Exposes the open state to the surrounding template. */
    readonly isOpen = computed(() => this.activeItem() !== null);
    /** Shows the indicator only after measuring an available trigger. */
    readonly indicatorVisible = computed(() => this.isOpen() && this.indicator().width > 0);
    /** Horizontal offset of the indicator in local coordinates. */
    readonly indicatorLeft = computed(() => this.indicator().left);
    /** Local vertical offset for a vertical menu. */
    readonly indicatorTop = computed(() => this.indicator().top);
    /** Width of the active trigger before header scaling. */
    readonly indicatorWidth = computed(() => this.indicator().width);
    /** Height of the active trigger before header scaling. */
    readonly indicatorHeight = computed(() => this.indicator().height);
    /** The only top-level item reachable with Tab. */
    private readonly tabStopValue = computed(() => {
        const items = this.registry.items().filter((item) => !item.disabled());
        return (
            items.find((item) => item.value() === this.focusedItemValue())?.value() ??
            items[0]?.value() ??
            null
        );
    });

    /**
     * Observes sizes and outside interactions while the menu is open. A separate effect cancels
     * pending hover actions on mode changes, preserving current panel subscriptions and keyboard
     * switching.
     */
    constructor() {
        afterRenderEffect(() => {
            if (this.disableHoverTrigger()) {
                this.clearOpenTimeout();
            }
        });
        afterRenderEffect((onCleanup) => {
            const item = this.activeItem();
            if (!item) {
                // Clear the model so re-enabling a section cannot reopen it.
                // Allow items missing at initialization to register later.
                const value = this.value();
                if (value !== null && this.findItem(value)?.disabled()) {
                    this.closeMenu(true);
                }
                return;
            }
            const list = this.listElement();
            const trigger = item.getTriggerElement();
            if (!list || !trigger) {
                return;
            }
            const documentRef = this.hostElement.ownerDocument;
            const view = documentRef.defaultView;
            const observer = view?.ResizeObserver
                ? new view.ResizeObserver(this.scheduleMeasure)
                : null;
            observer?.observe(this.hostElement);
            observer?.observe(list);
            observer?.observe(trigger);
            documentRef.addEventListener('pointerdown', this.onDocumentPointerDown, true);
            documentRef.addEventListener('focusin', this.onDocumentFocusIn);
            documentRef.addEventListener('keydown', this.onDocumentKeydown);
            this.scheduleMeasure();
            onCleanup(() => {
                observer?.disconnect();
                documentRef.removeEventListener('pointerdown', this.onDocumentPointerDown, true);
                documentRef.removeEventListener('focusin', this.onDocumentFocusIn);
                documentRef.removeEventListener('keydown', this.onDocumentKeydown);
                this.cancelMeasure();
            });
        });
        this.destroyRef.onDestroy(() => {
            this.clearOpenTimeout();
            this.clearCloseTimeout();
            this.cancelMeasure();
        });
    }

    /** Applies the initial value after Angular sets the inputs without using an effect to copy state. */
    ngOnInit(): void {
        if (this.value() === null && this.defaultValue() !== null) {
            this.value.set(this.defaultValue());
        }
    }

    /** Registers the list for resize observation. */
    registerListElement(element: HTMLElement): void {
        this.listElement.set(element);
    }

    /** Unregisters only the previously supplied list. */
    unregisterListElement(element: HTMLElement): void {
        if (this.listElement() === element) {
            this.listElement.set(null);
        }
    }

    /** Adds an item without copying the entire registry on each registration. */
    registerItem(item: UiNavigationMenuRegistryItem): void {
        this.registry.register(item);
    }

    /** Removes an item and closes its panel when the menu changes dynamically. */
    unregisterItem(id: string): void {
        const item = this.registry.get(id);
        if (item?.value() === this.value()) {
            this.closeMenu(true);
        }
        this.registry.unregister(id);
    }

    /** Honors a disabled item even when the controlled value stays the same. */
    isActive(value: string): boolean {
        return this.activeItem()?.value() === value;
    }

    /** Creates a unique panel ID while preserving the original value's case and characters. */
    getContentId(value: string): string {
        return `${this.id()}-content-${this.encodeValue(value)}`;
    }

    /** Associates the panel's accessible name with its trigger. */
    getTriggerId(value: string): string {
        return `${this.id()}-trigger-${this.encodeValue(value)}`;
    }

    /** Delays mouse hover only. A touch must wait for the subsequent click. */
    handleTriggerPointerEnter(value: string, pointerType = 'mouse'): void {
        this.clearCloseTimeout();
        this.clearOpenTimeout();
        if (this.disableHoverTrigger() || pointerType !== 'mouse') {
            return;
        }
        this.openTimeoutId = setTimeout(() => {
            this.openTimeoutId = null;
            this.openItem(value);
        }, this.normalizeDelay(this.delayDuration()));
    }

    /** Cancels the previous trigger's pending open when the pointer moves to a neighboring link. */
    cancelPendingOpen(): void {
        this.clearOpenTimeout();
    }

    /** Toggles the panel on click unless mouse interaction is disabled. */
    handleTriggerClick(value: string): void {
        if (this.disableClickTrigger()) {
            return;
        }
        if (this.isActive(value)) {
            this.closeMenu(true);
        } else {
            this.openItem(value);
        }
    }

    /**
     * Opens an available branch and cancels pending hover timers. When the mouse switches
     * branches, move focus out of the closing panel before it becomes inert.
     *
     * @param value Value of the target top-level item.
     */
    openItem(value: string): void {
        this.clearOpenTimeout();
        this.clearCloseTimeout();
        const item = this.findItem(value);
        if (item && !item.disabled()) {
            const previous = this.activeItem();
            const panel = previous?.getContentElement?.();
            if (previous !== item && panel?.contains(panel.ownerDocument.activeElement)) {
                item.focus();
            }
            // Closing blocks Tab immediately. A quick reopen can precede Angular's
            // next render, so remove that restriction explicitly.
            item.getContentElement?.()?.removeAttribute('inert');
            this.value.set(value);
        }
    }

    /**
     * Moves focus after writing the initial panel position. Before the write phase the panel is
     * still hidden, so a visibility check would exclude every control.
     *
     * @param value Item to open.
     * @param edge First or last available action in the list.
     */
    openAndFocusContent(value: string, edge: 'first' | 'last' = 'first'): void {
        this.openItem(value);
        afterNextRender(
            {
                read: () => {
                    if (this.destroyRef.destroyed || !this.isActive(value)) {
                        return;
                    }
                    const panel = this.findItem(value)?.getContentElement?.();
                    if (!panel) {
                        return;
                    }
                    const controls = getNavigationMenuControls(panel);
                    focusNavigationMenuControl(edge === 'first' ? controls[0] : controls.at(-1));
                },
            },
            { injector: this.injector },
        );
    }

    /**
     * Closes immediately or after the pointer delay. Applies `inert` synchronously to keep native
     * Tab navigation out of the closing panel.
     */
    closeMenu(immediate = false, restoreFocus = false): void {
        this.clearOpenTimeout();
        this.clearCloseTimeout();
        if (!immediate && !this.disablePointerLeaveClose()) {
            this.closeTimeoutId = setTimeout(() => {
                this.closeTimeoutId = null;
                this.closeMenu(true, restoreFocus);
            }, this.normalizeDelay(this.closeDelay()));
            return;
        }
        const item = this.activeItem();
        if (restoreFocus) {
            item?.focus();
        }
        item?.getContentElement?.()?.setAttribute('inert', '');
        this.value.set(null);
    }

    /** Keeps the panel open while the pointer crosses the gap or stays inside. */
    cancelClose(): void {
        this.clearCloseTimeout();
    }

    /** Moves focus in DOM order, including reordered and dynamically added items. */
    focusRelativeItem(currentValue: string, direction: UiNavigationMenuFocusDirection): void {
        const items = this.getFocusableItems();
        if (!items.length) {
            return;
        }
        const current = items.findIndex((item) => item.value() === currentValue);
        let index = 0;
        if (direction === 'last') {
            index = items.length - 1;
        } else if (direction !== 'first' && current >= 0) {
            const step = direction === 'next' ? 1 : -1;
            index = (current + step + items.length) % items.length;
        }
        const next = items[index];
        if (!next) {
            return;
        }
        this.focusedItemValue.set(next.value());
        next.focus();
        if (this.isOpen()) {
            if (next.getTriggerElement()?.getAttribute('aria-haspopup') === 'menu') {
                this.openItem(next.value());
            } else {
                this.closeMenu(true);
            }
        }
    }

    /** Assigns the single tab stop when a control receives focus directly or by mouse. */
    setFocusedItem(value: string): void {
        const item = this.findItem(value);
        if (item && !item.disabled()) {
            this.focusedItemValue.set(value);
        }
    }

    /** Returns `tabindex` without filtering the registry again for each trigger. */
    getItemTabIndex(value: string): '0' | '-1' {
        return this.tabStopValue() === value ? '0' : '-1';
    }

    /** Accounts for text direction during horizontal arrow-key navigation. */
    isRtl(): boolean {
        return (
            this.hostElement.ownerDocument.defaultView?.getComputedStyle(this.hostElement)
                .direction === 'rtl'
        );
    }

    /**
     * Escape closes the menu. Tab leaves the entire composite control. During IME composition,
     * Escape cancels the input and preserves both the open panel and the current focus.
     *
     * @param event Keyboard event from the root or its descendants.
     */
    protected onRootKeydown(event: KeyboardEvent): void {
        if (
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            !this.isOpen()
        ) {
            return;
        }
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.closeMenu(true, true);
        } else if (event.key === 'Tab') {
            const panel = this.activeItem()?.getContentElement?.();
            const restoreFocus = !!panel?.contains(this.hostElement.ownerDocument.activeElement);
            this.closeMenu(true, restoreFocus);
        }
    }

    /**
     * Keeps the panel open on mouse leave when it or an anchored descendant has keyboard focus. An
     * independent overlay above it retains control of its own interactions.
     */
    protected onPointerLeave(event: PointerEvent): void {
        if (event.pointerType === 'touch' || this.disablePointerLeaveClose()) {
            return;
        }
        const panel = this.activeItem()?.getContentElement?.();
        if (!uiLayerContainsNode(panel, this.hostElement.ownerDocument.activeElement)) {
            this.closeMenu(false);
        }
    }

    /**
     * Closes panels when focus leaves the logical menu boundary. Nested DropdownMenu and Popover
     * portals remain part of the menu even when mounted elsewhere.
     */
    protected onFocusOut(event: FocusEvent): void {
        if (
            this.isOpen() &&
            (!isDomNode(event.relatedTarget) ||
                !uiLayerContainsNode(this.hostElement, event.relatedTarget))
        ) {
            this.closeMenu(true);
        }
    }

    /**
     * Handles outside presses while allowing interaction with child portals owned by the menu.
     */
    private readonly onDocumentPointerDown = (event: PointerEvent): void => {
        if (isDomNode(event.target) && !uiLayerContainsNode(this.hostElement, event.target)) {
            this.closeMenu(true);
        }
    };

    /**
     * Ends navigation when focus moves from a child portal to the surrounding page. The portal's
     * `focusout` cannot bubble to the menu host, so the open root listens for `focusin` on the
     * document and applies the same ownership check.
     */
    private readonly onDocumentFocusIn = (event: FocusEvent): void => {
        if (
            this.isOpen() &&
            isDomNode(event.target) &&
            !uiLayerContainsNode(this.hostElement, event.target)
        ) {
            this.closeMenu(true);
        }
    };

    /**
     * Opening on hover can leave focus elsewhere on the page. Escape then dismisses the panel
     * without focusing the trigger or intercepting a nested overlay's keys.
     *
     * @param event Keyboard event from the current document.
     */
    private readonly onDocumentKeydown = (event: KeyboardEvent): void => {
        if (
            event.key !== 'Escape' ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229
        ) {
            return;
        }
        if (isDomNode(event.target) && !uiLayerContainsNode(this.hostElement, event.target)) {
            this.closeMenu(true);
        }
    };

    /** Coalesces `ResizeObserver` notifications into a single measurement on the next frame. */
    private readonly scheduleMeasure = (): void => {
        const view = this.hostElement.ownerDocument.defaultView;
        if (!view || this.measureFrameId !== null) {
            return;
        }
        this.measureFrameId = view.requestAnimationFrame(() => {
            this.measureFrameId = null;
            this.measureIndicator();
        });
    };

    /** Measures the indicator relative to its actual positioning container. */
    private measureIndicator(): void {
        const trigger = this.activeItem()?.getTriggerElement();
        if (!trigger) {
            return;
        }
        const rootRect = this.hostElement.getBoundingClientRect();
        const triggerRect = trigger.getBoundingClientRect();
        const { x: scaleX, y: scaleY } = getNavigationMenuScale(this.hostElement, rootRect);
        if (!scaleX || !scaleY) {
            return;
        }
        this.indicator.set({
            left: (triggerRect.left - rootRect.left) / scaleX - this.hostElement.clientLeft,
            top: (triggerRect.top - rootRect.top) / scaleY - this.hostElement.clientTop,
            width: triggerRect.width / scaleX,
            height: triggerRect.height / scaleY,
        });
    }

    /** Finds an entry by its current value, including values changed at runtime. */
    private findItem(value: string): UiNavigationMenuRegistryItem | undefined {
        return this.registry.items().find((item) => item.value() === value);
    }

    /** Sorts available entries at interaction time to reflect DOM reordering by Angular. */
    private getFocusableItems(): UiNavigationMenuRegistryItem[] {
        return this.registry
            .items()
            .filter((item) => !item.disabled())
            .sort((first, second) => {
                const firstElement = first.getTriggerElement();
                const secondElement = second.getTriggerElement();
                if (!firstElement || !secondElement || firstElement === secondElement) {
                    return 0;
                }
                return firstElement.compareDocumentPosition(secondElement) & 4 ? -1 : 1;
            });
    }

    /** Encodes every UTF-16 code unit to keep DOM IDs distinct for different values. */
    private encodeValue(value: string): string {
        return (
            value
                .split('')
                .map((character) => character.charCodeAt(0).toString(16))
                .join('-') || 'empty'
        );
    }

    /** Normalizes invalid caller delays to safe nonnegative values. */
    private normalizeDelay(value: number): number {
        return Number.isFinite(value) ? Math.max(0, value) : 120;
    }

    /** Cancels a pending frame when the component closes or is destroyed. */
    private cancelMeasure(): void {
        if (this.measureFrameId !== null) {
            this.hostElement.ownerDocument.defaultView?.cancelAnimationFrame(this.measureFrameId);
            this.measureFrameId = null;
        }
    }

    /** Cancels the open timer and clears its ID. */
    private clearOpenTimeout(): void {
        if (this.openTimeoutId !== null) {
            clearTimeout(this.openTimeoutId);
            this.openTimeoutId = null;
        }
    }

    /** Cancels the close timer and clears its ID. */
    private clearCloseTimeout(): void {
        if (this.closeTimeoutId !== null) {
            clearTimeout(this.closeTimeoutId);
            this.closeTimeoutId = null;
        }
    }
}

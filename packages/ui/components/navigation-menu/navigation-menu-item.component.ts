import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    inject,
    input,
    signal,
} from '@angular/core';
import type { OnChanges, OnDestroy } from '@angular/core';

import { cn } from '../../utils';
import { UiNavigationMenuComponent } from './navigation-menu.component';

/**
 * Registered link that reports route activity to its parent item.
 */
interface UiNavigationMenuRouteLinkRegistryItem {
    /**
     * Unique identifier.
     */
    id: string;

    /**
     * Whether the link is active.
     */
    isActive: () => boolean;
}

/**
 * Connects the top-level trigger, panel, and active descendant links. Keeps keyboard focus inside
 * the menu when an open branch is disabled. Skips items without a trigger or link during keyboard
 * navigation.
 */
@Component({
    selector: 'ui-navigation-menu-item',
    template: `
        <li role="none" data-ui-navigation-menu-item-root="true" [class]="itemClass()">
            <ng-content />
        </li>
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    exportAs: 'uiNavigationMenuItem',
    host: {
        'data-slot': 'navigation-menu-item',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiNavigationMenuItemComponent implements OnChanges, OnDestroy {
    /**
     * Counter for internal registration IDs.
     */
    private static nextRegistryId = 0;

    /**
     * The parent navigation menu.
     */
    protected readonly root = inject(UiNavigationMenuComponent);

    /**
     * Public value of the item.
     */
    readonly value = input<string>(inject(UiIdGenerator).getId('ui-navigation-menu-item-'));

    /**
     * Stable registration key in the parent menu.
     */
    private readonly registryId = `ui-navigation-menu-registry-item-${++UiNavigationMenuItemComponent.nextRegistryId}`;

    /**
     * Prevents the item from opening or activating.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Registered button or link that controls the item.
     */
    private readonly triggerElement = signal<HTMLElement | null>(null);

    /**
     * Callback that focuses the control.
     */
    private focusCallback: (() => void) | null = null;

    /**
     * Registered link that reports route activity to its parent item.
     */
    private readonly routeLinks = signal<UiNavigationMenuRouteLinkRegistryItem[]>([]);

    /**
     * Whether a nested link matches the active route.
     */
    readonly hasActiveRouteDescendant = computed<boolean>(() => {
        return this.routeLinks().some((entry) => entry.isActive());
    });

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Computes classes for the item's positioning container.
     */
    protected readonly itemClass = computed<string>(() => {
        return cn(
            /**
             * Keep the panel in the item's subtree so it inherits local colors. Relative
             * positioning establishes its coordinate system.
             */
            'relative list-none',
            this.className(),
        );
    });

    /** Retains the panel reference regardless of visibility. */
    private contentElement: HTMLElement | null = null;

    /**
     * Shares reactive item state with the registry. A conditional template can remove the trigger
     * independently, leaving a panel without a way to open it.
     */
    public constructor() {
        this.root.registerItem({
            id: this.registryId,
            value: () => this.value(),
            disabled: () => this.disabled() || !this.triggerElement(),
            focus: () => this.focusCallback?.(),
            getTriggerElement: () => this.triggerElement(),
            getContentElement: () => this.contentElement,
        });
    }

    /**
     * Moves focus out of a branch before its children become disabled and inert. The closing
     * branch is already unavailable in the registry, so the first available trigger receives focus
     * without opening a neighboring panel. Leaves focus alone if a hovered branch never contained
     * it.
     */
    public ngOnChanges(): void {
        if (!this.disabled() || this.root.value() !== this.value()) {
            return;
        }
        const trigger = this.triggerElement();
        if (trigger) {
            this.moveFocusFromUnavailableItem(trigger);
        }
    }

    /** Unregisters an item removed from the Angular template. */
    public ngOnDestroy(): void {
        this.root.unregisterItem(this.registryId);
    }

    /** Supplies the panel element to the root menu for focus management. */
    public registerContentElement(element: HTMLElement): void {
        this.contentElement = element;
    }

    /** Clears the reference only if it still points to the destroyed panel. */
    public unregisterContentElement(element: HTMLElement): void {
        if (this.contentElement === element) {
            this.contentElement = null;
        }
    }

    /**
     * Registers the button or link that controls the item.
     *
     * @param element Native control.
     */
    public registerTriggerElement(element: HTMLElement): void {
        this.triggerElement.set(element);
    }

    /**
     * Removes the old trigger from navigation before selecting the next focus target. Preserves a
     * replacement trigger that has already registered.
     *
     * @param element Native control being removed.
     */
    public unregisterTriggerElement(element: HTMLElement): void {
        if (this.triggerElement() === element) {
            this.triggerElement.set(null);
            this.moveFocusFromUnavailableItem(element);
        }
    }

    /**
     * Moves focus out of an unavailable branch before the panel becomes inert. Closing a hovered
     * panel leaves focus elsewhere untouched.
     *
     * @param trigger Button or link being disabled or removed.
     */
    private moveFocusFromUnavailableItem(trigger: HTMLElement): void {
        const active = trigger.ownerDocument.activeElement;
        if (active && (active === trigger || this.contentElement?.contains(active))) {
            this.root.focusRelativeItem(this.value(), 'first');
        }
    }

    /**
     * Returns the current trigger element.
     */
    public getTriggerElement(): HTMLElement | null {
        return this.triggerElement();
    }

    /**
     * Sets the focus callback.
     *
     * @param callback Action that focuses the control.
     */
    public registerFocusCallback(callback: () => void): void {
        this.focusCallback = callback;
    }

    /**
     * Clears the focus callback.
     */
    public unregisterFocusCallback(): void {
        this.focusCallback = null;
    }

    /**
     * Registers a source of route activity.
     *
     * @param id Unique link ID.
     * @param isActive Reactive check for whether the link is active.
     */
    public registerRouteLink(id: string, isActive: () => boolean): void {
        this.routeLinks.update((current) => {
            const next = current.filter((entry) => entry.id !== id);

            next.push({ id, isActive });

            return next;
        });
    }

    /**
     * Unregisters a source of route activity.
     *
     * @param id Unique link ID.
     */
    public unregisterRouteLink(id: string): void {
        this.routeLinks.update((current) => current.filter((entry) => entry.id !== id));
    }

    /**
     * Returns the panel's unique ID.
     */
    public getContentId(): string {
        return this.root.getContentId(this.value());
    }
}

import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    effect,
    input,
    inject,
    model,
    signal,
    type Signal,
} from '@angular/core';

import { cn, UiIdGenerator } from '../../utils';
import type {
    UiAccordionIconMode,
    UiAccordionIconPosition,
    UiAccordionSize,
    UiAccordionType,
    UiAccordionValue,
    UiAccordionVariant,
} from './accordion.types';

/**
 * Internal record for a trigger registered with the accordion.
 */
interface UiAccordionRegisteredTrigger {
    /**
     * Stable ID for this trigger registration.
     */
    readonly id: string;

    /**
     * Value of the item associated with the trigger.
     */
    readonly value: () => string;

    /**
     * Reports whether the trigger or its item is disabled.
     */
    readonly isDisabled: () => boolean;

    /**
     * Moves focus to the trigger.
     */
    readonly focus: () => void;
    /** Use the native button to determine DOM order after `@for` reorders the items. */
    readonly element: HTMLElement;
}

/**
 * Manages expansion and keyboard navigation for all items in the accordion.
 *
 * Supports single and multiple selection, `defaultValue`, and controlled or uncontrolled use with
 * `[(value)]`. In multiple mode, `expandAll` opens every item. Layouts include the original
 * bordered container and the `faq` and `separated` variants.
 */
@Component({
    selector: 'ui-accordion',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
            width: 100%;
        }
    `],
    host: {
        'data-slot': 'accordion',
        '[attr.data-type]': 'type()',
        '[attr.data-variant]': 'resolvedVariant()',
        '[attr.data-bordered]': 'isBordered() ? "true" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAccordionComponent {

    /**
     * CSS classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Whether one or multiple items can be open at once.
     */
    readonly type = input<UiAccordionType>('single');

    /**
     * Allows the active item to close in single mode.
     */
    readonly collapsible = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Expands every registered item when enabled with `type="multiple"`.
     */
    readonly expandAll = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Wraps the accordion in a shared border. Retained for backward compatibility.
     */
    readonly bordered = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Visual style of the accordion.
     */
    readonly variant = input<UiAccordionVariant>('default');

    /**
     * Default trigger size.
     */
    readonly size = input<UiAccordionSize>('default');

    /**
     * Default indicator type.
     */
    readonly iconMode = input<UiAccordionIconMode>('plus-minus');

    /**
     * Default indicator position.
     */
    readonly iconPosition = input<UiAccordionIconPosition>('right');

    /**
     * Initial selection.
     */
    readonly defaultValue = input<UiAccordionValue>(null);

    /**
     * Current selection.
     */
    readonly value = model<UiAccordionValue>(null);

    /**
     * Internal ID of the root accordion.
     */
    private readonly accordionId = inject(UiIdGenerator).getId('ui-accordion-');

    /**
     * Strings represent manual registrations. Each item owns a signal whose identity stays stable
     * as its value changes.
     */
    private readonly items = new Set<string | Signal<string>>();
    private readonly itemsRevision = signal(0);

    /**
     * Collects unique keys in registration order only when `expandAll` needs them. Reading each
     * signal captures keys swapped during the same render.
     */
    private readonly registeredValues = computed(() => {
        this.itemsRevision();
        const values = new Set<string>();
        for (const item of this.items) {
            if (typeof item === 'string') {
                values.add(item);
            } else {
                const value = item();
                if (value) values.add(value);
            }
        }
        return [...values];
    });

    /**
     * Triggers registered for keyboard navigation.
     */
    private triggers: UiAccordionRegisteredTrigger[] = [];

    /**
     * Whether the accordion has initialized its selection from `defaultValue` or `expandAll`.
     */
    private hasInitializedValue = false;

    /**
     * Effective variant, including the legacy `bordered` input.
     */
    protected readonly resolvedVariant = computed<UiAccordionVariant>(() => {
        if (this.bordered()) {
            return 'bordered';
        }

        return this.variant();
    });

    /**
     * CSS classes for the root element.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'w-full',
            this.rootVariantClass(),
            this.className(),
        );
    });

    /**
     * Applies the initial selection once a suitable value is available or items have registered
     * for `expandAll`.
     */
    public constructor() {
        effect(() => {
            if (this.hasInitializedValue) {
                return;
            }

            const current = this.value();
            const incoming = this.defaultValue();

            if (this.type() === 'multiple') {
                if (Array.isArray(current)) {
                    this.hasInitializedValue = true;
                    return;
                }

                if (Array.isArray(incoming) && incoming.length > 0) {
                    this.value.set(incoming);
                    this.hasInitializedValue = true;
                    return;
                }

                if (this.expandAll()) {
                    const values = this.registeredValues();
                    if (values.length > 0) {
                        this.value.set([...values]);
                        this.hasInitializedValue = true;
                    }
                }

                return;
            }

            if (typeof current === 'string') {
                this.hasInitializedValue = true;
                return;
            }

            if (typeof incoming === 'string' && incoming.length > 0) {
                this.value.set(incoming);
                this.hasInitializedValue = true;
            }
        });
    }

    /**
     * Returns the root's visual style.
     */
    public getVariant(): UiAccordionVariant {
        return this.resolvedVariant();
    }

    /**
     * Returns the default trigger size.
     */
    public getSize(): UiAccordionSize {
        return this.size();
    }

    /**
     * Returns the default `iconMode`.
     */
    public getIconMode(): UiAccordionIconMode {
        return this.iconMode();
    }

    /**
     * Returns the default `iconPosition`.
     */
    public getIconPosition(): UiAccordionIconPosition {
        return this.iconPosition();
    }

    /**
     * Checks whether the item with this value is open.
     */
    public isItemOpen(value: string): boolean {
        const current = this.value();

        if (this.type() === 'multiple') {
            return Array.isArray(current) && current.includes(value);
        }

        return current === value;
    }

    /**
     * Toggles the item's expansion state.
     */
    public toggleItem(value: string): void {
        const current = this.value();

        if (this.type() === 'multiple') {
            const currentValues = Array.isArray(current) ? current : [];
            const next = currentValues.includes(value)
                ? currentValues.filter((entry) => entry !== value)
                : [...currentValues, value];

            this.value.set(next);
            this.hasInitializedValue = true;
            return;
        }

        if (current === value) {
            if (this.collapsible()) {
                this.value.set(null);
                this.hasInitializedValue = true;
            }

            return;
        }

        this.value.set(value);
        this.hasInitializedValue = true;
    }

    /**
     * Registers a fixed key or a projected item's key signal. Registering the same source again
     * preserves the current order and snapshot.
     *
     * @param value A fixed key or the signal owned by an item instance.
     */
    public registerItem(value: string | Signal<string>): void {
        if (!this.items.has(value)) {
            this.items.add(value);
            this.itemsRevision.update((revision) => revision + 1);
        }
    }

    /**
     * Unregisters only the item that owns the given signal. A string removes all registrations
     * with that current value, including those made by components.
     *
     * @param value The item's key signal or its current string value.
     */
    public unregisterItem(value: string | Signal<string>): void {
        const previousSize = this.items.size;
        this.items.delete(value);
        if (typeof value === 'string') {
            for (const item of this.items) {
                if (typeof item !== 'string' && item() === value) {
                    this.items.delete(item);
                }
            }
        }
        if (this.items.size !== previousSize) {
            this.itemsRevision.update((revision) => revision + 1);
        }
    }

    /**
     * Registers a trigger for keyboard navigation.
     */
    public registerTrigger(trigger: UiAccordionRegisteredTrigger): void {
        this.triggers = [
            ...this.triggers.filter((entry) => entry.id !== trigger.id),
            trigger,
        ];
    }

    /**
     * Removes a trigger from keyboard navigation.
     */
    public unregisterTrigger(id: string): void {
        this.triggers = this.triggers.filter((entry) => entry.id !== id);
    }

    /**
     * Moves focus between registered triggers.
     */
    public moveFocus(currentValue: string, direction: 'prev' | 'next' | 'first' | 'last'): void {
        const enabledTriggers = this.triggers.filter((trigger) => !trigger.isDisabled()).sort((first, second) => {
            const position = first.element.compareDocumentPosition(second.element);
            return position & 1 ? 0 : position & 4 ? -1 : position & 2 ? 1 : 0;
        });

        if (enabledTriggers.length === 0) {
            return;
        }

        const currentIndex = enabledTriggers.findIndex((trigger) => trigger.value() === currentValue);

        let nextIndex = 0;

        switch (direction) {
            case 'first':
                nextIndex = 0;
                break;

            case 'last':
                nextIndex = enabledTriggers.length - 1;
                break;

            case 'prev':
                nextIndex = currentIndex <= 0 ? enabledTriggers.length - 1 : currentIndex - 1;
                break;

            case 'next':
            default:
                nextIndex = currentIndex >= enabledTriggers.length - 1 ? 0 : currentIndex + 1;
                break;
        }

        enabledTriggers[nextIndex]?.focus();
    }

    /**
     * Returns the trigger ID for an item value.
     */
    public getTriggerId(value: string): string {
        return `${this.accordionId}-trigger-${this.normalizeValue(value)}`;
    }

    /**
     * Returns the panel ID for an item value.
     */
    public getContentId(value: string): string {
        return `${this.accordionId}-content-${this.normalizeValue(value)}`;
    }

    /**
     * Reports whether the legacy bordered container is enabled.
     */
    public isBordered(): boolean {
        return this.resolvedVariant() === 'bordered';
    }

    /**
     * Root classes for the selected variant.
     */
    private rootVariantClass(): string {
        switch (this.resolvedVariant()) {
            case 'plain':
                return '';

            case 'bordered':
                return 'overflow-hidden rounded-xl border border-border bg-background';

            case 'separated':
            case 'faq':
                return 'space-y-3';

            case 'default':
            default:
                return '';
        }
    }

    /**
     * Normalizes an item value for use in an ID.
     */
    private normalizeValue(value: string): string {
        const normalized = value.trim().toLowerCase();
        const readablePrefix = normalized
            .replace(/\s+/g, '-')
            .replace(/[^a-z0-9\-_]/g, '')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');

        // Display text can be normalized, but the ARIA ID must preserve the original key.
        return `${readablePrefix || 'item'}-${this.encodeValue(value)}`;
    }

    /**
     * Encodes each UTF-16 code unit so keys that differ in case or whitespace never collide.
     */
    private encodeValue(value: string): string {
        return value.split('').map((character) => character.charCodeAt(0).toString(16)).join('-') || 'empty';
    }
}

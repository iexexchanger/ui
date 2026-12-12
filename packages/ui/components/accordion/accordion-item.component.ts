import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';

import { cn } from '../../utils';
import { UiAccordionComponent } from './accordion.component';
import type {
    UiAccordionItemVariant,
    UiAccordionVariant,
} from './accordion.types';

/**
 * A single accordion item, typically composed of `ui-accordion-trigger` and
 * `ui-accordion-content`.
 *
 * In the `faq` and `separated` variants, the trigger and panel share one border, background, and
 * corner radius with no gap between them.
 */
@Component({
    selector: 'ui-accordion-item',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
            overflow: hidden;
            transition:
                background-color 260ms ease,
                border-color 260ms ease;
        }

        :host([data-disabled="true"]) {
            opacity: 0.55;
        }

        @media (prefers-reduced-motion: reduce) {
            :host {
                transition: none !important;
            }
        }
    `],
    host: {
        'data-slot': 'accordion-item',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.data-variant]': 'resolvedVariant()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAccordionItemComponent implements OnInit, OnDestroy {
    /**
     * The parent accordion.
     */
    private readonly accordion = inject(UiAccordionComponent);

    /**
     * Value that identifies the item.
     */
    readonly value = input.required<string>();

    /**
     * Disables the item.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Visual style of this item.
     */
    readonly variant = input<UiAccordionItemVariant>('inherit');

    /**
     * CSS classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Whether the item is expanded.
     */
    protected readonly isOpen = computed<boolean>(() => {
        return this.accordion.isItemOpen(this.value());
    });

    /**
     * Whether the item is disabled.
     */
    protected readonly isDisabled = computed<boolean>(() => {
        return this.disabled();
    });

    /**
     * Effective visual style of the item.
     */
    protected readonly resolvedVariant = computed<UiAccordionVariant>(() => {
        if (this.variant() !== 'inherit') {
            const current = this.variant();

            if (current === 'default') {
                return 'default';
            }

            if (current === 'bordered') {
                return 'bordered';
            }

            if (current === 'separated') {
                return 'separated';
            }

            if (current === 'faq') {
                return 'faq';
            }

            return 'plain';
        }

        return this.accordion.getVariant();
    });

    /**
     * CSS classes applied to the host.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            this.itemVariantClass(),
            this.className(),
        );
    });

    /**
     * Registers the key signal once the required input is available. The root reads the latest key
     * when it expands all items.
     */
    public ngOnInit(): void {
        this.accordion.registerItem(this.value);
    }

    /**
     * Unregisters only this instance, even if another item has taken its previous key.
     */
    public ngOnDestroy(): void {
        this.accordion.unregisterItem(this.value);
    }

    /**
     * Returns the item's current value.
     */
    public getItemValue(): string {
        return this.value();
    }

    /**
     * Returns the trigger ID.
     */
    public getTriggerId(): string {
        return this.accordion.getTriggerId(this.value());
    }

    /**
     * Returns the panel ID.
     */
    public getContentId(): string {
        return this.accordion.getContentId(this.value());
    }

    /**
     * Reports whether the item is disabled.
     */
    public isItemDisabled(): boolean {
        return this.isDisabled();
    }

    /**
     * Toggles this item.
     */
    public toggle(): void {
        if (this.disabled()) {
            return;
        }

        this.accordion.toggleItem(this.value());
    }

    /**
     * Returns the root accordion.
     */
    public getAccordion(): UiAccordionComponent {
        return this.accordion;
    }

    /**
     * Returns the style that the trigger and panel inherit from this item.
     */
    public getResolvedVariant(): UiAccordionVariant {
        return this.resolvedVariant();
    }

    /**
     * Classes for the selected item variant.
     */
    private itemVariantClass(): string {
        switch (this.resolvedVariant()) {
            case 'plain':
                return '';

            case 'bordered':
            case 'default':
                return 'border-b border-border last:border-b-0';

            case 'separated':
                return cn(
                    'rounded-3xl border border-border bg-background text-foreground',
                    'data-[state=open]:bg-muted/20',
                );

            case 'faq':
            default:
                return cn(
                    'rounded-3xl border border-border bg-background/70 text-foreground',
                    'hover:bg-background/90',
                    'data-[state=open]:bg-muted/20',
                    'dark:data-[state=open]:bg-muted/15',
                );
        }
    }
}

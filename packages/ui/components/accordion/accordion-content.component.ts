import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    inject,
    input,
    numberAttribute,
} from '@angular/core';

import { cn } from '../../utils';
import { UiAccordionItemComponent } from './accordion-item.component';
import type {
    UiAccordionContentOverflow,
    UiAccordionContentVariant,
} from './accordion.types';

/**
 * Converts a number or string to a CSS length.
 */
function toCssUnit(value: number | string | null | undefined): string | null {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    if (typeof value === 'number') {
        return `${value}px`;
    }

    return value;
}

/**
 * Collapsible panel for an accordion item.
 *
 * Supports the standard and FAQ surface styles. The panel animates without measuring the DOM. Use
 * `maxHeight` with `overflow` set to `auto` to scroll long content. Closed panels are inert by
 * default.
 */
@Component({
    selector: 'ui-accordion-content',
    template: `
        <div
            data-slot="accordion-content-clip"
            class="min-h-0 min-w-0 overflow-hidden"
        >
            <div
                data-slot="accordion-content-body"
                [class]="bodyClass()"
                [style.max-height]="maxHeightCss()"
            >
                <ng-content />
            </div>
        </div>
    `,
    styles: [`
        :host {
            --ui-accordion-content-duration: 340ms;
            --ui-accordion-content-easing: cubic-bezier(0.22, 1, 0.36, 1);

            display: grid;
            overflow: hidden;
            opacity: 1;
            transition:
                grid-template-rows var(--ui-accordion-content-duration) var(--ui-accordion-content-easing),
                opacity 240ms ease;
        }

        :host([data-state="open"]) {
            grid-template-rows: 1fr;
        }

        :host([data-state="closed"]) {
            grid-template-rows: 0fr;
            opacity: 0;
        }

        [data-slot="accordion-content-body"] {
            min-width: 0;
            min-height: 0;
            transform: translateY(0);
            opacity: 1;
            transition:
                transform var(--ui-accordion-content-duration) var(--ui-accordion-content-easing),
                opacity 260ms ease;
        }

        :host([data-state="closed"]) [data-slot="accordion-content-body"] {
            transform: translateY(-6px);
            opacity: 0;
        }

        @media (prefers-reduced-motion: reduce) {
            :host,
            [data-slot="accordion-content-body"] {
                transition: none !important;
                transform: none !important;
            }
        }
    `],
    host: {
        'data-slot': 'accordion-content',
        '[attr.id]': 'contentId()',
        '[attr.role]': 'contentRole()',
        '[attr.aria-labelledby]': 'triggerId()',
        '[attr.aria-hidden]': 'isOpen() ? null : "true"',
        '[attr.inert]': 'isInert() ? "" : null',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-variant]': 'resolvedVariant()',
        '[class]': 'hostClass()',
        '[style.--ui-accordion-content-duration]': 'durationCss()',
        '[style.--ui-accordion-content-easing]': 'easing()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAccordionContentComponent {
    /**
     * The accordion item that owns this panel.
     */
    private readonly item = inject(UiAccordionItemComponent);

    /**
     * Visual style of the panel.
     */
    readonly variant = input<UiAccordionContentVariant>('inherit');

    /**
     * ARIA role for the panel.
     */
    readonly role = input<'region' | 'group' | null>('region', {
        alias: 'contentRole',
    });

    /**
     * Keeps the panel interactive while collapsed.
     */
    readonly keepInteractiveWhenClosed = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Maximum height of the panel body.
     */
    readonly maxHeight = input<number | string | null>(null);

    /**
     * How the body handles overflowing content.
     */
    readonly overflow = input<UiAccordionContentOverflow>('hidden');

    /**
     * Transition duration.
     */
    readonly duration = input(340, {
        transform: numberAttribute,
    });

    /**
     * CSS easing function for the transition.
     */
    readonly easing = input('cubic-bezier(0.22, 1, 0.36, 1)');

    /**
     * Additional classes for the panel body.
     */
    readonly bodyClassName = input<string>('');

    /**
     * Classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Whether the panel is expanded.
     */
    protected readonly isOpen = computed<boolean>(() => {
        return this.item.getAccordion().isItemOpen(this.item.getItemValue());
    });

    /**
     * ID of the panel.
     */
    protected readonly contentId = computed<string>(() => {
        return this.item.getContentId();
    });

    /**
     * ID of the button that toggles this panel.
     */
    protected readonly triggerId = computed<string>(() => {
        return this.item.getTriggerId();
    });

    /**
     * Effective visual style.
     */
    protected readonly resolvedVariant = computed<UiAccordionContentVariant>(() => {
        if (this.variant() !== 'inherit') {
            return this.variant();
        }

        const itemVariant = this.item.getResolvedVariant();

        if (itemVariant === 'faq' || itemVariant === 'separated') {
            return 'surface';
        }

        return 'default';
    });

    /**
     * CSS classes applied to the host.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'text-sm text-muted-foreground',
            this.className(),
        );
    });

    /**
     * CSS classes for the panel body.
     */
    protected readonly bodyClass = computed<string>(() => {
        return cn(
            this.bodyVariantClass(),
            this.overflowClass(),
            this.bodyClassName(),
        );
    });

    /**
     * Value of the CSS `max-height` property.
     */
    protected maxHeightCss(): string | null {
        return toCssUnit(this.maxHeight());
    }

    /**
     * Transition duration with CSS time units.
     */
    protected durationCss(): string {
        return `${Math.max(0, this.duration())}ms`;
    }

    /**
     * Effective ARIA role of the panel.
     */
    protected contentRole(): 'region' | 'group' | null {
        return this.role();
    }

    /**
     * Whether to mark the panel as inert.
     */
    protected isInert(): boolean {
        return !this.isOpen() && !this.keepInteractiveWhenClosed();
    }

    /**
     * Classes that control overflow.
     */
    private overflowClass(): string {
        switch (this.overflow()) {
            case 'auto':
                return 'overflow-auto';

            case 'visible':
                return 'overflow-visible';

            case 'hidden':
            default:
                return 'overflow-hidden';
        }
    }

    /**
     * Body classes for the active variant.
     */
    private bodyVariantClass(): string {
        switch (this.resolvedVariant()) {
            case 'plain':
                return 'min-h-0';

            case 'card':
                return 'min-h-0 rounded-3xl border border-border bg-card p-5 text-card-foreground';

            case 'soft':
                return 'min-h-0 rounded-3xl bg-muted/30 p-5 text-muted-foreground';

            case 'surface':
            case 'faq':
                return 'min-h-0 px-4 pb-4 pt-0 leading-7 text-muted-foreground';

            case 'default':
            default:
                return 'min-h-0 px-4 pb-4 pt-0 leading-7';
        }
    }
}

import { Directive, ElementRef, computed, inject, input } from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { UiHoverCardComponent } from './hover-card.component';

/**
 * Adds a preview to a native link or button while preserving its original action.
 *
 * Touch never triggers hover. Keyboard focus opens a preview only when the focus indicator is
 * visible. A mouse click still follows the original link.
 */
@Directive({
    selector: '[uiHoverCardTrigger]',
    host: {
        'data-slot': 'hover-card-trigger',
        '[attr.data-state]': 'expanded() ? "open" : "closed"',
        '[attr.data-popup-open]': 'expanded() ? "" : null',
        '(pointerenter)': 'onPointerEnter($event)',
        '(pointerleave)': 'onPointerLeave($event)',
        '(focusin)': 'onFocusIn()',
        '(focusout)': 'card.onTriggerBlur()',
        '(click)': 'card.forceClose()',
        '(keydown)': 'onKeydown($event)',
    },
})
export class UiHoverCardTriggerDirective implements OnInit, OnDestroy {
    protected readonly card = inject(UiHoverCardComponent);
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * Per-trigger delays. A `null` value inherits the corresponding delay from the root.
     */
    readonly delay = input<number | null>(null);
    readonly closeDelay = input<number | null>(null);
    protected readonly expanded = computed(
        () => this.card.isOpen() && this.card.getTriggerElement() === this.element,
    );

    /**
     * Connects the element to a shared panel without changing `href`, `tabindex`, or `role`.
     */
    ngOnInit(): void {
        this.card.registerTrigger(this.element);
    }

    /**
     * Unregisters the element so the root can release it on destruction.
     */
    ngOnDestroy(): void {
        this.card.unregisterTrigger(this.element);
    }

    /**
     * Handles mouse input only. Touch and pen retain normal activation.
     */
    protected onPointerEnter(event: PointerEvent): void {
        if (event.pointerType === 'mouse' && !event.defaultPrevented) {
            this.card.onTriggerPointerEnter(
                this.element,
                this.delay() ?? undefined,
                this.closeDelay() ?? undefined,
            );
        }
    }

    /**
     * Passes the exit coordinates so the pointer can cross the gap to the panel.
     */
    protected onPointerLeave(event: PointerEvent): void {
        if (event.pointerType === 'mouse') {
            this.card.onTriggerPointerLeave(event);
        }
    }

    /**
     * Opens the preview when the user tabs to the trigger.
     */
    protected onFocusIn(): void {
        if (this.element.matches(':focus-visible')) {
            this.card.onTriggerFocus(this.element, this.delay() ?? undefined, this.closeDelay() ?? undefined);
        }
    }

    /**
     * Escape also cancels a pending timer before the panel mounts.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (event.key === 'Escape' && !event.defaultPrevented) {
            if (this.card.isOpen()) {
                event.preventDefault();
                event.stopPropagation();
            }
            this.card.forceClose();
        }
    }
}

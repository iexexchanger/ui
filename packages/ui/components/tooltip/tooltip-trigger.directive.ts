import { UiIdGenerator } from '../../utils/id-generator';
import {
    Directive,
    ElementRef,
    computed,
    effect,
    inject,
    input,
    signal,
    untracked,
    booleanAttribute,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { isDomNode } from '../../utils';
import { UiTooltipComponent } from './tooltip.component';

/**
 * Adds a tooltip to an existing button, link, or explicitly focusable wrapper. Preserves the
 * consumer's role, tabindex, aria-label, and aria-describedby. Mouse hover opens after a delay, Tab
 * opens immediately, and touch does not simulate hover. The tooltip input connects an external
 * trigger to the root via a template reference.
 */
@Directive({
    selector: '[uiTooltipTrigger]',
    host: {
        'data-slot': 'tooltip-trigger',
        '[attr.data-state]': 'expanded() ? "open" : "closed"',
        '[attr.data-popup-open]': 'expanded() ? "" : null',
        '[attr.data-trigger-disabled]': 'isDisabled() ? "" : null',
        '(pointerenter)': 'onPointerEnter($event)',
        '(pointerleave)': 'onPointerLeave($event)',
        '(pointermove)': 'onPointerMove($event)',
        '(pointerdown)': 'onPointerDown()',
        '(focusin)': 'onFocusIn($event)',
        '(focusout)': 'onFocusOut($event)',
        '(click)': 'onClick($event)',
        '(keydown)': 'onKeydown($event)',
    },
})
export class UiTooltipTriggerDirective implements OnInit, OnDestroy {
    protected readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly parent = inject(UiTooltipComponent, { optional: true });
    private readonly generatedId = inject(UiIdGenerator).getId('ui-tooltip-trigger-');
    private readonly target = signal<HTMLElement | null>(null);
    private pointerFocus = false;

    /**
     * Only triggers outside the root need an explicit reference to it.
     */
    readonly tooltip = input<UiTooltipComponent | null>(null);
    readonly delay = input<number | null>(null);
    readonly closeDelay = input<number | null>(null);
    readonly closeOnClick = input(true, { transform: booleanAttribute });
    readonly tooltipDisabled = input(false, { transform: booleanAttribute });
    protected readonly root = computed(() => this.tooltip() ?? this.parent);
    protected readonly isDisabled = computed(
        () => this.tooltipDisabled() || this.root()?.disabled() || false,
    );
    protected readonly expanded = computed(
        () => this.root()?.isOpen() === true && this.root()?.getTriggerElement() === this.target(),
    );

    /**
     * Moves registration when the root or projected button changes. Effect cleanup releases the
     * previous element before connecting the new one.
     */
    constructor() {
        effect((onCleanup) => {
            const root = this.root();
            const target = this.target();
            if (root && target) {
                untracked(() => root.registerTrigger(target));
                onCleanup(() => untracked(() => root.unregisterTrigger(target)));
            }
        });
        effect(() => {
            if (this.isDisabled() && this.root()?.getTriggerElement() === this.target()) {
                untracked(() => this.root()?.forceClose());
            }
        });
    }

    /**
     * Registers the native element once Angular has set its inputs.
     */
    ngOnInit(): void {
        this.synchronizeTarget();
    }

    /**
     * Drops the last anchor reference. Effect cleanup unregisters it.
     */
    ngOnDestroy(): void {
        this.target.set(null);
    }

    /**
     * Returns the native element. The compatibility wrapper overrides this choice to register the
     * projected button without adding another tab stop.
     */
    protected resolveTarget(): HTMLElement {
        return this.element;
    }

    /**
     * Updates the anchor signal and adds an ID only if the anchor lacks one.
     */
    protected synchronizeTarget(): void {
        const target = this.resolveTarget();
        if (!target.id) {
            target.id = this.generatedId;
        }
        this.target.set(target);
    }

    /**
     * Handles mouse hover only, ignoring touch and pressed mouse buttons.
     */
    protected onPointerEnter(event: PointerEvent): void {
        if (
            event.pointerType === 'mouse' &&
            event.buttons === 0 &&
            !event.defaultPrevented &&
            !this.isDisabled() &&
            !this.target()?.matches(':disabled')
        ) {
            this.pointerFocus = false;
            this.root()?.onTriggerPointerEnter(this.target() ?? undefined, {
                delay: this.delay(),
                closeDelay: this.closeDelay(),
            });
        }
    }

    /**
     * Extends a pending opening delay until the mouse stops inside the trigger. Once open, the
     * handler takes no measurements and updates no signals.
     */
    protected onPointerMove(event: PointerEvent): void {
        if (
            event.pointerType === 'mouse' &&
            event.buttons === 0 &&
            !event.defaultPrevented &&
            this.root()?.getTriggerElement() === this.target()
        ) {
            this.root()?.onTriggerPointerMove();
        }
    }

    /**
     * Passes exit coordinates so the pointer can cross the gap to the panel.
     */
    protected onPointerLeave(event: PointerEvent): void {
        if (event.pointerType === 'mouse' && this.root()?.getTriggerElement() === this.target()) {
            this.root()?.onTriggerPointerLeave(event);
        }
    }

    /**
     * A press suppresses the next focus-triggered opening and cancels a pending tooltip. With
     * `closeOnClick=false`, an open tooltip can remain visible.
     */
    protected onPointerDown(): void {
        this.pointerFocus = true;
        if (this.closeOnClick() && this.root()?.triggerMode() === 'hover') {
            this.root()?.forceClose();
        }
    }

    /**
     * Checks the actual focusable descendant and its focus indicator. Focus following a mouse or
     * touch action must not reopen the tooltip.
     */
    protected onFocusIn(event: FocusEvent): void {
        const target = event.target;
        if (
            !this.pointerFocus &&
            !this.isDisabled() &&
            target instanceof Element &&
            target.matches(':focus-visible')
        ) {
            this.root()?.onTriggerFocus(this.target() ?? undefined, {
                closeDelay: this.closeDelay(),
            });
        }
    }

    /**
     * Moving between descendants of the same wrapper keeps focus inside the trigger.
     */
    protected onFocusOut(event: FocusEvent): void {
        if (isDomNode(event.relatedTarget) && this.element.contains(event.relatedTarget)) {
            return;
        }
        this.pointerFocus = false;
        if (this.root()?.getTriggerElement() === this.target()) {
            this.root()?.onTriggerBlur();
        }
    }

    /**
     * Changes only tooltip state, preserving native button and link actions.
     */
    protected onClick(event: MouseEvent): void {
        if (!this.isDisabled() && !event.defaultPrevented) {
            this.root()?.onTriggerClick(this.target() ?? undefined, this.closeOnClick());
        }
    }

    /**
     * Escape closes only the tooltip, leaving an enclosing dialog open. Any key clears focus
     * suppression from a previous mouse action.
     */
    protected onKeydown(event: KeyboardEvent): void {
        this.pointerFocus = false;
        if (event.key === 'Escape' && !event.defaultPrevented) {
            if (this.expanded()) {
                event.preventDefault();
                event.stopPropagation();
            }
            this.root()?.forceClose();
        }
    }
}

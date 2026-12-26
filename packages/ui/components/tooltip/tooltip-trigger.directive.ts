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
        '(pointerdown)': 'onPointerDown($event)',
        '(pointercancel)': 'onPointerCancel()',
        '(focusin)': 'onFocusIn($event)',
        '(focusout)': 'onFocusOut($event)',
        '(click)': 'onClick($event)',
        '(keydown)': 'onKeydown($event)',
    },
})
export class UiTooltipTriggerDirective implements OnInit, OnDestroy {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly parent = inject(UiTooltipComponent, { optional: true });
    private readonly generatedId = inject(UiIdGenerator).getId('ui-tooltip-trigger-');
    private readonly target = signal<HTMLElement | null>(null);
    private pointerFocus = false;
    private touchRequest = false;
    /** Enable tap-to-toggle for dedicated help buttons. Leave ordinary action buttons unchanged. */
    readonly touchHelp = input(false, { transform: booleanAttribute });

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
     * Moves registration when the root changes. Effect cleanup releases the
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
        if (!this.element.id) {
            this.element.id = this.generatedId;
        }
        this.target.set(this.element);
    }

    /**
     * Drops the last anchor reference. Effect cleanup unregisters it.
     */
    ngOnDestroy(): void {
        this.target.set(null);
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
     * Ends mouse focus suppression even when a drag finishes outside the trigger.
     * Passes exit coordinates so the pointer can cross the gap to the panel.
     */
    protected onPointerLeave(event: PointerEvent): void {
        if (event.pointerType !== 'mouse') {
            return;
        }
        this.pointerFocus = false;
        if (this.root()?.getTriggerElement() === this.target()) {
            this.root()?.onTriggerPointerLeave(event);
        }
    }

    /**
     * A press suppresses the next focus-triggered opening and cancels a pending tooltip. With
     * `closeOnClick=false`, an open tooltip can remain visible.
     */
    protected onPointerDown(event: PointerEvent): void {
        this.touchRequest = event.pointerType === 'touch' && this.touchHelp() && !this.expanded();
        this.pointerFocus = true;
        this.dismissOnPress();
    }

    /**
     * A cancelled gesture produces no click to release the focus guard.
     */
    protected onPointerCancel(): void {
        this.touchRequest = false;
        this.pointerFocus = false;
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
     * Release the pointer guard even for cancelled clicks. WebKit can leave a clicked
     * button unfocused, so no focusout event precedes the next keyboard visit.
     */
    protected onClick(event: MouseEvent): void {
        this.pointerFocus = false;
        const help = this.touchRequest;
        this.touchRequest = false;
        if (help && !this.isDisabled() && !event.defaultPrevented) {
            this.root()?.onTriggerFocus(this.target() ?? undefined, {
                closeDelay: this.closeDelay(),
            });
            this.target()?.focus({ preventScroll: true });
        } else if (!event.defaultPrevented) {
            this.dismissOnPress();
        }
    }

    /**
     * A press always cancels a pending hover. Only an already visible panel can stay open
     * when the trigger opts out of dismissal. Disabled triggers share no press behavior.
     */
    private dismissOnPress(): void {
        const root = this.root();
        if (!root || this.isDisabled()) {
            return;
        }
        if (this.closeOnClick() || !root.isOpen()) {
            root.forceClose();
        }
    }

    /**
     * Escape closes only the tooltip, leaving an enclosing dialog open. Any key clears focus
     * suppression from a previous mouse action.
     */
    protected onKeydown(event: KeyboardEvent): void {
        this.pointerFocus = false;
        if (event.key === 'Escape' && !event.defaultPrevented && !this.isDisabled()) {
            if (this.expanded()) {
                event.preventDefault();
                event.stopPropagation();
            }
            this.root()?.forceClose();
        }
    }
}

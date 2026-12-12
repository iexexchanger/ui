import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    output,
    signal,
    untracked,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { isPointerInTransit } from '../../core/overlay/pointer-transit';
import { isDomNode } from '../../utils';

/**
 * Manages a link preview on hover and keyboard focus.
 *
 * The card leaves focus and link navigation intact. Delays prevent accidental opening. A
 * time-limited pointer corridor lets the mouse cross the gap without keeping the card open
 * indefinitely. In controlled mode, `openChange` requests a change and the card waits for `open`
 * to update.
 */
@Component({
    selector: 'ui-hover-card',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    host: {
        'data-slot': 'hover-card',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-disabled]': 'disabled() ? "" : null',
    },
    exportAs: 'uiHoverCard',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiHoverCardComponent implements OnInit, OnDestroy {
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly destroyRef = inject(DestroyRef);
    private readonly contentId = inject(UiIdGenerator).getId('ui-hover-card-content-');
    private readonly internalOpen = signal(false);
    private readonly triggers = new Set<HTMLElement>();
    private readonly activeTrigger = signal<HTMLElement | null>(null);
    private panel: HTMLElement | null = null;
    private triggerHovered = false;
    private triggerFocused = false;
    private contentHovered = false;
    private selectingText = false;
    private openTimer: ReturnType<typeof setTimeout> | null = null;
    private closeTimer: ReturnType<typeof setTimeout> | null = null;
    private stopTransit: (() => void) | null = null;

    /**
     * External state takes precedence. Set to `null` for internal state management.
     */
    readonly open = input<boolean | null>(null);
    readonly openChange = output<boolean>();
    readonly defaultOpen = input(false, { transform: booleanAttribute });
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Delays in milliseconds. Each trigger can override both values. Zero is valid. `NaN` and
     * infinities fall back to the default delay.
     */
    readonly openDelay = input(600);
    readonly closeDelay = input(300);
    private activeCloseDelay: number | null = null;
    readonly isOpen = computed(() => !this.disabled() && (this.open() ?? this.internalOpen()));

    /**
     * Disabling the card cancels pending opens. The effect releases resources so the computed
     * state remains free of side effects.
     */
    constructor() {
        effect(() => {
            if (this.disabled()) {
                untracked(() => this.forceClose());
            }
        });
    }

    /**
     * Captures `defaultOpen` once after input initialization.
     */
    ngOnInit(): void {
        this.internalOpen.set(this.defaultOpen());
    }

    /**
     * Releases timers and DOM references when the root component is destroyed.
     */
    ngOnDestroy(): void {
        this.cancelOpen();
        this.cancelClose();
        this.clearTransit();
        this.triggers.clear();
        this.panel = null;
        this.activeTrigger.set(null);
    }

    /**
     * Returns the current disabled state for the trigger directive.
     */
    isDisabled(): boolean {
        return this.disabled();
    }

    /**
     * Returns a stable ID for the shared panel.
     */
    getContentId(): string {
        return this.contentId;
    }

    /**
     * Exposes the root host for compatibility with existing integrations.
     */
    getHostElement(): HTMLElement {
        return this.hostElement;
    }

    /**
     * Returns the active trigger. Reading its signal keeps the portal position up to date.
     */
    getTriggerElement(): HTMLElement | null {
        return this.activeTrigger();
    }

    /**
     * Registers another trigger without replacing the selected anchor.
     */
    registerTrigger(element: HTMLElement): void {
        this.triggers.add(element);
        if (!this.activeTrigger()) {
            this.activeTrigger.set(element);
        }
    }

    /**
     * Closes the removed trigger's preview and releases the element reference.
     */
    unregisterTrigger(element: HTMLElement): void {
        this.triggers.delete(element);
        if (this.activeTrigger() === element) {
            this.forceClose();
            this.activeTrigger.set(this.triggers.values().next().value ?? null);
        }
    }

    /**
     * Tracks the mounted panel to calculate the pointer corridor. External dismissal clears hover
     * and text selection state so a reopened card starts with no stale interactions.
     */
    registerPanel(panel: HTMLElement | null): void {
        this.panel = panel;
        if (!panel) {
            this.clearTransit();
            this.contentHovered = false;
            this.selectingText = false;
        }
    }

    /**
     * Treats clicks on registered triggers as internal. The trigger closes the preview and allows
     * normal link navigation.
     */
    shouldCloseFromOutsidePointer(event: MouseEvent): boolean {
        const target = event.target;
        return (
            this.isOpen() &&
            (!isDomNode(target) || ![...this.triggers].some((trigger) => trigger.contains(target)))
        );
    }

    /**
     * Schedules a hover preview anchored to the trigger under the mouse.
     */
    onTriggerPointerEnter(element?: HTMLElement, delay?: number, closeDelay?: number): void {
        if (this.disabled()) {
            return;
        }
        this.activateTrigger(element, closeDelay);
        this.triggerHovered = true;
        this.scheduleOpen(delay);
    }

    /**
     * Schedules dismissal and tracks movement across the gap toward the panel.
     */
    onTriggerPointerLeave(event?: PointerEvent): void {
        this.triggerHovered = false;
        this.scheduleClose();
        if (event && this.panel && this.isOpen()) {
            this.trackTransit(event, this.panel);
        }
    }

    /**
     * Opens the preview after the same delay on keyboard focus. The link retains focus and the
     * panel stays out of the tab order.
     */
    onTriggerFocus(element?: HTMLElement, delay?: number, closeDelay?: number): void {
        if (this.disabled()) {
            return;
        }
        this.activateTrigger(element, closeDelay);
        this.triggerFocused = true;
        this.scheduleOpen(delay);
    }

    /**
     * Clears the keyboard focus state and cancels any pending open that is no longer needed.
     */
    onTriggerBlur(): void {
        this.triggerFocused = false;
        this.scheduleClose();
    }

    /**
     * Keeps the panel open while the pointer hovers over its content or selects text.
     */
    onContentPointerEnter(): void {
        this.contentHovered = true;
        this.cancelClose();
        this.clearTransit();
    }

    /**
     * Allows the pointer to cross the gap back to the original link.
     */
    onContentPointerLeave(event?: PointerEvent): void {
        this.contentHovered = false;
        this.scheduleClose();
        const trigger = this.activeTrigger();
        if (event && trigger) {
            this.trackTransit(event, trigger);
        }
    }

    /**
     * Keeps the card open during text selection until the user releases the mouse button.
     */
    setSelectingText(selecting: boolean): void {
        this.selectingText = selecting;
        if (selecting) {
            this.cancelClose();
        } else {
            this.scheduleClose();
        }
    }

    /**
     * Closes on Escape, a press, or an outside interaction and clears all timers.
     */
    forceClose(): void {
        this.cancelOpen();
        this.cancelClose();
        this.clearTransit();
        this.triggerHovered = false;
        this.triggerFocused = false;
        this.contentHovered = false;
        this.selectingText = false;
        this.setOpen(false);
    }

    /**
     * Selects the active link and stores its custom close delay. A `null` value continues to
     * inherit the root's current `closeDelay`.
     */
    private activateTrigger(element?: HTMLElement, closeDelay?: number): void {
        this.clearTransit();
        this.cancelClose();
        if (element && this.triggers.has(element)) {
            this.activeTrigger.set(element);
        }
        this.activeCloseDelay = closeDelay ?? null;
    }

    /**
     * Schedules at most one open timer and rechecks the state when it fires.
     */
    private scheduleOpen(delay?: number): void {
        this.cancelOpen();
        this.cancelClose();
        if (this.isOpen()) {
            return;
        }
        this.openTimer = setTimeout(
            () => {
                this.openTimer = null;
                if (!this.disabled() && (this.triggerHovered || this.triggerFocused)) {
                    this.setOpen(true);
                }
            },
            this.delay(delay ?? this.openDelay(), 600),
        );
    }

    /**
     * Closes after the pointer leaves unless focus or text selection keeps the panel open.
     */
    private scheduleClose(): void {
        if (
            this.triggerHovered ||
            this.triggerFocused ||
            this.contentHovered ||
            this.selectingText
        ) {
            return;
        }
        this.cancelOpen();
        this.cancelClose();
        this.closeTimer = setTimeout(
            () => {
                this.closeTimer = null;
                this.clearTransit();
                this.setOpen(false);
            },
            this.delay(this.activeCloseDelay ?? this.closeDelay(), 300),
        );
    }

    /**
     * Tracks the pointer only while it crosses the gap. Leaving the corridor removes the listener
     * immediately. Moving inside the triangle cancels the close timer. As with Tooltip, the
     * crossing window lasts 500 ms. Pausing in the gap releases the listener and starts the normal
     * `closeDelay` so the card cannot stay open indefinitely.
     *
     * @param event Exit coordinates from the source trigger or panel.
     * @param target Destination element the pointer may approach diagonally.
     */
    private trackTransit(event: PointerEvent, target: HTMLElement): void {
        this.clearTransit();
        const documentRef = target.ownerDocument;
        const origin = { x: event.clientX, y: event.clientY };
        const finish = (): void => {
            this.clearTransit();
            this.scheduleClose();
        };
        const move = (next: PointerEvent): void => {
            if (
                isPointerInTransit(
                    origin,
                    { x: next.clientX, y: next.clientY },
                    target.getBoundingClientRect(),
                )
            ) {
                this.cancelClose();
            } else {
                finish();
            }
        };
        const timeout = setTimeout(finish, 500);
        documentRef.addEventListener('pointermove', move, { passive: true });
        this.stopTransit = (): void => {
            clearTimeout(timeout);
            documentRef.removeEventListener('pointermove', move);
        };
    }

    /**
     * Reports only actual state changes and skips updates after the root is destroyed.
     */
    private setOpen(open: boolean): void {
        if (this.destroyRef.destroyed || (this.open() ?? this.internalOpen()) === open) {
            return;
        }
        if (this.open() === null) {
            this.internalOpen.set(open);
        }
        this.openChange.emit(open);
    }

    /**
     * Cancels a pending open when the pointer leaves or the component is destroyed.
     */
    private cancelOpen(): void {
        if (this.openTimer !== null) {
            clearTimeout(this.openTimer);
            this.openTimer = null;
        }
    }

    /**
     * Cancels dismissal when the pointer returns to the link or panel.
     */
    private cancelClose(): void {
        if (this.closeTimer !== null) {
            clearTimeout(this.closeTimer);
            this.closeTimer = null;
        }
    }

    /**
     * Removes just the temporary pointer corridor listener.
     */
    private clearTransit(): void {
        this.stopTransit?.();
        this.stopTransit = null;
    }

    /**
     * Accepts zero delay and rejects values unsuitable for a timer.
     */
    private delay(value: number, fallback: number): number {
        return Number.isFinite(value) ? Math.max(0, value) : fallback;
    }
}

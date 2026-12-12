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
import { UiTooltipProviderComponent } from './tooltip-provider.component';
import type { UiTooltipTriggerMode, UiTooltipTriggerOptions } from './tooltip.types';

/**
 * Manages a tooltip without taking focus or changing the button's accessible name. Signals hold UI
 * state. Timers and a temporary movement listener run only during active interaction. An external
 * open value takes precedence. In controlled mode, openChange requests the change and waits for the
 * owner to respond.
 */
@Component({
    selector: 'ui-tooltip',
    template: `
        <ng-content />
    `,
    styles: [':host { display: contents; }'],
    host: {
        'data-slot': 'tooltip',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-disabled]': 'disabled() ? "" : null',
    },
    exportAs: 'uiTooltip',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTooltipComponent implements OnInit, OnDestroy {
    private readonly provider = inject(UiTooltipProviderComponent, { optional: true });
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly destroyRef = inject(DestroyRef);
    private readonly contentId = inject(UiIdGenerator).getId('ui-tooltip-content-');
    private readonly internalOpen = signal(false);
    private readonly triggers = signal<readonly HTMLElement[]>([]);
    private readonly activeTrigger = signal<HTMLElement | null>(null);
    private panel: HTMLElement | null = null;
    private openTimer: ReturnType<typeof setTimeout> | null = null;
    private closeTimer: ReturnType<typeof setTimeout> | null = null;
    private stopTransit: (() => void) | null = null;
    private triggerHovered = false;
    private triggerFocused = false;
    private contentHovered = false;
    private clickPinned = false;
    private activeOptions: UiTooltipTriggerOptions = {};

    /**
     * Use null for internal state. The open and openChange pair supports two-way signal binding.
     * The component reads defaultOpen only during initialization.
     */
    readonly open = input<boolean | null>(null);
    readonly openChange = output<boolean>();
    readonly defaultOpen = input(false, { transform: booleanAttribute });
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly triggerMode = input<UiTooltipTriggerMode>('hover');

    /**
     * An external ID selects a trigger for a shared tooltip. Use undefined to follow the current
     * interaction or null to clear the anchor explicitly.
     */
    readonly triggerId = input<string | null | undefined>(undefined);
    readonly defaultTriggerId = input<string | null>(null);
    readonly triggerIdChange = output<string | null>();

    /**
     * Root delays preserve iEX UI compatibility. Resolve delays in order from the trigger, delay,
     * legacy delayDuration, the provider, and finally the Base UI default.
     */
    readonly delay = input<number | null>(null);
    readonly delayDuration = input<number | null>(null);
    readonly closeDelay = input<number | null>(null);
    readonly disableHoverablePopup = input<boolean | null, unknown>(null, {
        transform: nullableBoolean,
    });
    readonly disableHoverableContent = input(false, { transform: booleanAttribute });
    readonly hoverable = computed(
        () =>
            !(
                this.disableHoverablePopup() ??
                (this.disableHoverableContent() ||
                    this.provider?.disableHoverableContent() ||
                    false)
            ),
    );
    readonly isOpen = computed(() => !this.disabled() && (this.open() ?? this.internalOpen()));

    /**
     * Disabling the tooltip or closing it externally releases interaction resources. Programmatic
     * opening also synchronizes the group.
     */
    constructor() {
        effect(() => {
            const open = this.isOpen();
            const disabled = this.disabled();
            untracked(() => {
                if (disabled) {
                    this.forceClose();
                }
                if (open) {
                    this.provider?.activate(this, () => this.forceClose());
                } else {
                    this.provider?.release(this);
                }
            });
        });
        effect(() => {
            if (!this.hoverable()) {
                untracked(() => {
                    this.contentHovered = false;
                    this.clearTransit();
                    this.scheduleClose();
                });
            }
        });
        effect(() => {
            const externalOpen = this.open();
            if (externalOpen === false) {
                untracked(() => this.clearInteraction());
            }
        });
    }

    /**
     * Applies initial state once Angular has set the inputs.
     */
    ngOnInit(): void {
        this.internalOpen.set(this.defaultOpen());
    }

    /**
     * Cancels pending actions and releases all DOM and provider references.
     */
    ngOnDestroy(): void {
        this.clearInteraction();
        this.provider?.release(this);
        this.triggers.set([]);
        this.activeTrigger.set(null);
        this.panel = null;
    }

    /**
     * Returns a panel ID that stays stable within the application and during SSR.
     */
    getContentId(): string {
        return this.contentId;
    }

    /**
     * Keeps the host publicly accessible for existing integrations.
     */
    getHostElement(): HTMLElement {
        return this.hostElement;
    }

    /**
     * Selects the external or most recently active anchor. Reading the signal repositions the
     * portal when a button is removed, replaced, or selected programmatically.
     */
    getTriggerElement(): HTMLElement | null {
        const id = this.triggerId();
        if (id !== undefined) {
            return this.triggers().find((trigger) => trigger.id === id) ?? null;
        }
        return this.activeTrigger();
    }

    /**
     * Registers a button without disturbing the current selection. Use defaultTriggerId to open a
     * shared tooltip next to a specific button immediately.
     */
    registerTrigger(element: HTMLElement): void {
        if (this.triggers().includes(element)) {
            return;
        }
        this.triggers.update((items) => [...items, element]);
        if (!this.activeTrigger() || element.id === this.defaultTriggerId()) {
            this.activeTrigger.set(element);
        }
    }

    /**
     * Closes the tooltip when its anchor is removed and releases the detached node.
     */
    unregisterTrigger(element: HTMLElement): void {
        const wasActive = this.getTriggerElement() === element;
        this.triggers.update((items) => items.filter((item) => item !== element));
        if (wasActive) {
            this.forceClose();
        }
        if (this.activeTrigger() === element) {
            this.activeTrigger.set(this.triggers()[0] ?? null);
        }
    }

    /**
     * Retains panel geometry while the mouse crosses the gap. Detaching an old portal leaves a
     * newly scheduled opening intact.
     */
    registerPanel(panel: HTMLElement | null): void {
        this.panel = panel;
        if (!panel) {
            this.clearTransit();
            this.contentHovered = false;
        }
    }

    /**
     * Opens on hover using the active button and group settings.
     */
    onTriggerPointerEnter(element?: HTMLElement, options: UiTooltipTriggerOptions = {}): void {
        if (this.disabled() || this.triggerMode() === 'click') {
            return;
        }
        this.activateTrigger(element, options);
        this.triggerHovered = true;
        this.cancelOpen();
        if (this.isOpen()) {
            return;
        }
        const delay = this.duration(
            options.delay ??
                this.delay() ??
                this.delayDuration() ??
                this.provider?.resolvedDelay() ??
                600,
            600,
        );
        const wait = this.provider?.getDelay(delay) ?? delay;
        if (wait === 0) {
            this.setOpen(true);
        } else {
            this.openTimer = setTimeout(() => {
                this.openTimer = null;
                if (this.triggerHovered && !this.disabled()) {
                    this.setOpen(true);
                }
            }, wait);
        }
    }

    /**
     * Starts the delay when the mouse stops, matching Base UI. Once the tooltip opens or is
     * canceled, further pointer movement creates no timers.
     */
    onTriggerPointerMove(): void {
        if (this.openTimer !== null && this.triggerHovered) {
            this.onTriggerPointerEnter(this.getTriggerElement() ?? undefined, this.activeOptions);
        }
    }

    /**
     * Cancels a pending opening. For an open panel, tracks the pointer path between the button and
     * the text to keep the tooltip visible across the four-pixel gap.
     */
    onTriggerPointerLeave(event?: PointerEvent): void {
        this.triggerHovered = false;
        this.cancelOpen();
        if (event && this.panel && this.isOpen() && this.hoverable()) {
            this.trackTransit(event, this.panel);
        } else {
            this.scheduleClose();
        }
    }

    /**
     * Keyboard focus opens the tooltip immediately. The directive checks focus visibility on the
     * actual element.
     */
    onTriggerFocus(element?: HTMLElement, options: UiTooltipTriggerOptions = {}): void {
        if (this.disabled() || this.triggerMode() === 'click') {
            return;
        }
        this.activateTrigger(element, options);
        this.triggerFocused = true;
        this.cancelOpen();
        this.setOpen(true);
    }

    /**
     * Releases the previous button's hold on the tooltip when focus leaves.
     */
    onTriggerBlur(): void {
        this.triggerFocused = false;
        this.scheduleClose();
    }

    /**
     * By default, activation closes the tooltip and allows the button action. The legacy click and
     * both modes also let a press pin the tooltip.
     */
    onTriggerClick(element?: HTMLElement, closeOnClick = true): void {
        if (this.disabled()) {
            return;
        }
        if (this.triggerMode() === 'hover') {
            if (closeOnClick) {
                this.forceClose();
            }
            return;
        }
        this.activateTrigger(element, {});
        this.cancelOpen();
        this.clickPinned = !this.clickPinned;
        this.setOpen(this.clickPinned);
    }

    /**
     * Keeps the tooltip open while the pointer is over its content unless explicitly disabled.
     */
    onContentPointerEnter(): void {
        if (this.hoverable()) {
            this.contentHovered = true;
            this.cancelClose();
            this.clearTransit();
        }
    }

    /**
     * Allows the mouse to return to the button along the same safe path.
     */
    onContentPointerLeave(event?: PointerEvent): void {
        this.contentHovered = false;
        const trigger = this.getTriggerElement();
        if (event && trigger && this.hoverable()) {
            this.trackTransit(event, trigger);
        } else {
            this.scheduleClose();
        }
    }

    /**
     * Closes on an outside press. Registered triggers handle their own presses.
     */
    shouldCloseFromOutsidePointer(event: MouseEvent): boolean {
        const target = event.target;
        return (
            this.isOpen() &&
            (!isDomNode(target) || !this.triggers().some((trigger) => trigger.contains(target)))
        );
    }

    /**
     * Closes the tooltip and cancels all pending actions. Programmatic closing follows the same
     * path as Escape, a press, or disabling the component.
     */
    forceClose(): void {
        this.clearInteraction();
        this.setOpen(false);
    }

    /**
     * Selects a button and clears any hold from the previous interaction.
     */
    private activateTrigger(
        element: HTMLElement | undefined,
        options: UiTooltipTriggerOptions,
    ): void {
        this.clearTransit();
        this.cancelClose();
        if (element && this.triggers().includes(element)) {
            const changed = this.activeTrigger() !== element;
            if (changed) {
                this.activeTrigger.set(element);
                this.triggerFocused = false;
                this.contentHovered = false;
            }
            if (changed || (this.triggerId() !== undefined && this.triggerId() !== element.id)) {
                this.triggerIdChange.emit(element.id || null);
            }
        }
        this.activeOptions = options;
    }

    /**
     * Schedules a single close only when nothing is keeping the tooltip open. A zero delay changes
     * state synchronously.
     */
    private scheduleClose(): void {
        if (this.triggerHovered || this.triggerFocused || this.contentHovered || this.clickPinned) {
            return;
        }
        this.cancelOpen();
        this.cancelClose();
        const wait = this.duration(
            this.activeOptions.closeDelay ?? this.closeDelay() ?? this.provider?.closeDelay() ?? 0,
            0,
        );
        if (wait === 0) {
            this.setOpen(false);
        } else {
            this.closeTimer = setTimeout(() => {
                this.closeTimer = null;
                this.setOpen(false);
            }, wait);
        }
    }

    /**
     * Tracks the mouse only while it moves toward the target rectangle. Moving off course removes
     * the listener and starts normal closing. A separate one-shot timer limits how long the tooltip
     * can stay open over the gap.
     */
    private trackTransit(event: PointerEvent, target: HTMLElement): void {
        this.clearTransit();
        this.cancelClose();
        const documentRef = target.ownerDocument;
        const origin = { x: event.clientX, y: event.clientY };
        const finish = (): void => {
            this.clearTransit();
            this.scheduleClose();
        };
        const move = (next: PointerEvent): void => {
            if (
                !isPointerInTransit(
                    origin,
                    { x: next.clientX, y: next.clientY },
                    target.getBoundingClientRect(),
                )
            ) {
                finish();
            }
        };
        const timeout = setTimeout(finish, 500);
        documentRef.addEventListener('pointermove', move, { passive: true });
        this.stopTransit = () => {
            clearTimeout(timeout);
            documentRef.removeEventListener('pointermove', move);
        };
    }

    /**
     * Notifies the owner only when state changes. In controlled mode, the internal signal never
     * overrides the supplied open value.
     */
    private setOpen(open: boolean): void {
        if (this.destroyRef.destroyed || (this.open() ?? this.internalOpen()) === open) {
            return;
        }
        if (this.open() === null) {
            this.internalOpen.set(open);
        }
        if (open) {
            this.provider?.activate(this, () => this.forceClose());
        } else {
            this.provider?.release(this);
        }
        this.openChange.emit(open);
    }

    /**
     * Clears all reasons to keep the tooltip open and releases resources for the current
     * interaction.
     */
    private clearInteraction(): void {
        this.cancelOpen();
        this.cancelClose();
        this.clearTransit();
        this.triggerHovered = false;
        this.triggerFocused = false;
        this.contentHovered = false;
        this.clickPinned = false;
    }

    /**
     * Cancels a pending opening on pointer exit, press, or teardown.
     */
    private cancelOpen(): void {
        if (this.openTimer !== null) {
            clearTimeout(this.openTimer);
            this.openTimer = null;
        }
    }

    /**
     * Cancels a pending close when the pointer returns to the tooltip.
     */
    private cancelClose(): void {
        if (this.closeTimer !== null) {
            clearTimeout(this.closeTimer);
            this.closeTimer = null;
        }
    }

    /**
     * Removes the temporary movement listener and clears its timeout.
     */
    private clearTransit(): void {
        this.stopTransit?.();
        this.stopTransit = null;
    }

    /**
     * Normalizes a numeric delay to a safe, nonnegative value.
     */
    private duration(value: number, fallback: number): number {
        return Number.isFinite(value) ? Math.min(2_147_483_647, Math.max(0, value)) : fallback;
    }
}

/**
 * Accepts a bare boolean attribute while reserving null for inheritance from the provider. The
 * string "false" keeps hover enabled.
 */
function nullableBoolean(value: unknown): boolean | null {
    return value === null || value === undefined ? null : booleanAttribute(value);
}

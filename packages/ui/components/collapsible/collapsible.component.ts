import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    inject,
    input,
    output,
    signal,
} from '@angular/core';
import type { OnInit } from '@angular/core';
import { cn } from '../../utils';
import { UiCollapsibleChangeEvent } from './collapsible.types';
import type { UiCollapsibleChangeReason, UiCollapsibleTransitionStatus } from './collapsible.types';

/**
 * Coordinates the panel and its triggers. Without an `open` binding, the component reads
 * `defaultOpen` once and manages state locally. With `open` bound, the caller decides whether to
 * accept `openChange`. This keeps canceled requests in sync with the external model. Closing from
 * inside preserves the original opening trigger.
 */
@Component({
    selector: 'ui-collapsible, [uiCollapsible]',
    template: `
        <ng-content />
    `,
    exportAs: 'uiCollapsible',
    host: {
        'data-slot': 'collapsible',
        '[attr.id]': 'getRootId()',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-open]': 'isOpen() ? "" : null',
        '[attr.data-closed]': 'isOpen() ? null : ""',
        '[attr.data-disabled]': 'disabled() ? "" : null',
        '[attr.data-starting-style]': 'transitionStatus() === "starting" ? "" : null',
        '[attr.data-ending-style]': 'transitionStatus() === "ending" ? "" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCollapsibleComponent implements OnInit {
    readonly id = input<string | null>(null);
    readonly className = input<string>('', { alias: 'class' });
    readonly defaultOpen = input(false, { transform: booleanAttribute });
    readonly open = input<boolean | null>(null);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly openChange = output<boolean>();
    readonly openChangeDetails = output<UiCollapsibleChangeEvent>();

    private readonly fallbackId = inject(UiIdGenerator).getId('ui-collapsible-');
    private readonly internalOpen = signal(false);
    private readonly phase = signal<UiCollapsibleTransitionStatus>('idle');
    private readonly panelId = signal<(() => string) | null>(null);
    private readonly triggers = new Map<HTMLElement, () => boolean>();
    private activeTrigger: HTMLElement | null = null;

    readonly isOpen = computed<boolean>(() => this.open() ?? this.internalOpen());
    readonly transitionStatus = this.phase.asReadonly();
    readonly hasPanel = computed<boolean>(() => this.panelId() !== null);
    protected readonly hostClass = computed<string>(() => cn('block', this.className()));

    /**
     * Captures the initial uncontrolled state after binding inputs. Later `defaultOpen` changes
     * never reset the user's choice.
     */
    ngOnInit(): void {
        this.internalOpen.set(this.defaultOpen());
    }

    /**
     * Returns a stable root ID within the Angular application. The ID service keeps counters
     * separate across SSR requests.
     */
    getRootId(): string {
        return this.id() ?? this.fallbackId;
    }

    /**
     * Returns the first mounted trigger's ID. Retained for callers that add their own ARIA
     * relationships.
     */
    getTriggerId(): string {
        return this.triggers.keys().next().value?.id ?? `${this.getRootId()}-trigger`;
    }

    /**
     * Returns the panel's actual ID, including custom values. A stable fallback supports external
     * references before registration.
     */
    getContentId(): string {
        return this.panelId()?.() ?? this.getDefaultContentId();
    }

    /**
     * Provides the panel's default ID separately to avoid reading its registered ID recursively.
     */
    getDefaultContentId(): string {
        return `${this.getRootId()}-content`;
    }

    /**
     * Preserves the existing root disabled check. Programmatic control remains available when user
     * activation is disabled.
     */
    isDisabled(): boolean {
        return this.disabled();
    }

    /**
     * Requests a toggle without simulating a user event. A controlled owner can accept or reject
     * the request.
     */
    toggle(): void {
        this.requestOpenChange(!this.isOpen());
    }

    /**
     * Requests opening through the same cancelable path as the trigger. Repeated requests for an
     * open panel emit no extra events.
     */
    openCollapsible(): void {
        this.requestOpenChange(true);
    }

    /**
     * Requests closing while leaving control with the external owner. The panel finishes its CSS
     * transition before releasing content.
     */
    closeCollapsible(): void {
        this.requestOpenChange(false);
    }

    /**
     * Notifies the caller before updating local state. Call `cancel()` on `openChangeDetails` to
     * reject a change. Only accepted requests reach `openChange` and the `[(open)]` binding.
     *
     * @param open Requested visibility.
     * @param reason What initiated the request.
     * @param event Browser event for a user action.
     * @param trigger Initiating element. The opening button is used to restore focus.
     * @returns Whether the request passed cancellation. A bound `open` confirms it separately.
     */
    requestOpenChange(
        open: boolean,
        reason: UiCollapsibleChangeReason = 'none',
        event: Event | null = null,
        trigger: HTMLElement | null = null,
    ): boolean {
        if (open === this.isOpen()) {
            return true;
        }
        const details = new UiCollapsibleChangeEvent(open, reason, event, trigger);
        this.openChangeDetails.emit(details);
        if (details.isCanceled) {
            return false;
        }
        if (open && trigger) {
            this.activeTrigger = trigger;
        }
        if (this.open() === null) {
            this.internalOpen.set(open);
        }
        this.openChange.emit(open);
        return true;
    }

    /**
     * Registers the panel and returns a cleanup function for that registration. Tracking its ID
     * keeps `aria-controls` current when the input changes.
     */
    registerPanel(readId: () => string): () => void {
        this.panelId.set(readId);
        return (): void => {
            if (this.panelId() === readId) {
                this.panelId.set(null);
                this.phase.set('idle');
            }
        };
    }

    /**
     * Registers a trigger for focus restoration after closing. Cleanup releases references to
     * removed DOM elements.
     */
    registerTrigger(element: HTMLElement, disabled: () => boolean): () => void {
        this.triggers.set(element, disabled);
        return (): void => {
            this.triggers.delete(element);
            if (this.activeTrigger === element) {
                this.activeTrigger = null;
            }
        };
    }

    /**
     * Restores focus to the opening button or another external trigger if the original is hidden or
     * unavailable. Leaves unrelated focus untouched.
     *
     * @param panel Content about to become inaccessible to keyboard users.
     */
    restoreFocus(panel: HTMLElement): void {
        if (!panel.contains(panel.ownerDocument.activeElement)) {
            return;
        }
        const opener = this.activeTrigger;
        if (opener && this.focusOutside(opener, panel)) {
            return;
        }
        for (const trigger of this.triggers.keys()) {
            if (trigger !== opener && this.focusOutside(trigger, panel)) {
                return;
            }
        }
    }

    /**
     * Checks trigger ownership and whether `focus()` succeeded. This accounts for CSS and hidden
     * ancestors without measuring layout.
     *
     * @param trigger Candidate registered with this root.
     * @param panel Closing panel, including its own close button.
     * @returns Whether the trigger received focus in its document.
     */
    private focusOutside(trigger: HTMLElement, panel: HTMLElement): boolean {
        const disabled = this.triggers.get(trigger);
        // Disabling the root marks every trigger `aria-disabled` but keeps them in the tab order.
        // If just one is disabled, prefer another enabled trigger.
        if (
            !disabled ||
            (!this.disabled() && disabled()) ||
            !trigger.isConnected ||
            panel.contains(trigger) ||
            trigger.matches(':disabled') ||
            trigger.closest('[hidden], [inert]')
        ) {
            return false;
        }
        trigger.focus({ preventScroll: true });
        return trigger.ownerDocument.activeElement === trigger;
    }

    /**
     * Exposes the panel phase on the root for custom CSS selectors without emitting another
     * `openChange`.
     */
    setTransitionStatus(status: UiCollapsibleTransitionStatus): void {
        this.phase.set(status);
    }
}

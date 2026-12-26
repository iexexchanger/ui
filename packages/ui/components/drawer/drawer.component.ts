import { UiChanges, type UiSaveChanges } from '../../core/behavior/changes';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    booleanAttribute,
    computed,
    inject,
    input,
    model,
    output,
    signal,
} from '@angular/core';
import type { UiDrawerController } from './drawer-controller';
import { UiDrawerChangeEvent } from './drawer.types';
import type {
    UiDrawerChangeReason,
    UiDrawerModal,
    UiDrawerSnapPoint,
    UiDrawerSwipeDirection,
    UiDrawerVariant,
} from './drawer.types';

/**
 * Owns the drawer's public state and accessible labels.
 *
 * Changes pass through a cancelable event before updating the model. The content controller
 * owns DOM, focus, and animation, so the root also works during SSR before a portal exists.
 */
@Component({
    selector: 'ui-drawer',
    providers: [UiChanges],
    template: '<ng-content />',
    exportAs: 'uiDrawer',
    host: {
        'data-slot': 'drawer',
        style: 'display: contents',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-disabled]': 'disabled() ? "" : null',
        '[attr.data-swipe-direction]': 'resolvedSwipeDirection()',
        '[attr.data-variant]': 'variant()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerComponent {
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-drawer-');
    readonly parent = inject(UiDrawerComponent, { optional: true, skipSelf: true });
    private readonly triggers = new Set<HTMLElement>();
    private activeTrigger: HTMLElement | null = null;
    private controller: UiDrawerController | null = null;
    private readonly titleId = signal<(() => string) | null>(null);
    private readonly descriptionId = signal<(() => string) | null>(null);

    /**
     * Common base for content, title, and description IDs. Defaults to an ID from the current
     * Angular application.
     */
    readonly id = input<string | null>(null);
    readonly defaultOpen = input(false, { transform: booleanAttribute });
    readonly open = model<boolean | null>(null);
    /**
     * Request confirmation before dismissing a dirty editor. Defaults to false.
     * Direct writes to the controlled open binding remain authoritative.
     */
    readonly unsavedChanges = input(false, { transform: booleanAttribute });
    /**
     * Optional persistence callback. Return true only after the edit is safely saved.
     */
    readonly saveChanges = input<UiSaveChanges>();
    /**
     * Supply an edit counter for programmatic changes during a pending save.
     * Native input and change events inside the panel are tracked automatically.
     */
    readonly editRevision = input<unknown>();
    private readonly changes = inject(UiChanges);

    /**
     * Scope change tracking to this panel and release it with the root view.
     */
    constructor() {
        this.changes.bindVisibility(computed(() => this.isOpen()));
        this.changes.register({ dirty: this.unsavedChanges, save: this.saveChanges, revision: this.editRevision }, inject(DestroyRef));
    }
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * `inset` keeps a margin and `default` sits flush against the viewport. Gestures and the
     * handle are configured separately. Nested drawers set their own variant explicitly.
     */
    readonly variant = input<UiDrawerVariant>('inset');

    /**
     * Dismissal gesture and panel edge. Defaults to a bottom drawer that swipes down.
     */
    readonly swipeDirection = input<UiDrawerSwipeDirection>('down');
    readonly modal = input<UiDrawerModal>(true);
    /**
     * Shows the drag handle. Hidden by default on all sides.
     *
     * Can change while the drawer is open. Hiding the handle leaves content gestures enabled.
     * Configure `swipeToClose` on `UiDrawerContentComponent` to disable swipes or use
     * `data-base-ui-swipe-ignore` on a specific region.
     */
    readonly showSwipeHandle = input(false, { transform: booleanAttribute });
    readonly disablePointerDismissal = input(false, { transform: booleanAttribute });

    /**
     * Vertical snap points accept viewport fractions, pixel values, or `px` and `rem` strings.
     * The first declaration is the default starting point.
     */
    readonly snapPoints = input<readonly UiDrawerSnapPoint[]>([]);
    readonly defaultSnapPoint = input<UiDrawerSnapPoint | null | undefined>(undefined);
    readonly snapPoint = model<UiDrawerSnapPoint | null | undefined>(undefined);
    readonly snapToSequentialPoints = input(false, { transform: booleanAttribute });
    readonly openChangeDetails = output<UiDrawerChangeEvent<boolean>>();
    readonly snapPointChangeDetails = output<UiDrawerChangeEvent<UiDrawerSnapPoint | null>>();
    readonly openChangeComplete = output<boolean>();

    /**
     * Temporary settings apply to one close cycle. Reopening clears the unmount restriction and
     * restores focus return.
     */
    readonly retainedOnClose = signal(false);
    readonly restoreFocus = signal(true);
    readonly isOpen = computed(() => this.open() ?? this.defaultOpen());
    readonly resolvedSnapPoint = computed(() =>
        this.snapPoint() === undefined
            ? (this.defaultSnapPoint() ?? this.snapPoints()[0] ?? null)
            : (this.snapPoint() ?? null),
    );
    readonly resolvedSwipeDirection = computed<UiDrawerSwipeDirection>(() => this.swipeDirection());

    /**
     * Returns the ID base using the current `id` input. All related ARIA attributes derive from
     * this value.
     */
    getRootId(): string {
        return this.id() ?? this.fallbackId;
    }

    /**
     * Returns the default control ID. Individual triggers can provide their own unique IDs.
     */
    getTriggerId(): string {
        return `${this.getRootId()}-trigger`;
    }

    /**
     * Provides the drawer ID for trigger `aria-controls` references. Recreating the portal
     * preserves this ID.
     */
    getContentId(): string {
        return `${this.getRootId()}-content`;
    }

    /**
     * Supplies a default title ID and registers it for the drawer's `aria-labelledby`
     * reference.
     */
    getFallbackTitleId(): string {
        return `${this.getRootId()}-title`;
    }

    /**
     * Supplies a default description ID. Omitting the description leaves no empty ARIA
     * reference.
     */
    getFallbackDescriptionId(): string {
        return `${this.getRootId()}-description`;
    }

    /**
     * Reads the registered title's current ID. A registered getter tracks ID changes even after
     * opening.
     */
    getRegisteredTitleId(): string | null {
        return this.titleId()?.() ?? null;
    }

    /**
     * Reads the current description ID for `aria-describedby` and returns `null` when the
     * description is removed.
     */
    getRegisteredDescriptionId(): string | null {
        return this.descriptionId()?.() ?? null;
    }

    /**
     * Registers another opener for this drawer. Multiple triggers coexist without overwriting
     * one another during template creation.
     *
     * @param element Mounted trigger.
     */
    registerTrigger(element: HTMLElement): void {
        this.triggers.add(element);
    }

    /**
     * Releases a destroyed trigger so focus restoration skips the removed node.
     *
     * @param element Trigger that has reached the end of its lifecycle.
     */
    unregisterTrigger(element: HTMLElement): void {
        this.triggers.delete(element);
        if (this.activeTrigger === element) {
            this.activeTrigger = null;
        }
    }

    /**
     * Prefers the trigger that last opened the drawer, then the first available fallback. The
     * controller uses it only to restore focus after animation.
     */
    getTriggerElement(): HTMLElement | null {
        return this.activeTrigger ?? Array.from(this.triggers)[0] ?? null;
    }

    /**
     * Registers the title without copying its reactive value.
     *
     * @param id Getter for the current title ID.
     */
    registerTitle(id: () => string): void {
        this.titleId.set(id);
    }

    /**
     * Removes only the matching title registration. Late teardown of an old title leaves its
     * replacement intact.
     *
     * @param id Getter supplied at registration.
     */
    unregisterTitle(id: () => string): void {
        if (this.titleId() === id) {
            this.titleId.set(null);
        }
    }

    /**
     * Registers the drawer description for assistive technology. Reading the getter tracks
     * input ID changes through signals.
     *
     * @param id Getter for the current description ID.
     */
    registerDescription(id: () => string): void {
        this.descriptionId.set(id);
    }

    /**
     * Removes the description only if the departing component still owns it. This preserves a
     * new registration when conditional content changes.
     *
     * @param id Value used at registration.
     */
    unregisterDescription(id: () => string): void {
        if (this.descriptionId() === id) {
            this.descriptionId.set(null);
        }
    }

    /**
     * Reports whether user actions can open the drawer. A programmatic `open` binding still
     * controls state when `disabled`.
     */
    isDisabled(): boolean {
        return this.disabled();
    }

    /**
     * Requests opening through the shared cancelable state change. Repeated requests for an
     * open drawer emit no additional event.
     */
    openDrawer(): void {
        this.requestOpenChange(true, 'imperative-action');
    }

    /**
     * Requests dismissal and decides whether to restore focus. Focus moves only after the exit
     * transition finishes.
     *
     * @param options Settings for this close operation. Focus returns by default.
     */
    closeDrawer(options: { restoreFocus?: boolean } = {}): void {
        const previous = this.restoreFocus();
        this.restoreFocus.set(options.restoreFocus !== false);
        if (!this.requestOpenChange(false, 'imperative-action')) {
            this.restoreFocus.set(previous);
        }
    }

    /**
     * Toggles the drawer programmatically through the cancelable event. Opening follows the
     * same restrictions as pressing the trigger.
     */
    toggleDrawer(): void {
        this.requestOpenChange(!this.isOpen(), 'imperative-action');
    }

    /**
     * Validates and commits an open or close request. The handler can call `cancel()` before
     * the model updates.
     *
     * @param value Requested drawer state.
     * @param reason Action reason exposed to the caller's handler.
     * @param event Original DOM event for a user-initiated change.
     * @param trigger Element opening the drawer in this cycle.
     * @returns `true` if the change was allowed and the model updated.
     */
    requestOpenChange(
        value: boolean,
        reason: UiDrawerChangeReason,
        event: Event | null = null,
        trigger: HTMLElement | null = null,
    ): boolean {
        if (value === this.isOpen() || (value && this.disabled())) {
            return false;
        }
        const restore = this.restoreFocus();
        if (!value && this.changes.defer(() => {
            const previous = this.restoreFocus();
            this.restoreFocus.set(restore);
            if (!this.commitOpenChange(value, reason, event, trigger)) {
                this.restoreFocus.set(previous);
            } else if (reason === 'swipe' && this.snapPoints().length > 0) {
                this.snapPoint.set(null);
            }
        })) return false;
        return this.commitOpenChange(value, reason, event, trigger);
    }

    /**
     * Preserve the original swipe or button reason and run the cancelable event exactly once.
     */
    private commitOpenChange(
        value: boolean, reason: UiDrawerChangeReason, event: Event | null, trigger: HTMLElement | null,
    ): boolean {
        const details = new UiDrawerChangeEvent(
            value,
            reason,
            event,
            trigger ?? this.getTriggerElement(),
        );
        this.openChangeDetails.emit(details);
        if (details.isCanceled) {
            return false;
        }
        if (value) {
            if (this.snapPoint() === null && this.snapPoints().length > 0) {
                this.snapPoint.set(undefined);
            }
            this.activeTrigger = trigger ?? this.getTriggerElement();
            this.restoreFocus.set(true);
        }
        this.retainedOnClose.set(!value && details.keepMounted);
        this.open.set(value);
        return true;
    }

    /**
     * Validates a snap point change and defers the write until the whole action is approved.
     * Canceling `openChangeDetails` during a dismissal swipe retains the previous point.
     *
     * @param value Selected snap point. `null` indicates gesture dismissal.
     * @param event Original gesture completion event.
     * @returns Commit function, or `null` if the caller canceled the change.
     */
    prepareSnapChange(value: UiDrawerSnapPoint | null, event: Event): (() => void) | null {
        const details = new UiDrawerChangeEvent(value, 'swipe', event, this.getTriggerElement());
        this.snapPointChangeDetails.emit(details);
        if (details.isCanceled) {
            return null;
        }
        return (): void => {
            this.snapPoint.set(value);
        };
    }

    /**
     * Stores the controller for this root's single content instance. Parent controllers link
     * nested drawers across portals.
     *
     * @param controller Active controller, or `null` when the content is destroyed.
     */
    setController(controller: UiDrawerController | null): void {
        this.controller = controller;
    }

    /**
     * Returns the controller for registering a nested drawer, or `null` until the content
     * mounts on the client.
     */
    getController(): UiDrawerController | null {
        return this.controller;
    }

    /**
     * Removes a closed drawer retained by `preventUnmountOnClose()`. An open drawer cannot be
     * removed accidentally.
     */
    unmount(): void {
        this.controller?.unmount();
    }

    /**
     * Checks the root's logical content before portal attachment. The controller checks its own
     * popup node for events on an open drawer.
     *
     * @param node DOM node to check.
     */
    contains(node: Node): boolean {
        return this.hostElement.contains(node);
    }
}

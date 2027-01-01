import { UiChanges, type UiSaveChanges } from '../../core/behavior/changes';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    input,
    model,
    signal,
} from '@angular/core';

import { UiIdGenerator } from '../../utils/id-generator';
import { uiLayerContainsNode } from '../../core/overlay';

import { UiDialogContext } from './dialog-context';
import type { UiDialogCloseOptions } from './dialog.types';

/**
 * Root of a declarative dialog using the iEX UI and Radix composition pattern.
 *
 * ```html
 * <ui-dialog>
 *     <button uiDialogTrigger>Open</button>
 *     <ui-dialog-content>...</ui-dialog-content>
 * </ui-dialog>
 * ```
 *
 * Use `defaultOpen` for local state or `[(open)]` for controlled state. The root supports
 * `disabled` and registers the trigger, title, and description. Closing restores focus to the
 * trigger unless the user has focused another window or external action. The shared
 * `UiDialogContext` gives titles, descriptions, and close controls the same behavior in declarative
 * and service dialogs.
 */
@Component({
    selector: 'ui-dialog',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: contents;
        }
    `],
    exportAs: 'uiDialog',
    providers: [
        UiChanges,
        {
            provide: UiDialogContext,
            useExisting: forwardRef(() => UiDialogComponent),
        },
    ],
    host: {
        'data-slot': 'dialog',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogComponent extends UiDialogContext {

    /**
     * Host element of the dialog root.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly destroyRef = inject(DestroyRef);
    private focusRevision = 0;

    /**
     * Explicit dialog ID for stable tests or server-rendered markup.
     */
    readonly id = input<string | null>(null);

    /**
     * Initial visibility in uncontrolled mode.
     */
    readonly defaultOpen = input(false, { transform: booleanAttribute });

    /**
     * Open state. Use `null` to defer to `defaultOpen` or bind `true` or `false` through `[(open)]`
     * to control visibility externally.
     */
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
        super();
        this.changes.bindVisibility(computed(() => this.isOpen()));
        this.changes.register({ dirty: this.unsavedChanges, save: this.saveChanges, revision: this.editRevision }, inject(DestroyRef));
    }

    /**
     * Disables both the trigger and programmatic opening.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Fallback ID for this instance.
     */
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-dialog-');

    /**
     * Registered trigger element.
     */
    private triggerElement: HTMLElement | null = null;
    private contentElement: HTMLElement | null = null;

    /**
     * ID of the registered title.
     */
    private readonly titleId = signal<string | null>(null);

    /**
     * ID of the registered description.
     */
    private readonly descriptionId = signal<string | null>(null);

    /**
     * Resolved root ID.
     */
    protected readonly rootId = computed<string>(() => {
        return this.id() ?? this.fallbackId;
    });

    /**
     * Returns the root element's ID.
     */
    public getRootId(): string {
        return this.rootId();
    }

    /**
     * Returns the trigger ID.
     */
    public getTriggerId(): string {
        return `${this.getRootId()}-trigger`;
    }

    /**
     * Returns the content panel ID.
     */
    public override getContentId(): string {
        return `${this.getRootId()}-content`;
    }

    /**
     * Returns the fallback ID for the title.
     */
    public override getFallbackTitleId(): string {
        return `${this.getRootId()}-title`;
    }

    /**
     * Returns the fallback ID for the description.
     */
    public override getFallbackDescriptionId(): string {
        return `${this.getRootId()}-description`;
    }

    /**
     * Returns the current title ID for `aria-labelledby`.
     */
    public override getRegisteredTitleId(): string | null {
        return this.titleId();
    }

    /**
     * Returns the current description ID for `aria-describedby`.
     */
    public override getRegisteredDescriptionId(): string | null {
        return this.descriptionId();
    }

    /**
     * Registers the opening trigger.
     *
     * @param element Trigger DOM element.
     */
    public registerTrigger(element: HTMLElement): void {
        this.triggerElement = element;
    }

    /**
     * Removes the trigger registration.
     *
     * @param element Previously registered trigger.
     */
    public unregisterTrigger(element: HTMLElement): void {
        if (this.triggerElement === element) {
            this.triggerElement = null;
        }
    }

    /**
     * Returns the registered trigger element.
     */
    public getTriggerElement(): HTMLElement | null {
        return this.triggerElement;
    }

    /** Preserves logical panel ownership after moving the panel into a portal. */
    public registerContent(element: HTMLElement): void {
        this.contentElement = element;
    }

    public unregisterContent(element: HTMLElement): void {
        if (this.contentElement === element) {
            this.contentElement = null;
        }
    }

    /**
     * Registers the title.
     *
     * @param id Title element ID.
     */
    public override registerTitle(id: string): void {
        this.titleId.set(id);
    }

    /**
     * Removes the title registration.
     *
     * @param id Registered title ID.
     */
    public override unregisterTitle(id: string): void {
        if (this.titleId() === id) {
            this.titleId.set(null);
        }
    }

    /**
     * Registers the description.
     *
     * @param id Description element ID.
     */
    public override registerDescription(id: string): void {
        this.descriptionId.set(id);
    }

    /**
     * Removes the description registration.
     *
     * @param id Registered description ID.
     */
    public override unregisterDescription(id: string): void {
        if (this.descriptionId() === id) {
            this.descriptionId.set(null);
        }
    }

    /**
     * Whether the dialog is open.
     */
    public override isOpen(): boolean {
        const current = this.open();

        if (current === null) {
            return this.defaultOpen();
        }

        return current;
    }

    /**
     * Whether the dialog is disabled.
     */
    public isDisabled(): boolean {
        return this.disabled();
    }

    /**
     * Opens the dialog.
     */
    public openDialog(): void {
        if (this.isDisabled() || this.isOpen()) {
            return;
        }

        this.open.set(true);
        this.focusRevision++;
    }

    /**
     * Closes the dialog and defers restoring focus to its trigger. Preserve focus in other windows
     * and on external controls. Reopening quickly cancels pending restoration.
     *
     * @param options Close behavior for this request.
     */
    public override closeDialog(options: UiDialogCloseOptions = {}): void {
        if (!this.isOpen()) {
            return;
        }

        if (this.changes.defer(() => this.finishClose(options))) return;
        this.finishClose(options);
    }

    /**
     * Commit only the approved close and keep the original focus restoration policy.
     */
    private finishClose(options: UiDialogCloseOptions): void {
        this.open.set(false);
        const revision = ++this.focusRevision;

        if (options.restoreFocus !== false) {
            queueMicrotask(() => this.restoreTriggerFocus(revision));
        }
    }

    /**
     * Restores focus from the panel, an anchored child, or the document after focus loss. Check
     * ownership at restoration time because synchronous code after `closeDialog` may have focused
     * an upper dialog or external button.
     *
     * @param revision Close sequence number used to reject stale focus requests.
     */
    private restoreTriggerFocus(revision: number): void {
        if (this.destroyRef.destroyed || revision !== this.focusRevision || this.isOpen()) {
            return;
        }
        const trigger = this.triggerElement;
        if (!trigger?.isConnected || trigger.closest('[inert]')) {
            return;
        }
        const documentRef = this.hostElement.ownerDocument;
        const active = documentRef.activeElement;
        const focusResetToDocument = active === documentRef.body || active === documentRef.documentElement;
        const focusRemainsInDialog = uiLayerContainsNode(this.contentElement, active);
        if (focusResetToDocument || focusRemainsInDialog) {
            trigger.focus({ preventScroll: true });
        }
    }

    /**
     * Toggles dialog visibility.
     */
    public toggleDialog(): void {
        if (this.isOpen()) {
            this.closeDialog();
            return;
        }

        this.openDialog();
    }

    /**
     * Checks whether a node belongs to this dialog.
     *
     * @param node Node to inspect.
     * @returns `true` if the node is inside the dialog root.
     */
    public contains(node: Node): boolean {
        return this.hostElement.contains(node) || this.contentElement?.contains(node) === true;
    }
}

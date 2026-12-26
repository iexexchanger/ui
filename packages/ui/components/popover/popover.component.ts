import { UiPanelTarget } from '../../core/overlay/adaptive';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    DestroyRef,
    booleanAttribute,
    computed,
    input,
    inject,
    model,
    signal,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';

/**
 * Owns the popover's shared state and the relationships between its parts.
 *
 * Tracks open and disabled states, trigger and content elements, and the ARIA IDs of the trigger,
 * content, title, and description. Also manages dismissal settings, outside scroll locking, and an
 * optional light backdrop.
 *
 * `UiPopoverContentComponent` handles positioning and rendering in the overlay.
 */
@Component({
    selector: 'ui-popover',
    providers: [UiPanelTarget],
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
    exportAs: 'uiPopover',
    host: {
        'data-slot': 'popover',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPopoverComponent implements OnChanges, OnInit {
    /**
     * Coordinates the root and its dynamically mounted modal content.
     */
    protected readonly panelTarget = inject(UiPanelTarget);
    /**
     * Identifies the surrounding dialog while this content is hosted in a modal panel.
     */
    readonly modalPanel = this.panelTarget.dialogId.asReadonly();
    private readonly destroyRef = inject(DestroyRef);
    private hasOpenBinding = false;

    /**
     * Caller-supplied popover ID. The component generates a stable ID when omitted.
     */
    readonly id = input<string | null>(null);

    /**
     * Open state.
     *
     * `<ui-popover [(open)]="isOpen">`
     */
    readonly open = model(false);

    /**
     * Opens an uncontrolled panel on first render. An explicit `open=false` takes precedence.
     * Later changes do not reopen the panel.
     */
    readonly defaultOpen = input(false, { transform: booleanAttribute });

    /**
     * Disables the popover.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Whether a click outside both trigger and panel closes the popover.
     */
    readonly closeOnInteractOutside = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Whether Escape closes the popover.
     */
    readonly closeOnEscape = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Whether Escape returns focus to the trigger after closing.
     */
    readonly restoreFocusOnClose = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Blocks outside scrolling while the popover is open. Leaves `body` and `html` unchanged,
     * preserves scroll-driven headers and toolbars, and allows scrolling inside the panel.
     *
     * `<ui-popover lockOutsideScroll>`
     */
    readonly lockOutsideScroll = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Shows a light backdrop behind the popover while keeping the page visible.
     *
     * `<ui-popover backdrop>`
     */
    readonly backdrop = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Fallback ID that remains stable for the lifetime of this instance.
     */
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-popover-');

    /**
     * Registered trigger.
     */
    private readonly triggerElementRef = signal<ElementRef<HTMLElement> | null>(null);
    private readonly triggers = new Set<ElementRef<HTMLElement>>();

    /**
     * Distinguishes an explicit `open` binding from an uncontrolled initial value.
     */
    ngOnChanges(changes: SimpleChanges): void {
        if (changes['open']) {
            this.hasOpenBinding = true;
        }
        if (changes['disabled'] && this.disabled()) {
            this.open.set(false);
        }
    }

    /**
     * Applies `defaultOpen` exactly once before creating the portal.
     */
    ngOnInit(): void {
        if (!this.hasOpenBinding && !this.disabled()) {
            this.open.set(this.defaultOpen());
        }
    }

    /**
     * Registered content element.
     */
    private contentElement: HTMLElement | null = null;

    /**
     * Registered title ID.
     */
    private readonly titleId = signal<string | null>(null);

    /**
     * Registered description ID.
     */
    private readonly descriptionId = signal<string | null>(null);

    /**
     * Effective ID of the root popover.
     */
    private readonly rootId = computed(() => {
        return this.id() ?? this.fallbackId;
    });

    /**
     * Returns the root ID.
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
     * Returns the panel ID.
     */
    public getContentId(): string {
        return `${this.getRootId()}-content`;
    }

    /**
     * Returns the fallback title ID.
     */
    public getFallbackTitleId(): string {
        return `${this.getRootId()}-title`;
    }

    /**
     * Returns the fallback description ID.
     */
    public getFallbackDescriptionId(): string {
        return `${this.getRootId()}-description`;
    }

    /**
     * Returns the registered title ID for `aria-labelledby`.
     */
    public getRegisteredTitleId(): string | null {
        return this.titleId();
    }

    /**
     * Returns the registered description ID for `aria-describedby`.
     */
    public getRegisteredDescriptionId(): string | null {
        return this.descriptionId();
    }

    /**
     * Registers a trigger.
     *
     * @param elementRef Reference to the trigger element.
     */
    public registerTrigger(elementRef: ElementRef<HTMLElement>): void {
        this.triggers.add(elementRef);
        if (!this.triggerElementRef()) {
            this.triggerElementRef.set(elementRef);
        }
    }

    /**
     * Unregisters a trigger.
     *
     * @param elementRef Reference to the trigger element.
     */
    public unregisterTrigger(elementRef: ElementRef<HTMLElement>): void {
        this.triggers.delete(elementRef);
        if (this.triggerElementRef() === elementRef) {
            this.open.set(false);
            this.triggerElementRef.set(this.triggers.values().next().value ?? null);
        }
    }

    /**
     * Returns the trigger's `ElementRef`.
     */
    public getTriggerElementRef(): ElementRef<HTMLElement> | null {
        return this.triggerElementRef();
    }

    /**
     * Returns the native trigger element.
     */
    public getTriggerElement(): HTMLElement | null {
        return this.triggerElementRef()?.nativeElement ?? null;
    }

    /**
     * Checks all registered triggers for the shared panel. Moving focus between triggers should
     * reanchor the open panel without dismissing it as an outside interaction.
     */
    public containsTrigger(target: Node): boolean {
        return Array.from(this.triggers).some((trigger) => trigger.nativeElement.contains(target));
    }

    /**
     * Registers the panel content.
     *
     * @param element Native content element.
     */
    public registerContent(element: HTMLElement): void {
        this.contentElement = element;
    }

    /**
     * Unregisters the panel content.
     *
     * @param element Native content element.
     */
    public unregisterContent(element: HTMLElement): void {
        if (this.contentElement === element) {
            this.contentElement = null;
        }
    }

    /**
     * Returns the panel content element.
     */
    public getContentElement(): HTMLElement | null {
        return this.contentElement;
    }

    /**
     * Registers the title ID.
     *
     * @param id ID of the title element.
     */
    public registerTitle(id: string): void {
        this.titleId.set(id);
    }

    /**
     * Unregisters the title ID.
     *
     * @param id ID of the title element.
     */
    public unregisterTitle(id: string): void {
        if (this.titleId() === id) {
            this.titleId.set(null);
        }
    }

    /**
     * Registers the description ID.
     *
     * @param id ID of the description element.
     */
    public registerDescription(id: string): void {
        this.descriptionId.set(id);
    }

    /**
     * Unregisters the description ID.
     *
     * @param id ID of the description element.
     */
    public unregisterDescription(id: string): void {
        if (this.descriptionId() === id) {
            this.descriptionId.set(null);
        }
    }

    /**
     * Whether the popover is open.
     */
    public isOpen(): boolean {
        return this.open() && !this.disabled();
    }

    /**
     * Whether the popover is disabled.
     */
    public isDisabled(): boolean {
        return this.disabled();
    }

    /**
     * Opens the popover.
     */
    public openPopover(trigger?: ElementRef<HTMLElement>): void {
        if (this.isDisabled()) {
            return;
        }
        if (trigger) {
            this.triggerElementRef.set(trigger);
        }
        if (this.isOpen()) {
            return;
        }

        this.open.set(true);
    }

    /**
     * Closes the popover.
     *
     * @param options Dismissal settings.
     */
    public closePopover(options: { restoreFocus?: boolean } = {}): void {
        if (!this.isOpen()) {
            return;
        }

        this.open.set(false);

        if (options.restoreFocus === true) {
            this.panelTarget.restore(() => {
                if (!this.destroyRef.destroyed && !this.isOpen()) {
                    this.getTriggerElement()?.focus({ preventScroll: true });
                }
            });
        }
    }

    /**
     * Toggles the popover.
     */
    public togglePopover(trigger?: ElementRef<HTMLElement>): void {
        if (trigger && trigger !== this.triggerElementRef()) {
            this.openPopover(trigger);
            return;
        }
        if (this.isOpen()) {
            this.closePopover();
            return;
        }

        this.openPopover();
    }
}

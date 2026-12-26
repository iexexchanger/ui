import { UiPanelTarget } from '../../core/overlay/adaptive';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    booleanAttribute,
    computed,
    effect,
    forwardRef,
    inject,
    input,
    model,
    signal,
    untracked,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { UiDropdownMenuController } from './dropdown-menu.controller';
import { UI_DROPDOWN_MENU_CONTEXT } from './dropdown-menu.tokens';
import type { UiDropdownMenuContext, UiDropdownMenuOpenFocusMode } from './dropdown-menu.tokens';

/**
 * Manages the dropdown menu tree and its external state.
 *
 * The signal model supports `[(open)]` and initializes from `defaultOpen`. Multiple triggers
 * share one panel. Items and submenus get their own DI context independent of portal placement.
 */
@Component({
    selector: 'ui-dropdown-menu',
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
    providers: [
        UiPanelTarget,
        {
            provide: UI_DROPDOWN_MENU_CONTEXT,
            useExisting: forwardRef(() => UiDropdownMenuComponent),
        },
    ],
    host: {
        'data-slot': 'dropdown-menu',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-disabled]': 'disabled() ? "" : null',
    },
    exportAs: 'uiDropdownMenu',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuComponent
    extends UiDropdownMenuController
    implements UiDropdownMenuContext, OnInit, OnDestroy
{
    protected readonly panelTarget = inject(UiPanelTarget);
    private readonly destroyRef = inject(DestroyRef);
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-dropdown-menu-');
    private readonly initialOpen = signal(false);
    private readonly triggers = new Set<HTMLElement>();
    private readonly activeTrigger = signal<HTMLElement | null>(null);
    private focusRevision = 0;

    /**
     * External ID and state. Without `open`, use the saved `defaultOpen` value.
     */
    readonly id = input<string | null>(null);
    readonly defaultOpen = input(false, { transform: booleanAttribute });
    readonly open = model<boolean | null>(null);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly loop = input(true, { transform: booleanAttribute });

    /**
     * A modal menu blocks scrolling and background clicks until dismissal. Set to `false` for
     * use in nonmodal toolbars.
     */
    readonly modal = input(true, { transform: booleanAttribute });
    private readonly rootId = computed(() => this.id() ?? this.fallbackId);
    readonly isOpen = computed(() => !this.disabled() && (this.open() ?? this.initialOpen()));

    /**
     * Resets child branches and cancels pending focus when closed externally.
     */
    constructor() {
        super();
        effect(() => {
            if (!this.isOpen()) {
                untracked(() => {
                    if (this.disabled() && (this.open() ?? this.initialOpen())) {
                        this.open.set(false);
                    }
                    this.resetNavigation();
                });
            }
        });
    }

    /**
     * Applies the initial state once after Angular sets the inputs.
     */
    ngOnInit(): void {
        this.initialOpen.set(this.defaultOpen());
    }

    /**
     * Releases trigger references and cancels pending focus restoration.
     */
    ngOnDestroy(): void {
        this.focusRevision++;
        this.triggers.clear();
        this.activeTrigger.set(null);
    }

    /**
     * Returns the active trigger's ID.
     */
    getTriggerId(): string {
        return this.activeTrigger()?.id || `${this.rootId()}-trigger`;
    }

    /**
     * Returns the panel ID associated with the active trigger.
     */
    getContentId(): string {
        return `${this.rootId()}-content`;
    }

    /**
     * Returns the current anchor for signal-driven portal positioning.
     */
    getTriggerElement(): HTMLElement | null {
        return this.activeTrigger();
    }

    /**
     * Registers a trigger without replacing an existing anchor.
     */
    registerTrigger(element: HTMLElement): void {
        this.triggers.add(element);
        if (!this.activeTrigger()) {
            this.activeTrigger.set(element);
        }
    }

    /**
     * Closes the menu when its trigger disappears without returning focus to a removed node.
     */
    unregisterTrigger(element: HTMLElement): void {
        this.triggers.delete(element);
        if (this.activeTrigger() === element) {
            this.closeMenu({ restoreFocus: false });
            this.activeTrigger.set(this.triggers.values().next().value ?? null);
        }
    }

    /**
     * Selects a registered anchor when its trigger is activated.
     */
    activateTrigger(element: HTMLElement): void {
        if (this.triggers.has(element)) {
            this.activeTrigger.set(element);
        }
    }

    /**
     * Opens the menu and sets initial focus according to the activation method. Reopening a
     * visible panel can move focus to the first item.
     */
    openMenu(options: { focus?: UiDropdownMenuOpenFocusMode } = {}): void {
        if (this.disabled()) {
            return;
        }
        this.focusRevision++;
        this.pendingFocus.set(options.focus ?? 'panel');
        this.open.set(true);
    }

    /**
     * Closes all branches and checks that focus restoration is still appropriate. Rapid
     * reopening, destruction, or an unavailable trigger cancels the transfer.
     */
    closeMenu(options: { restoreFocus?: boolean; closeParents?: boolean } = {}): void {
        if (!this.isOpen()) {
            return;
        }
        const trigger = this.activeTrigger();
        const revision = ++this.focusRevision;
        this.resetNavigation();
        this.pendingFocus.set('none');
        this.open.set(false);
        if (options.restoreFocus !== false) {
            this.panelTarget.restore(() => {
                if (
                    !this.destroyRef.destroyed &&
                    revision === this.focusRevision &&
                    !this.isOpen() &&
                    trigger?.isConnected &&
                    !trigger.matches(':disabled, [aria-disabled="true"]')
                ) {
                    trigger.focus({ preventScroll: true });
                }
            });
        }
    }

    /**
     * Toggles the menu for the active trigger without reprocessing button keystrokes.
     */
    toggleMenu(): void {
        if (this.isOpen()) {
            this.closeMenu();
        } else {
            this.openMenu();
        }
    }
}

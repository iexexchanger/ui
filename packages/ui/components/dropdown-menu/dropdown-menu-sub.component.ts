import { UiPanelTarget } from '../../core/overlay/adaptive';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    forwardRef,
    inject,
    signal,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { UiDropdownMenuController } from './dropdown-menu.controller';
import { UI_DROPDOWN_MENU_CONTEXT } from './dropdown-menu.tokens';
import type { UiDropdownMenuContext, UiDropdownMenuOpenFocusMode } from './dropdown-menu.tokens';

/**
 * Creates an independent navigation level within the parent menu.
 *
 * The parent tracks child branches and closes them when a sibling item is selected. Closing a
 * branch restores focus to its trigger. Choosing an action restores focus to the root.
 */
@Component({
    selector: 'ui-dropdown-menu-sub',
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
            useExisting: forwardRef(() => UiDropdownMenuSubComponent),
        },
    ],
    host: {
        'data-slot': 'dropdown-menu-sub',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
    },
    exportAs: 'uiDropdownMenuSub',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuSubComponent
    extends UiDropdownMenuController
    implements UiDropdownMenuContext, OnInit, OnDestroy
{
    private readonly target = inject(UiPanelTarget);
    private readonly parent = inject(UI_DROPDOWN_MENU_CONTEXT, { skipSelf: true });
    private readonly destroyRef = inject(DestroyRef);
    private readonly contentId = inject(UiIdGenerator).getId('ui-dropdown-menu-sub-content-');
    private readonly opened = signal(false);
    private readonly trigger = signal<HTMLElement | null>(null);
    private focusRevision = 0;
    readonly isOpen = computed(() => this.parent.isOpen() && this.opened());

    /**
     * Attaches the branch to the tree before opening its portal.
     */
    ngOnInit(): void {
        this.parent.registerChild(this);
    }

    /**
     * Unregisters the branch and cancels pending focus restoration.
     */
    ngOnDestroy(): void {
        this.focusRevision++;
        this.parent.unregisterChild(this);
        this.trigger.set(null);
    }

    /**
     * Inherits keyboard wrapping from the root menu.
     */
    loop(): boolean {
        return this.parent.loop();
    }

    /**
     * Finds the tree's original trigger so Tab can continue beyond the menu.
     */
    override getRootTriggerElement(): HTMLElement | null {
        return this.parent.getRootTriggerElement();
    }

    /**
     * Returns the context used to register this trigger as a parent menu item.
     */
    getParentMenuContext(): UiDropdownMenuContext {
        return this.parent;
    }

    /**
     * Returns the current branch's panel ID.
     */
    getContentId(): string {
        return this.contentId;
    }

    /**
     * Returns the submenu anchor for positioning and focus restoration.
     */
    getTriggerElement(): HTMLElement | null {
        return this.trigger();
    }

    /**
     * Stores the mounted submenu trigger button.
     */
    registerSubTrigger(element: HTMLElement): void {
        this.trigger.set(element);
    }

    /**
     * Releases a removed trigger and its open branch.
     */
    unregisterSubTrigger(element: HTMLElement): void {
        if (this.trigger() === element) {
            this.closeMenu({ restoreFocus: false });
            this.trigger.set(null);
        }
    }

    /**
     * Opens only when the parent is open and the trigger is available.
     */
    openMenu(options: { focus?: UiDropdownMenuOpenFocusMode } = {}): void {
        if (!this.parent.isOpen() || this.trigger()?.matches(':disabled, [aria-disabled="true"]')) {
            return;
        }
        this.focusRevision++;
        this.pendingFocus.set(options.focus ?? 'first');
        this.opened.set(true);
    }

    /**
     * Closes the branch or the entire tree and rechecks state before restoring focus.
     */
    closeMenu(options: { restoreFocus?: boolean; closeParents?: boolean } = {}): void {
        const wasOpen = this.opened();
        const revision = ++this.focusRevision;
        this.opened.set(false);
        this.resetNavigation();
        this.pendingFocus.set('none');
        if (options.closeParents) {
            this.parent.closeMenu(options);
            return;
        }
        if (wasOpen && options.restoreFocus !== false) {
            this.target.restore(() => {
                const trigger = this.trigger();
                if (
                    !this.destroyRef.destroyed &&
                    revision === this.focusRevision &&
                    this.parent.isOpen() &&
                    trigger?.isConnected &&
                    !trigger.matches(':disabled')
                ) {
                    trigger.focus({ preventScroll: true });
                }
            });
        }
    }
}

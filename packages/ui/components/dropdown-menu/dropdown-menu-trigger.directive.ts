import { UiPanelTarget } from '../../core/overlay/adaptive';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    DestroyRef,
    Directive,
    ElementRef,
    Renderer2,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import type { OnInit, OnDestroy } from '@angular/core';

import { UiButtonComponent } from '../button/button.component';
import { bindDropdownMenuAction } from './dropdown-menu-activation';
import { UiDropdownMenuComponent } from './dropdown-menu.component';

/**
 * Connects an accessible trigger to the DropdownMenu panel.
 *
 * Native buttons and UiButton already translate keyboard activation to clicks. Other elements
 * use Enter and Space release without toggling twice. Multiple triggers have distinct IDs and
 * reposition one shared panel.
 */
@Directive({
    selector: '[uiDropdownMenuTrigger]',
    host: {
        'data-slot': 'dropdown-menu-trigger',
        '[attr.id]': 'resolvedId()',
        '[attr.aria-expanded]': 'isExpanded() ? "true" : "false"',
        '[attr.aria-controls]': 'dropdownMenu.isOpen() ? target.dialogId() ?? dropdownMenu.getContentId() : null',
        '[attr.aria-haspopup]': "target.dialogId() ? 'dialog' : 'menu'",
        '[attr.data-state]': 'isExpanded() ? "open" : "closed"',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
        '[attr.disabled]': 'nativeDisabled() ? "" : null',
        '(keydown)': 'handleKeydown($event)',
    },
})
export class UiDropdownMenuTriggerDirective implements OnInit, OnDestroy {
    protected readonly target = inject(UiPanelTarget);
    protected readonly dropdownMenu = inject(UiDropdownMenuComponent);
    private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly element = this.elementRef.nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    private readonly button = inject(UiButtonComponent, { self: true, optional: true });
    private readonly initialId = this.element.getAttribute('id');
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-dropdown-menu-trigger-');
    protected readonly isNativeButton = this.element.tagName === 'BUTTON';

    /**
     * Trigger-specific ID that can change without reregistration.
     */
    readonly id = input<string | null>(null);

    /**
     * Disables this trigger independently of the root panel.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    protected readonly resolvedId = computed(() => this.id() ?? this.initialId ?? this.fallbackId);
    protected readonly isDisabled = computed(() => {
        return this.disabled() || this.dropdownMenu.disabled() || this.button?.disabled() === true;
    });

    /**
     * Preserves focus when Button allows a disabled action to remain focusable. The logical
     * restriction still blocks clicks and arrow key opening while keeping the trigger in the
     * Tab order.
     */
    protected readonly nativeDisabled = computed(() => {
        return this.isNativeButton && this.isDisabled() && !this.button?.focusableWhenDisabled();
    });
    protected readonly isExpanded = computed(() => {
        return this.dropdownMenu.isOpen() && this.dropdownMenu.getTriggerElement() === this.element;
    });

    /**
     * Registers the element and connects activation after template handlers. A native button
     * without an explicit type avoids submitting an enclosing form. Existing attributes and
     * later bindings retain control of the button type. `DestroyRef` owns all listeners, and
     * caller `preventDefault` calls are respected.
     */
    ngOnInit(): void {
        if (this.isNativeButton && !this.element.hasAttribute('type')) {
            this.renderer.setAttribute(this.element, 'type', 'button');
        }
        this.dropdownMenu.registerTrigger(this.element);
        bindDropdownMenuAction(
            this.element,
            this.renderer,
            this.destroyRef,
            this.button !== null,
            () => this.isDisabled() || this.element.matches(':disabled'),
            (event) => {
                const sameTrigger = this.dropdownMenu.getTriggerElement() === this.element;
                this.dropdownMenu.activateTrigger(this.element);
                if (this.dropdownMenu.isOpen() && sameTrigger) {
                    this.dropdownMenu.closeMenu();
                } else {
                    this.dropdownMenu.openMenu({ focus: event.detail === 0 ? 'first' : 'panel' });
                }
            },
        );
    }

    /**
     * Removes the trigger reference so the root releases the destroyed element.
     */
    ngOnDestroy(): void {
        this.dropdownMenu.unregisterTrigger(this.element);
    }

    /**
     * Handles explicit arrow key opening and Escape dismissal with focus restoration. Enter and
     * Space are already handled.
     */
    protected handleKeydown(event: KeyboardEvent): void {
        if (event.defaultPrevented || this.isDisabled() || this.element.matches(':disabled')) {
            return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            this.dropdownMenu.activateTrigger(this.element);
            this.dropdownMenu.openMenu({ focus: event.key === 'ArrowDown' ? 'first' : 'last' });
        } else if (event.key === 'Escape' && this.dropdownMenu.isOpen()) {
            event.preventDefault();
            this.dropdownMenu.closeMenu();
        }
    }
}

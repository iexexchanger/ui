import { preventUiDefault } from '../../utils/activation';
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
import { bindPopoverAction } from './popover-activation';
import { UiPopoverComponent } from './popover.component';

/**
 * Connects an accessible trigger to a popover panel.
 *
 * Native buttons and `UiButton` already convert keystrokes to clicks. Other elements activate on
 * Enter or Space release to avoid double toggles. Multiple triggers have distinct IDs and
 * reposition the same panel.
 */
@Directive({
    selector: '[uiPopoverTrigger]',
    host: {
        'data-slot': 'popover-trigger',
        '(click)': 'replayClick?.($event)',
        '[attr.id]': 'resolvedId()',
        '[attr.aria-expanded]': 'isExpanded() ? "true" : "false"',
        '[attr.aria-controls]': 'popover.isOpen() ? target.dialogId() ?? popover.getContentId() : null',
        'aria-haspopup': 'dialog',
        '[attr.data-state]': 'isExpanded() ? "open" : "closed"',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
        '[attr.disabled]': 'nativeDisabled() ? "" : null',
        '(keydown)': 'handleKeydown($event)',
    },
})
export class UiPopoverTriggerDirective implements OnInit, OnDestroy {
    protected readonly target = inject(UiPanelTarget);
    protected readonly popover = inject(UiPopoverComponent);
    private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly element = this.elementRef.nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    protected replayClick?: (event: MouseEvent) => void;
    private readonly button = inject(UiButtonComponent, { self: true, optional: true });
    private readonly initialId = this.element.getAttribute('id');
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-popover-trigger-');
    protected readonly isNativeButton = this.element.tagName === 'BUTTON';

    /**
     * Per-trigger ID that can change without registering again.
     */
    readonly id = input<string | null>(null);

    /**
     * Disables this trigger independently of the root popover's disabled state.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    protected readonly resolvedId = computed(() => this.id() ?? this.initialId ?? this.fallbackId);
    protected readonly isDisabled = computed(() => {
        return this.disabled() || this.popover.isDisabled() || this.button?.disabled() === true;
    });

    /**
     * Preserves focus when Button allows a disabled action to stay focusable. The logical disabled
     * state still prevents clicks and arrow-key opening, while omitting native `disabled` keeps
     * the trigger in the tab order.
     */
    protected readonly nativeDisabled = computed(() => {
        return this.isNativeButton && this.isDisabled() && !this.button?.focusableWhenDisabled();
    });
    protected readonly isExpanded = computed(() => {
        return this.popover.isOpen() && this.popover.getTriggerElement() === this.element;
    });

    /**
     * Registers the trigger and attaches activation listeners after the caller's template
     * handlers. Native buttons without an explicit type never submit the surrounding form.
     * Existing attributes and subsequent bindings retain control of the button type. `DestroyRef`
     * owns all listeners, which respect the caller's `preventDefault()`.
     */
    ngOnInit(): void {
        if (this.isNativeButton && !this.element.hasAttribute('type')) {
            this.renderer.setAttribute(this.element, 'type', 'button');
        }
        this.popover.registerTrigger(this.elementRef);
        this.replayClick = bindPopoverAction(
            this.element,
            this.renderer,
            this.destroyRef,
            this.button !== null,
            () => this.isDisabled() || this.element.matches(':disabled'),
            () => this.popover.togglePopover(this.elementRef),
        );
    }

    /**
     * Unregisters the trigger so the root can release the destroyed element.
     */
    ngOnDestroy(): void {
        this.popover.unregisterTrigger(this.elementRef);
    }

    /**
     * Supports opening with an arrow key and closing with Escape to restore focus. Enter and Space
     * are already handled elsewhere.
     */
    protected handleKeydown(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey
            || this.isDisabled() || this.element.matches(':disabled')) {
            return;
        }
        if (event.key === 'ArrowDown') {
            preventUiDefault(event);
            this.popover.openPopover(this.elementRef);
        } else if (
            event.key === 'Escape' &&
            this.popover.isOpen() &&
            this.popover.closeOnEscape()
        ) {
            preventUiDefault(event);
            this.popover.closePopover({ restoreFocus: this.popover.restoreFocusOnClose() });
        }
    }
}

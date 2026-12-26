import { UiIdGenerator } from '../../utils/id-generator';
import {
    DestroyRef,
    Directive,
    ElementRef,
    HostAttributeToken,
    Renderer2,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import type { AfterViewInit } from '@angular/core';
import { UiButtonComponent } from '../button';
import { UiDrawerComponent } from './drawer.component';
import { bindDrawerAction } from './drawer-activation';

/**
 * Control that opens the drawer.
 *
 * Preserves native button behavior without duplicating UiButton keyboard events. Callers can
 * cancel the action with `preventDefault` before the root changes state.
 */
@Directive({
    selector: '[uiDrawerTrigger]',
    host: {
        'data-slot': 'drawer-trigger',
        '(click)': 'replayClick?.($event)',
        '[attr.id]': 'id() ?? fallbackId',
        '[attr.type]': 'isNativeButton ? (button?.type() ?? declaredType ?? "button") : null',
        '[attr.aria-haspopup]': '"dialog"',
        '[attr.aria-controls]': 'drawer.getContentId()',
        '[attr.aria-expanded]': 'drawer.isOpen()',
        '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
        '[attr.disabled]':
            'isNativeButton && isDisabled() && !button?.focusableWhenDisabled() ? "" : null',
    },
})
export class UiDrawerTriggerDirective implements AfterViewInit {
    protected readonly drawer = inject(UiDrawerComponent);
    protected readonly button = inject(UiButtonComponent, { optional: true, self: true });
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    protected replayClick?: (event: MouseEvent) => void;
    protected readonly isNativeButton = this.element.tagName === 'BUTTON';
    protected readonly declaredType = inject(new HostAttributeToken('type'), { optional: true });
    protected readonly fallbackId = inject(UiIdGenerator).getId('ui-drawer-trigger-');
    readonly id = input<string | null>(null);
    /**
     * Keeps the control's own disabled state independent of the root.
     *
     * Accepts a static `disabled` attribute or a reactive binding. When combined with UiButton,
     * both receive the same value. The directive preserves the button's native disabled state.
     * `focusableWhenDisabled` allows focus while the action handler still enforces the combined
     * restriction.
     */
    readonly disabled = input(false, { transform: booleanAttribute });
    protected readonly isDisabled = computed(
        () => this.drawer.disabled() || this.disabled() || (this.button?.disabled() ?? false),
    );

    /**
     * Reconciles the shared attribute after both Angular bindings update the element.
     *
     * UiButton and this directive bind `disabled` and `aria-disabled` on the same node. Angular
     * skips unchanged host bindings, so a button update could overwrite the root's active
     * restriction. The final write tracks both sets of inputs and skips routine checks. Host
     * bindings still supply initial attributes during SSR.
     */
    constructor() {
        afterRenderEffect({ write: () => this.syncDisabledState() });
    }

    /**
     * Restores the effective accessibility state after all UiButton bindings run.
     *
     * Read each input even when the root is already disabled. A change to the button's own
     * state still requires reconciling the shared HTML attribute. A plain native button needs
     * only its host bindings.
     */
    private syncDisabledState(): void {
        if (!this.button) {
            return;
        }
        const rootDisabled = this.drawer.disabled();
        const inputDisabled = this.disabled();
        const buttonDisabled = this.button.disabled();
        const focusableWhenDisabled = this.button.focusableWhenDisabled();
        const disabled = rootDisabled || inputDisabled || buttonDisabled;
        if (this.isNativeButton) {
            if (disabled && !focusableWhenDisabled) {
                this.renderer.setAttribute(this.element, 'disabled', '');
            } else {
                this.renderer.removeAttribute(this.element, 'disabled');
            }
        }
        if (disabled) {
            this.renderer.setAttribute(this.element, 'aria-disabled', 'true');
        } else {
            this.renderer.removeAttribute(this.element, 'aria-disabled');
        }
    }

    /**
     * Connects actions after the caller's handlers register. `DestroyRef` releases the
     * listeners and control reference.
     */
    ngAfterViewInit(): void {
        this.drawer.registerTrigger(this.element);
        this.destroyRef.onDestroy(() => this.drawer.unregisterTrigger(this.element));
        this.replayClick = bindDrawerAction(
            this.element,
            this.renderer,
            this.destroyRef,
            this.button !== null,
            this.isDisabled,
            (event) =>
                this.drawer.requestOpenChange(
                    !this.drawer.isOpen(),
                    'trigger-press',
                    event,
                    this.element,
                ),
        );
    }
}

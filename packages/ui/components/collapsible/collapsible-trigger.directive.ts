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
import { UiCollapsibleComponent } from './collapsible.component';
import { bindCollapsibleTrigger } from './collapsible-activation';

/**
 * Turns a native button or custom element into a disclosure trigger. `UiButton` retains keyboard
 * handling. Disabled triggers remain focusable but block activation before user handlers run. Each
 * trigger under the same root has a unique ID.
 */
@Directive({
    selector: '[uiCollapsibleTrigger]',
    host: {
        'data-slot': 'collapsible-trigger',
        '[attr.id]': 'id() ?? fallbackId',
        '[attr.type]': 'nativeButton ? (button?.type() ?? declaredType ?? "button") : null',
        '[attr.role]': 'nativeButton ? null : declaredRole ?? "button"',
        '[attr.tabindex]': 'nativeButton ? null : declaredTabIndex ?? "0"',
        '[attr.data-state]': 'collapsible.isOpen() ? "open" : "closed"',
        '[attr.data-panel-open]': 'collapsible.isOpen() ? "" : null',
        '[attr.data-open]': 'collapsible.isOpen() ? "" : null',
        '[attr.data-closed]': 'collapsible.isOpen() ? null : ""',
        '[attr.data-disabled]': 'isDisabled() ? "" : null',
        '[attr.aria-expanded]': 'collapsible.isOpen()',
        '[attr.aria-controls]':
            'collapsible.isOpen() && collapsible.hasPanel() ? collapsible.getContentId() : null',
        '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
        '[attr.disabled]': 'null',
    },
})
export class UiCollapsibleTriggerDirective implements AfterViewInit {
    protected readonly collapsible = inject(UiCollapsibleComponent);
    protected readonly button = inject(UiButtonComponent, { optional: true, self: true });
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly nativeButton = this.element.tagName === 'BUTTON';
    protected readonly declaredType = inject(new HostAttributeToken('type'), { optional: true });
    protected readonly declaredRole = inject(new HostAttributeToken('role'), { optional: true });
    protected readonly declaredTabIndex = inject(new HostAttributeToken('tabindex'), {
        optional: true,
    });
    protected readonly fallbackId = inject(UiIdGenerator).getId('ui-collapsible-trigger-');
    readonly id = input<string | null>(null);
    readonly disabled = input(false, { transform: booleanAttribute });
    protected readonly isDisabled = computed<boolean>(() => {
        return this.collapsible.disabled() || this.disabled() || (this.button?.disabled() ?? false);
    });

    /**
     * Reconciles shared attributes after both `UiButton` and the directive apply bindings,
     * preserving `aria-disabled` when only one input changes.
     */
    constructor() {
        afterRenderEffect({ write: () => this.syncButtonState() });
    }

    /**
     * Registers listeners after template handlers to respect `preventDefault`. Removes the root
     * registration and all DOM listeners on destruction.
     */
    ngAfterViewInit(): void {
        this.destroyRef.onDestroy(this.collapsible.registerTrigger(this.element, this.isDisabled));
        bindCollapsibleTrigger(
            this.element,
            this.renderer,
            this.destroyRef,
            this.button !== null,
            this.isDisabled,
            (event: MouseEvent): void => {
                this.collapsible.requestOpenChange(
                    !this.collapsible.isOpen(),
                    'trigger-press',
                    event,
                    this.element,
                );
            },
        );
    }

    /**
     * Keeps a composed `UiButton` focusable while honoring both disabled states. Read every input
     * independently. Short-circuiting `||` could miss a button update that rewrites `aria-disabled`
     * and `tabindex`. Block activation during capture, including middle clicks.
     */
    private syncButtonState(): void {
        if (!this.button) {
            return;
        }
        const rootDisabled = this.collapsible.disabled();
        const ownDisabled = this.disabled();
        const buttonDisabled = this.button.disabled();
        this.button.focusableWhenDisabled();
        const disabled = rootDisabled || ownDisabled || buttonDisabled;
        this.renderer.removeAttribute(this.element, 'disabled');
        if (disabled) {
            this.renderer.setAttribute(this.element, 'aria-disabled', 'true');
        } else {
            this.renderer.removeAttribute(this.element, 'aria-disabled');
        }
        if (!this.nativeButton) {
            this.renderer.setAttribute(this.element, 'tabindex', this.declaredTabIndex ?? '0');
        }
    }
}

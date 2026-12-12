import { UiIdGenerator } from '../../utils/id-generator';
import {
    DestroyRef,
    Directive,
    ElementRef,
    HostAttributeToken,
    Renderer2,
    inject,
    input,
} from '@angular/core';
import type { AfterViewInit } from '@angular/core';
import { UiButtonComponent } from '../button';
import { UiDrawerComponent } from './drawer.component';
import { bindDrawerAction } from './drawer-activation';

/**
 * Control that closes the drawer.
 *
 * Preserves native button behavior without duplicating UiButton keyboard events. Callers can
 * cancel the action with `preventDefault` before the root changes state.
 */
@Directive({
    selector: '[uiDrawerClose]',
    host: {
        'data-slot': 'drawer-close',
        '[attr.id]': 'id() ?? fallbackId',
        '[attr.type]': 'isNativeButton ? (button?.type() ?? declaredType ?? "button") : null',
    },
})
export class UiDrawerCloseDirective implements AfterViewInit {
    protected readonly drawer = inject(UiDrawerComponent);
    protected readonly button = inject(UiButtonComponent, { optional: true, self: true });
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly isNativeButton = this.element.tagName === 'BUTTON';
    protected readonly declaredType = inject(new HostAttributeToken('type'), { optional: true });
    protected readonly fallbackId = inject(UiIdGenerator).getId('ui-drawer-close-');
    readonly id = input<string | null>(null);

    /**
     * Connects actions after the caller's handlers register. `DestroyRef` releases the
     * listeners and control reference.
     */
    ngAfterViewInit(): void {
        bindDrawerAction(
            this.element,
            this.renderer,
            this.destroyRef,
            this.button !== null,
            () => this.button?.disabled() ?? false,
            (event) => this.drawer.requestOpenChange(false, 'close-press', event),
        );
    }
}

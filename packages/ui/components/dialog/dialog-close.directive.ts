import {
    DestroyRef,
    Directive,
    ElementRef,
    Renderer2,
    inject,
} from '@angular/core';
import type { OnInit } from '@angular/core';

import { bindUiAction } from '../../utils/activation';
import { UiButtonComponent } from '../button/button.component';
import { UiDialogContext } from './dialog-context';

/**
 * Dialog close directive for a `button`, `a`, `div`, or other host.
 */
@Directive({
    selector: '[uiDialogClose]',
    host: {
        'data-slot': 'dialog-close',
    },
})
export class UiDialogCloseDirective implements OnInit {
    /**
     * Parent dialog that owns the open state.
     */
    private readonly dialog = inject(UiDialogContext);

    /**
     * Element that requests dialog dismissal.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    private readonly button = inject(UiButtonComponent, { self: true, optional: true });

    /**
     * Native host tag used to detect built-in button behavior.
     */
    private readonly nativeTagName = this.hostElement.tagName.toLowerCase();

    /**
     * Runs after the caller's handler. Native buttons and `UiButton` keep their keyboard behavior.
     * The shared adapter checks disabled state and `preventDefault`.
     */
    public ngOnInit(): void {
        if (this.nativeTagName === 'button' && !this.hostElement.hasAttribute('type')) {
            this.renderer.setAttribute(this.hostElement, 'type', 'button');
        }
        bindUiAction(
            this.hostElement,
            this.renderer,
            this.destroyRef,
            this.button !== null,
            () => this.button?.disabled() === true || this.hostElement.matches(':disabled') ||
                this.hostElement.getAttribute('aria-disabled') === 'true' ||
                this.hostElement.closest('[inert]') !== null,
            () => this.dialog.closeDialog(),
        );
    }
}

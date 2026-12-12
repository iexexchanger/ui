import { Directive, ElementRef, booleanAttribute, computed, inject, input } from '@angular/core';
import { cn, UiDeferredActionScheduler } from '../../utils';
import { UiAttachmentComponent } from './attachment.component';
import type { UiAttachmentAction } from './attachment.types';

/**
 * Keeps the native button and forwards remove or retry requests without changing the attachment.
 * Canceled clicks and disabled controls, including those in disabled fieldsets, produce no request.
 * Rechecks availability after event dispatch and Angular rendering. Ordinary buttons retain native
 * click handling.
 */
@Directive({
    selector: 'button[uiAttachmentAction]',
    host: {
        'data-slot': 'attachment-action',
        type: 'button',
        '[disabled]': 'isDisabled()',
        '[class]': 'hostClass()',
        '(click)': 'onClick($event)',
    },
})
export class UiAttachmentActionDirective {
    private readonly element = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
    private readonly attachment = inject(UiAttachmentComponent, { optional: true });
    private readonly deferredAction = new UiDeferredActionScheduler();
    /** Selects the request to emit or leaves the click to the application. */
    readonly action = input<UiAttachmentAction>('default');
    /** Disables this action independently of the entire card. */
    readonly disabled = input(false, { transform: booleanAttribute });
    /** Extra button classes. Icon-only buttons need an accessible name. */
    readonly className = input('', { alias: 'class' });
    protected readonly isDisabled = computed(
        () => this.disabled() || this.attachment?.disabled() === true,
    );
    protected readonly hostClass = computed(() =>
        cn(
            'relative z-10 inline-flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-md px-2 text-xs outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
            this.className(),
        ),
    );

    /**
     * Checks native availability immediately before dispatch. An enclosing fieldset can disable the
     * button without changing any inputs, even between a click and the next render.
     *
     * @returns Whether the card, button, or fieldset blocks the request.
     */
    private isUnavailable(): boolean {
        return this.isDisabled() || this.element.matches(':disabled');
    }

    /**
     * Forwards accepted user intent without simulating file removal.
     * @param event Native click that handlers can cancel before the model changes.
     */
    protected onClick(event: MouseEvent): void {
        if (event.defaultPrevented) {
            return;
        }
        if (this.isUnavailable()) {
            event.preventDefault();
            return;
        }
        if (!this.attachment || this.action() === 'default') {
            return;
        }
        this.deferredAction.schedule(event, () => {
            if (this.isUnavailable()) {
                return;
            }
            if (this.action() === 'remove') {
                this.attachment?.removeRequested.emit(event);
            }
            if (this.action() === 'retry') {
                this.attachment?.retryRequested.emit(event);
            }
        });
    }
}

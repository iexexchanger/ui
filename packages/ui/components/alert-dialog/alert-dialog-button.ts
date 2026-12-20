import {
    Directive,
    DestroyRef,
    ElementRef,
    Renderer2,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import type { AfterViewInit } from '@angular/core';
import { buttonVariants } from '../button';
import type { UiButtonSize, UiButtonVariant } from '../button';
import { UiAlertDialogComponent } from './alert-dialog.component';

/**
 * Handles native activation and styling for Action and Cancel. Blocks disabled clicks before
 * application handlers run and lets those handlers prevent dismissal.
 * @internal
 */
@Directive({
    host: {
        '[attr.data-slot]': 'slot',
        '[attr.type]': 'type()',
        '[attr.disabled]': 'disabled() ? "" : null',
        '[class]': 'buttonClass()',
    },
})
export abstract class UiAlertDialogButtonBase implements AfterViewInit {
    protected abstract readonly slot: 'alert-dialog-action' | 'alert-dialog-cancel';
    private readonly dialog = inject(UiAlertDialogComponent);
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Uses the shared Button variants for color, size, and spacing.
     */
    readonly variant = input<UiButtonVariant>('default');
    readonly size = input<UiButtonSize>('default');
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Only an explicit `type="submit"` submits the form.
     */
    readonly type = input<'button' | 'submit' | 'reset'>('button');

    /**
     * Blocks programmatic and keyboard activation when the native button is disabled.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Preserves automatic dismissal by default. For asynchronous actions, set this to false and
     * close the root dialog only after success.
     */
    readonly closeOnClick = input(true, { transform: booleanAttribute });
    protected readonly buttonClass = computed(() =>
        buttonVariants({
            variant: this.variant(),
            size: this.size(),
            className: this.className(),
        }),
    );

    /**
     * Intercepts disabled clicks before application handlers, including synthetic events from
     * `dispatchEvent`. DestroyRef calls the cleanup function returned by Renderer2.
     */
    constructor() {
        this.destroyRef.onDestroy(
            this.renderer.listen(
                this.element,
                'click',
                (event: MouseEvent): void => {
                    if (
                        this.disabled() ||
                        this.element.matches(':disabled') ||
                        this.element.closest('[inert]')
                    ) {
                        event.preventDefault();
                        event.stopImmediatePropagation();
                    }
                },
                { capture: true },
            ),
        );
    }

    /**
     * Registers dismissal after the template handler so `preventDefault` works. Enter and Space
     * each generate a single native click.
     */
    ngAfterViewInit(): void {
        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'click', (event: MouseEvent): void => {
                if (!event.defaultPrevented && !this.disabled() && this.closeOnClick()) {
                    this.dialog.closeDialog();
                }
            }),
        );
    }
}

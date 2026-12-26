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
import type { OnDestroy, OnInit } from '@angular/core';

import { UiIdGenerator } from '../../utils/id-generator';
import { bindUiAction, preventUiDefault } from '../../utils/activation';
import { UiButtonComponent } from '../button/button.component';
import { UiDialogComponent } from './dialog.component';

/**
 * Dialog trigger directive for interactive elements.
 */
@Directive({
    selector: '[uiDialogTrigger]',
    host: {
        'data-slot': 'dialog-trigger',
        '(click)': 'replayClick?.($event)',
        '[attr.id]': 'resolvedId()',
        '[attr.aria-expanded]': 'dialog.isOpen() ? "true" : "false"',
        '[attr.aria-controls]': 'dialog.getContentId()',
        '[attr.aria-haspopup]': '"dialog"',
        '[attr.data-state]': 'dialog.isOpen() ? "open" : "closed"',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
        '[attr.disabled]': 'nativeDisabled() ? "" : null',
        '(keydown)': 'onKeydown($event)',
    },
})
export class UiDialogTriggerDirective implements OnInit, OnDestroy {
    /**
     * Parent dialog that owns the open state.
     */
    protected readonly dialog = inject(UiDialogComponent);

    /**
     * Trigger element used to open the dialog and restore focus.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    protected replayClick?: (event: MouseEvent) => void;
    private readonly button = inject(UiButtonComponent, { self: true, optional: true });
    private readonly initialId = this.hostElement.getAttribute('id');
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-dialog-trigger-');

    /**
     * Native host tag used to detect built-in button behavior.
     */
    protected readonly nativeTagName = this.hostElement.tagName.toLowerCase();

    /** Preserves the trigger's own label when the root ID changes. */
    readonly id = input<string | null>(null);

    /** Combines the trigger's disabled state with the root and `UiButton` states. */
    readonly disabled = input(false, { transform: booleanAttribute });

    protected readonly isDisabled = computed(() =>
        this.disabled() || this.dialog.isDisabled() || this.button?.disabled() === true,
    );
    protected readonly nativeDisabled = computed(() =>
        this.nativeTagName === 'button' && this.isDisabled() && !this.button?.focusableWhenDisabled(),
    );

    /**
     * Resolved trigger ID.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.id() ?? this.initialId ?? this.fallbackId;
    });

    /**
     * Connect native activation after application handlers. Register the replay callback
     * before hydration delivers a click on the server-rendered trigger.
     */
    public ngOnInit(): void {
        if (this.nativeTagName === 'button' && !this.hostElement.hasAttribute('type')) {
            this.renderer.setAttribute(this.hostElement, 'type', 'button');
        }
        this.dialog.registerTrigger(this.hostElement);
        // Native buttons and `UiButton` already generate keyboard clicks. Run the shared adapter
        // after template handlers so they can cancel activation.
        this.replayClick = bindUiAction(
            this.hostElement,
            this.renderer,
            this.destroyRef,
            this.button !== null,
            () => this.actionDisabled(),
            () => {
                this.dialog.registerTrigger(this.hostElement);
                this.dialog.toggleDialog();
            },
        );
    }

    public ngOnDestroy(): void {
        this.dialog.unregisterTrigger(this.hostElement);
    }

    private actionDisabled(): boolean {
        return this.isDisabled() || this.hostElement.matches(':disabled') ||
            this.hostElement.closest('[inert]') !== null;
    }

    /**
     * Handles keyboard input on the trigger.
     *
     * @param event Trigger key event.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (event.target !== this.hostElement || event.defaultPrevented || event.isComposing ||
            event.altKey || event.ctrlKey || event.metaKey || this.actionDisabled()) {
            return;
        }

        if (event.key === 'ArrowDown') {
            preventUiDefault(event);
            this.dialog.registerTrigger(this.hostElement);
            this.dialog.openDialog();
        }
    }
}

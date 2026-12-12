import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    forwardRef,
    input,
    inject,
    model,
    signal,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';

import { UiIdGenerator } from '../../utils';

import type { UiAlertDialogSize } from './alert-dialog.types';

/**
 * Manages the alert dialog's open state, `defaultOpen`, two-way `[(open)]` binding, and
 * ControlValueAccessor integration. Retains the trigger for focus restoration.
 */
@Component({
    selector: 'ui-alert-dialog',
    exportAs: 'uiAlertDialog',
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
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiAlertDialogComponent),
            multi: true,
        },
    ],
    host: {
        'data-slot': 'alert-dialog',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogComponent implements ControlValueAccessor, OnInit, OnChanges {

    /**
     * Opens the dialog on initialization.
     */
    readonly defaultOpen = input(false, { transform: booleanAttribute });

    /**
     * Dialog size.
     */
    readonly size = input<UiAlertDialogSize>('default');

    /**
     * Whether to return focus to the trigger on close.
     */
    readonly restoreFocus = input(true, { transform: booleanAttribute });

    /**
     * Open state exposed through `[open]`, `(openChange)`, and `[(open)]`.
     */
    readonly open = model<boolean>(false);

    /**
     * Disabled state from Angular Forms.
     */
    private readonly disabled = signal(false);

    /**
     * Internal dialog ID.
     */
    private readonly dialogId = inject(UiIdGenerator).getId('ui-alert-dialog-');

    /**
     * Prevents `defaultOpen` from being applied twice.
     */
    private initialized = false;

    /**
     * Trigger that receives focus after dismissal.
     */
    private triggerElement: HTMLElement | null = null;

    /**
     * Forms callback for value changes.
     */
    private onChange: ((value: boolean) => void) | null = null;

    /**
     * Forms callback that marks the control as touched.
     */
    private onTouched: (() => void) | null = null;

    /**
     * An explicit `[open]` binding or a ControlValueAccessor write takes precedence over the
     * default.
     */
    public ngOnChanges(changes: SimpleChanges): void {
        if (changes['open']) {
            this.initialized = true;
        }
    }

    /**
     * Applies the initial state once Angular has bound the inputs.
     */
    public ngOnInit(): void {
        if (this.initialized) {
            return;
        }
        this.initialized = true;
        this.setOpenState(this.defaultOpen(), false);
    }

    /**
     * Reports whether the dialog is open.
     */
    public isOpen(): boolean {
        return this.open();
    }

    /**
     * Reports whether the control is disabled.
     */
    public isDisabled(): boolean {
        return this.disabled();
    }

    /**
     * Returns the dialog size.
     */
    public getSize(): UiAlertDialogSize {
        return this.size();
    }

    /**
     * Returns the title ID.
     */
    public getTitleId(): string {
        return `${this.dialogId}-title`;
    }

    /**
     * Returns the description ID.
     */
    public getDescriptionId(): string {
        return `${this.dialogId}-description`;
    }

    /**
     * Registers the trigger for focus restoration.
     *
     * @param element Trigger element.
     */
    public registerTrigger(element: HTMLElement): void {
        this.triggerElement = element;
    }

    /**
     * Destroying an old button must not unregister its replacement.
     */
    public unregisterTrigger(element: HTMLElement): void {
        if (this.triggerElement === element) {
            this.triggerElement = null;
        }
    }

    /**
     * Returns the registered trigger.
     */
    public getTrigger(): HTMLElement | null {
        return this.triggerElement;
    }

    /**
     * Opens the dialog.
     */
    public openDialog(): void {
        if (this.disabled()) {
            return;
        }

        this.setOpenState(true, true);
    }

    /**
     * Closes the dialog. The content restores focus only after the exit animation finishes and the
     * overlay detaches.
     */
    public closeDialog(): void {
        this.setOpenState(false, true);
    }

    /**
     * Returns focus to the trigger once the overlay has fully closed.
     */
    public restoreTriggerFocus(): void {
        if (!this.restoreFocus()) {
            return;
        }

        queueMicrotask(() => {
            this.triggerElement?.focus();
        });
    }

    /**
     * Writes the open state from Angular Forms.
     *
     * @param value Whether the dialog should be open.
     */
    public writeValue(value: unknown): void {
        this.initialized = true;
        this.setOpenState(Boolean(value), false);
    }

    /**
     * Registers the Forms change handler.
     *
     * @param fn Callback for changes to the open state.
     */
    public registerOnChange(fn: (value: boolean) => void): void {
        this.onChange = fn;
    }

    /**
     * Registers the Forms touch handler.
     *
     * @param fn Callback that marks the control as touched.
     */
    public registerOnTouched(fn: () => void): void {
        this.onTouched = fn;
    }

    /**
     * Enables or disables the control through Angular Forms.
     *
     * @param isDisabled Whether to block interaction.
     */
    public setDisabledState(isDisabled: boolean): void {
        this.disabled.set(isDisabled);
    }

    /**
     * Updates the open state through a single code path.
     *
     * @param value New open state.
     * @param emit Whether to notify Angular Forms.
     */
    private setOpenState(value: boolean, emit: boolean): void {
        if (this.open() === value) {
            return;
        }

        this.open.set(value);

        if (emit) {
            this.onChange?.(value);
            this.onTouched?.();
        }
    }
}

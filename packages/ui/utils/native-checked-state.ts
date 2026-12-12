import { Injector, inject, signal } from '@angular/core';
import type { ElementRef, OutputEmitterRef, Signal, SimpleChanges, WritableSignal } from '@angular/core';
import { NgControl } from '@angular/forms';

import { UiNativeFormName } from './native-form-name';
import { bindNativeCheckedReset, initializeNativeChecked } from './native-reset';

/**
 * Boolean model and signals owned by the Angular control. The control handles cancellation,
 * accessibility, and the indeterminate state.
 */
interface NativeCheckedOwner {
    readonly checked: WritableSignal<boolean>;
    readonly defaultChecked: Signal<boolean>;
    readonly name: Signal<string>;
    readonly form: Signal<string | null>;
    readonly touched: WritableSignal<boolean>;
    readonly touch: OutputEmitterRef<void>;

    /**
     * Clears the touched state and reconciles the DOM with the field model.
     */
    reset(): void;
}

/**
 * Coordinates initial values, native reset, and Angular Forms for Checkbox and Switch. The owner's
 * model holds the live value. A snapshot of the first form value supplies defaultChecked.
 */
export class UiNativeCheckedState {
    private readonly injector = inject(Injector);
    private readonly formName: UiNativeFormName;
    private hasCheckedBinding = false;
    private usesValueAccessor = false;
    private hasFormValue = false;
    private onChange: ((checked: boolean) => void) | null = null;
    private onTouched: (() => void) | null = null;

    readonly initialChecked = signal(false);
    readonly disabled = signal(false);
    readonly name: Signal<string>;

    /**
     * Sets up deferred reset in the owner's injection context. When a value accessor is connected,
     * the external form determines the final value.
     * @param owner Control with its own model and reset handler.
     * @param inputRef Query for the native input, whose form owner can change.
     */
    constructor(
        private readonly owner: NativeCheckedOwner,
        inputRef: Signal<ElementRef<HTMLInputElement> | undefined>,
    ) {
        this.formName = new UiNativeFormName(owner.name);
        this.name = this.formName.value;
        bindNativeCheckedReset(owner, inputRef, () => this.usesValueAccessor ? undefined : this.initialChecked());
    }

    /**
     * Detects explicit checked=false and name="" before initialization.
     * @param changes Owner input changes for the current Angular pass.
     */
    onChanges(changes: SimpleChanges): void {
        this.formName.onChanges(changes);
        if ('checked' in changes) {
            this.hasCheckedBinding = true;
        }
    }

    /**
     * Wait for all value accessors before resolving the form directive. It can write after the
     * owner's ngOnInit, so a standalone defaultChecked must never overwrite a bound value.
     */
    initialize(): void {
        this.formName.initialize();
        this.usesValueAccessor ||= this.injector.get(NgControl, null, { self: true }) !== null;
        const controlled = this.hasCheckedBinding || this.usesValueAccessor;
        this.initialChecked.set(initializeNativeChecked(this.owner, controlled));
    }

    /**
     * Applies a form value without emitting a change. Only the first write updates defaultChecked.
     * @param value External value. Resetting to null clears the check.
     */
    writeValue(value: unknown): void {
        this.usesValueAccessor = true;
        const checked = value === true;
        if (!this.hasFormValue) {
            this.hasFormValue = true;
            this.initialChecked.set(checked);
        }
        this.owner.checked.set(checked);
    }

    /**
     * Registers the form callback for accepted user changes.
     * @param callback Value accessor callback receiving the new checked state.
     */
    registerOnChange(callback: (checked: boolean) => void): void {
        this.usesValueAccessor = true;
        this.onChange = callback;
    }

    /**
     * Registers a separate callback for the end of an interaction.
     * @param callback Touch handler used by updateOn: blur.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Commits the check after cancellation is ruled out and notifies the value accessor once.
     * @param checked Checked state after the accepted action.
     */
    commit(checked: boolean): void {
        this.owner.checked.set(checked);
        this.onChange?.(checked);
    }

    /**
     * Synchronizes touched state across the binding, Signal Forms, and the value accessor.
     */
    markTouched(): void {
        this.owner.touched.set(true);
        this.owner.touch.emit();
        this.onTouched?.();
    }
}

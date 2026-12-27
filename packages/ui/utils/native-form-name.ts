import { Injector, computed, inject, signal } from '@angular/core';
import type { Signal, SimpleChanges } from '@angular/core';
import { FORM_FIELD } from '@angular/forms/signals';

/**
 * Resolves the native field name from an explicit input or Signal Forms. Construct in the
 * component's injection context and call initialize from ngOnInit after FormField exists to avoid
 * an NG_VALUE_ACCESSOR cycle. An explicit name, including an empty string, wins. Otherwise follow
 * the current FormField state.
 */
export class UiNativeFormName {
    private readonly injector = inject(Injector);
    private readonly explicitName = signal(false);
    private readonly fieldName = signal<(() => string) | null>(null);

    /**
     * Name for the native input. An empty name excludes the field from FormData.
     */
    readonly value: Signal<string> = computed(() => {
        if (this.explicitName()) {
            return this.inputName();
        }
        return this.fieldName()?.() ?? this.inputName();
    });

    /**
     * Keeps the public name input typed as a string without casts.
     * @param inputName Signal for the component's name input.
     */
    constructor(private readonly inputName: Signal<string>) {}

    /**
     * Records explicit bindings even when they supply an empty string.
     * @param changes Input changes from the owner's ngOnChanges.
     */
    onChanges(changes: SimpleChanges): void {
        if ('name' in changes) {
            this.explicitName.set(true);
        }
    }

    /**
     * Resolves the adjacent field after the value accessor is created. Using the token lets
     * applications without Signal Forms omit the directive. Tracking the field state also
     * keeps the name current when a binding switches fields.
     */
    initialize(): void {
        const field = this.injector.get(FORM_FIELD, null, { self: true });
        if (field) {
            this.fieldName.set(() => field.state().name());
        }
    }
}

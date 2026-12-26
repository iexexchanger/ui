import { Directive, computed, inject, input } from '@angular/core';
import { cn } from '../../utils/cn';
import { UI_NUMBER_FIELD } from './number-field.context';

/**
 * Single-step button sized to its group. Round only the outer corners of the first and last
 * buttons, including in RTL. Deferred activation respects canceled events and the latest field
 * limits.
 */
@Directive({
    host: {
        type: 'button',
        '[attr.disabled]': 'unavailable() ? "" : null',
        '[attr.aria-label]': 'label()',
        '[class]': 'hostClass()',
        '(pointerdown)': 'keepInputFocus($event)',
        '(click)': 'activate($event)',
    },
})
abstract class UiNumberFieldStepDirective {
    protected readonly field = inject(UI_NUMBER_FIELD);
    protected abstract readonly direction: 1 | -1;
    /**
     * Custom classes for the native button.
     */
    readonly className = input('', { alias: 'class' });
    protected readonly label = computed(() =>
        this.direction > 0 ? (this.field.localizedIncrement ?? this.field.incrementLabel)()
            : (this.field.localizedDecrement ?? this.field.decrementLabel)(),
    );
    protected readonly unavailable = computed(
        () =>
            this.field.isDisabled() ||
            this.field.readonly() ||
            !(this.direction > 0 ? this.field.canIncrement() : this.field.canDecrement()),
    );
    protected readonly hostClass = computed(() =>
        cn(
            'inline-flex h-[calc(var(--ui-input-control-height,2.5rem)-2px)] w-[var(--ui-input-control-height,2.5rem)] shrink-0 items-center justify-center',
            'first:rounded-s-[inherit] last:rounded-e-[inherit] text-foreground outline-none select-none',
            'transition-colors motion-reduce:transition-none hover:bg-muted active:bg-accent',
            'focus-visible:inset-ring-2 focus-visible:inset-ring-ring disabled:pointer-events-none disabled:text-muted-foreground/55',
            this.className(),
        ),
    );

    /**
     * Pointer activation keeps focus in the editor. Tab retains native keyboard navigation.
     */
    protected keepInputFocus(event: PointerEvent): void {
        if (event.defaultPrevented || event.button !== 0 || this.unavailable()) return;
        event.preventDefault();
        this.field.focus({ preventScroll: true });
    }

    /**
     * Sends the step request to the root only after click dispatch finishes.
     */
    protected activate(event: MouseEvent): void {
        if (this.unavailable() || event.defaultPrevented) return;
        this.field.requestStep(this.direction, event);
    }
}

/**
 * Increments the nearest NumberField. Always uses a native `type="button"`.
 */
@Directive({
    selector: 'button[uiNumberFieldIncrement]',
    host: { 'data-slot': 'number-field-increment' },
})
export class UiNumberFieldIncrementDirective extends UiNumberFieldStepDirective {
    protected readonly direction = 1;
}

/**
 * Decrements the nearest NumberField while preserving native disabled state and tab behavior.
 */
@Directive({
    selector: 'button[uiNumberFieldDecrement]',
    host: { 'data-slot': 'number-field-decrement' },
})
export class UiNumberFieldDecrementDirective extends UiNumberFieldStepDirective {
    protected readonly direction = -1;
}

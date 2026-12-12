import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    input,
    model,
    numberAttribute,
    signal,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import type { UiToggleVariant } from '../toggle';
import type {
    UiToggleGroupAppearance,
    UiToggleGroupOrientation,
    UiToggleGroupSize,
    UiToggleGroupType,
    UiToggleGroupValue,
} from './toggle-group.types';
import { cn, isDomNode } from '../../utils';

/**
 * Stable group entry. Accessors read the latest value and availability so input changes never
 * leave stale navigation records.
 */
export interface UiToggleGroupRegisteredItem {
    readonly value: () => string;
    readonly isDisabled: () => boolean;
    readonly element: () => HTMLButtonElement;
}

/**
 * Groups toggles for single or multiple selection. A single tab stop leads to the selected button.
 * Arrow keys move focus without selecting. Colors follow Toggle, while the group sets size and
 * spacing.
 */
@Component({
    selector: 'ui-toggle-group',
    template: `
        <ng-content />
    `,
    providers: [
        { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiToggleGroupComponent), multi: true },
    ],
    host: {
        role: 'group',
        'data-slot': 'toggle-group',
        '[class]': 'hostClass()',
        '[style.--ui-toggle-group-gap]': 'resolvedSpacing() * 0.25 + "rem"',
        '[attr.data-spacing]': 'resolvedSpacing()',
        '[attr.data-size]': 'size()',
        '[attr.data-variant]': 'variant()',
        '[attr.data-orientation]': 'orientation()',
        '[attr.data-type]': 'type()',
        '[attr.data-disabled]': 'isDisabled() ? "" : null',
        '(focusout)': 'onFocusOut($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToggleGroupComponent
    implements OnChanges, OnInit, ControlValueAccessor, FormValueControl<UiToggleGroupValue>
{
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * In single mode, pressing the selected button again clears the selection. Multiple mode
     * stores unique strings in selection order.
     */
    readonly type = input<UiToggleGroupType>('single');
    readonly defaultValue = input<UiToggleGroupValue>(null);
    readonly value = model<UiToggleGroupValue>(null);
    readonly touched = model(false);

    /**
     * Standard buttons are 40 px tall. Use `xs` or `sm` for compact layouts and `lg` for larger
     * targets without styling each button individually.
     */
    readonly size = input<UiToggleGroupSize>('default');
    readonly variant = input<UiToggleVariant>('default');
    readonly orientation = input<UiToggleGroupOrientation>('horizontal');

    /**
     * Gap in quarter-rem units. At the default font size, 2 equals 8 px. A zero gap joins borders
     * and rounds only the outer corners. Joined groups stay on one line to keep the border
     * continuous.
     */
    readonly spacing = input(2, { transform: numberAttribute });
    readonly wrap = input(true, { transform: booleanAttribute });
    readonly loop = input(true, { transform: booleanAttribute });
    readonly disabled = input(false, { transform: booleanAttribute });

    private readonly cvaDisabled = signal(false);
    private readonly items = signal<readonly UiToggleGroupRegisteredItem[]>([]);
    private readonly focusedValue = signal<string | null>(null);
    private hasWrittenValue = false;
    private hasValueBinding = false;
    private onChange: ((value: UiToggleGroupValue) => void) | null = null;
    private onTouched: (() => void) | null = null;

    readonly resolvedSpacing = computed(() => {
        const value = this.spacing();
        return Number.isFinite(value) ? Math.max(0, value) : 2;
    });
    private readonly enabledItems = computed(() => this.items().filter((item) => !item.isDisabled()));
    private readonly tabStop = computed(() => {
        const items = this.enabledItems();
        return (
            items.find((item) => item.value() === this.focusedValue()) ??
            items.find((item) => this.isPressed(item.value())) ??
            items[0]
        );
    });
    protected readonly hostClass = computed(() =>
        cn(
            'inline-flex max-w-full min-w-0 gap-(--ui-toggle-group-gap) rounded-lg',
            this.orientation() === 'vertical' ? 'flex-col items-stretch' : 'items-center',
            this.orientation() === 'horizontal' && this.wrap() && this.resolvedSpacing() > 0
                ? 'flex-wrap'
                : 'flex-nowrap',
        ),
    );

    /**
     * An explicit binding, including `null` or an empty array, takes precedence over
     * `defaultValue`. Set this flag before initialization without a reactive effect.
     */
    ngOnChanges(changes: SimpleChanges): void {
        if (changes['value']) {
            this.hasValueBinding = true;
        }
    }

    /**
     * Applies the default value once, giving Angular Forms precedence. Initialization never
     * reports a user change to the form.
     */
    ngOnInit(): void {
        if (!this.hasValueBinding && !this.hasWrittenValue) {
            this.value.set(this.normalizeValue(this.defaultValue()));
        }
    }

    /**
     * Combines the explicit disabled state with the form's state. Signal reads let child buttons
     * update `disabled` and tab order in the same render cycle.
     */
    isDisabled(): boolean {
        return this.disabled() || this.cvaDisabled();
    }

    /**
     * Supplies group defaults while allowing local overrides for a button that needs individual
     * emphasis.
     */
    getAppearance(): UiToggleGroupAppearance {
        return { variant: this.variant(), size: this.size() };
    }

    /**
     * Checks selection without coercing strings and arrays into each other. This avoids false
     * matches against serialized arrays.
     */
    isPressed(value: string): boolean {
        const current = this.value();
        return this.type() === 'multiple'
            ? Array.isArray(current) && current.includes(value)
            : current === value;
    }

    /**
     * Toggles an available button and sends the new value to the form. Mark the field as touched
     * only when focus leaves, so `updateOn: 'blur'` works again after a reset and never commits
     * early.
     */
    toggleValue(value: string): void {
        const item = this.items().find((candidate) => candidate.value() === value);
        if (this.isDisabled() || item?.isDisabled()) {
            return;
        }
        const current = this.value();
        const selected = Array.isArray(current) ? current : [];
        const next =
            this.type() === 'multiple'
                ? selected.includes(value)
                    ? selected.filter((entry) => entry !== value)
                    : [...selected, value]
                : current === value
                  ? null
                  : value;
        this.value.set(next);
        this.onChange?.(next);
    }

    /**
     * Registers an item by entry identity, independent of its mutable value. Removing an item
     * leaves other items with similar labels untouched.
     */
    registerItem(item: UiToggleGroupRegisteredItem): void {
        this.items.update((current) => (current.includes(item) ? current : [...current, item]));
    }

    /**
     * Removes the exact entry created when the button mounted. The computed tab stop moves
     * automatically to a remaining item.
     */
    unregisterItem(item: UiToggleGroupRegisteredItem): void {
        this.items.update((current) => current.filter((entry) => entry !== item));
    }

    /**
     * Returns the group's only tab stop. It starts on the pressed button and then follows the last
     * focused button.
     */
    tabIndex(value: string): number {
        return !this.isDisabled() && this.tabStop()?.value() === value ? 0 : -1;
    }

    /**
     * Remembers focus independently of selection. Arrow keys move focus without activating
     * buttons. Enter, Space, or a click activates them.
     */
    rememberFocus(value: string): void {
        this.focusedValue.set(value);
    }

    /**
     * Reads the nearest container's resolved direction only on a key press. Honors inherited `dir`
     * without observers or continuous measurements.
     */
    isRtl(): boolean {
        return this.element.ownerDocument.defaultView?.getComputedStyle(this.element).direction === 'rtl';
    }

    /**
     * Moves focus in current DOM order, including changes made by `@for`. Skips disabled controls
     * and stops at the edge when `loop=false`. Sorts only in response to user navigation.
     */
    moveFocus(currentValue: string, direction: 'prev' | 'next' | 'first' | 'last'): void {
        const items = [...this.enabledItems()].sort((first, second) =>
            first.element().compareDocumentPosition(second.element()) & 4 ? -1 : 1,
        );
        if (items.length === 0) {
            return;
        }
        const current = items.findIndex((item) => item.value() === currentValue);
        let target =
            direction === 'first'
                ? 0
                : direction === 'last'
                  ? items.length - 1
                  : current + (direction === 'next' ? 1 : -1);
        target = this.loop()
            ? (target + items.length) % items.length
            : Math.min(items.length - 1, Math.max(0, target));
        items[target]?.element().focus();
    }

    /**
     * Notifies the form when focus leaves the group. Moving between its buttons keeps the
     * composite field in editing mode.
     */
    protected onFocusOut(event: FocusEvent): void {
        if (isDomNode(event.relatedTarget) && this.element.contains(event.relatedTarget)) {
            return;
        }
        this.markAsTouched();
    }

    /**
     * Invokes the callback each time editing ends. Angular Forms filters redundant state changes
     * and handles resets.
     */
    markAsTouched(): void {
        this.touched.set(true);
        this.onTouched?.();
    }

    /**
     * Accepts external values without echoing changes or moving focus. Rejects invalid types at
     * the boundary instead of coercing them with `String(object)`.
     */
    writeValue(value: unknown): void {
        this.hasWrittenValue = true;
        this.value.set(this.normalizeValue(value));
    }

    /**
     * Stores the Angular Forms callback for user changes.
     */
    registerOnChange(callback: (value: UiToggleGroupValue) => void): void {
        this.onChange = callback;
    }

    /**
     * Stores the Angular Forms callback for when editing ends.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Applies the form's disabled state to buttons and keyboard focus order.
     */
    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }

    /**
     * Normalizes external values, removing duplicates only from arrays. An empty string remains a
     * valid individual toggle value.
     */
    private normalizeValue(value: unknown): UiToggleGroupValue {
        if (this.type() === 'multiple') {
            return Array.isArray(value)
                ? [...new Set(value.filter((entry): entry is string => typeof entry === 'string'))]
                : [];
        }
        return typeof value === 'string' ? value : null;
    }
}

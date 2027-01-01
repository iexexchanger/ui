import { isUiReplay, preventUiDefault } from '../../utils/activation';
import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import type { OnInit } from '@angular/core';

import { cn } from '../../utils';
import { mergeIds } from '../form/form.utils';
import { UiRadioGroupComponent } from './radio-group.component';
import { UI_RADIO_GROUP_ITEM } from './radio-group.tokens';
import type { UiRadioGroupItemContext } from './radio-group.tokens';
import type { UiRadioGroupAriaInvalid } from './radio-group.types';

/**
 * Displays a 16 px circle with an 8 px center dot. A transparent native radio handles labels,
 * Space, and form submission. The larger hit area preserves the visual size. Changes use no scaling
 * or spring motion, including in reduced motion mode.
 */
@Component({
    imports: [UiDraftValueDirective],
    selector: 'ui-radio-group-item',
    templateUrl: './radio-group-item.component.html',
    providers: [
        { provide: UI_RADIO_GROUP_ITEM, useExisting: forwardRef(() => UiRadioGroupItemComponent) },
    ],
    host: {
        'data-slot': 'radio-group-item',
        '[class]': 'hostClasses()',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-labelledby]': 'null',
        '[attr.aria-invalid]': 'resolvedAriaInvalid()',
        '[attr.data-state]': 'isChecked() ? "checked" : "unchecked"',
        '[attr.data-checked]': 'isChecked() ? "" : null',
        '[attr.data-unchecked]': 'isChecked() ? null : ""',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.data-readonly]': 'isReadOnly() ? "" : null',
        '[attr.data-required]': 'isRequired() ? "" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiRadioGroupItemComponent implements OnInit, UiRadioGroupItemContext {
    readonly group = inject(UiRadioGroupComponent);
    private readonly inputElement = viewChild<ElementRef<HTMLInputElement>>('radioInput');
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-radio-group-item-');
    private readonly initializedState = signal(false);
    readonly initialized = this.initializedState.asReadonly();

    /**
     * String value for this option. The group tracks binding changes immediately without
     * registering again or retaining the old value.
     */
    readonly value = input.required<string>();

    /**
     * Native radio ID for an external `label[for]`. The wrapper adds neither a duplicate ID nor a
     * second focus target.
     */
    readonly id = input<string | null>(null);

    /**
     * Custom utilities for the outer circle and its states. An explicit class can override the base
     * size.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Disables this option independently of the group.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Prevents selection while preserving native focus and the current value.
     */
    readonly readonly = input(false, { transform: booleanAttribute });

    /**
     * Enables native required validation. The browser validates all radio buttons with the same
     * `name` as a group.
     */
    readonly required = input(false, { transform: booleanAttribute });

    /**
     * Marks this option invalid independently of the group error.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * Forwards the standard accessible name to the input.
     */
    readonly ariaLabelAttribute = input<string | null>(null, { alias: 'aria-label' });

    /**
     * Associates the option with visible text on a card or external label.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Combines option hints with the group's description and error.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });

    /**
     * Passes through the exact ARIA error state. `null` inherits the group state and an explicit
     * `false` clears the local ARIA indication.
     */
    readonly ariaInvalid = input<UiRadioGroupAriaInvalid | null>(null, { alias: 'aria-invalid' });

    readonly isDisabled = computed<boolean>(() => this.disabled() || this.group.isGroupDisabled());
    readonly isReadOnly = computed<boolean>(() => this.readonly() || this.group.readonly());
    protected readonly isRequired = computed<boolean>(
        () => this.required() || this.group.isRequired(),
    );
    protected readonly isChecked = computed<boolean>(() => this.group.isChecked(this.value()));
    protected readonly inputId = computed<string>(() => this.id() ?? this.fallbackId);
    protected readonly describedBy = computed<string | null>(() => {
        return mergeIds(this.group.describedBy(), this.ariaDescribedBy());
    });
    protected readonly resolvedAriaInvalid = computed<string | null>(() => {
        if (this.invalid()) {
            return 'true';
        }
        const value = this.ariaInvalid();
        return value === null ? this.group.resolvedAriaInvalid() : String(value);
    });

    /**
     * Coordinates colors, focus, and errors without extra shadows. The native input's `:disabled`
     * state includes an enclosing disabled fieldset.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(
            'group/radio-group-item peer relative inline-flex aspect-square size-4 shrink-0 rounded-full border border-input align-top outline-none',
            'dark:bg-input/30 has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
            'has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50',
            'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
            'data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground dark:data-checked:bg-primary aria-invalid:data-checked:border-primary',
            this.className(),
        );
    });

    /**
     * Lets the group read the required `value` once Angular binds inputs. Angular removes destroyed
     * items from `contentChildren` automatically.
     */
    ngOnInit(): void {
        this.initializedState.set(true);
    }

    /**
     * Returns the native element for focus, reset, and `checked` synchronization. Expect
     * `undefined` before view creation.
     */
    getInput(): HTMLInputElement | undefined {
        return this.inputElement()?.nativeElement;
    }

    /**
     * Cancels native activation of a read-only option before `change`. The browser restores the
     * previous selection on `preventDefault`. Rejected changes delivered after hydration are
     * restored by the group instead.
     */
    protected onNativeClick(event: MouseEvent): void {
        if (this.isDisabled() || this.isReadOnly()) {
            preventUiDefault(event);
        }
    }

    /**
     * Reports an actual change to the group and restores rejected selections. A late synthetic
     * event cannot bypass a disabled parent fieldset. A queued change for a radio that
     * was subsequently unchecked must leave the final native selection untouched.
     */
    protected onNativeChange(event: Event): void {
        const input = this.getInput();
        if (isUiReplay(event) && input && !input.checked) return;
        if (
            !input?.checked ||
            this.isDisabled() ||
            this.isReadOnly() ||
            input.matches(':disabled')
        ) {
            this.group.syncNativeSelection();
            return;
        }
        this.group.select(this.value(), event);
    }
}

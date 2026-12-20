import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    Renderer2,
    ElementRef,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    input,
    model,
    output,
    signal,
} from '@angular/core';
import type { AfterViewInit, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { EventPhase } from '@angular/core/primitives/event-dispatch';
import { bindUiAction } from '../../utils/activation';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import { UiIdGenerator } from '../../utils/id-generator';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import { toggleVariants } from './toggle.variants';
import { UiToggleChangeEvent } from './toggle.types';
import type { UiToggleAriaInvalid, UiToggleSize, UiToggleVariant } from './toggle.types';

/**
 * Two-state button with a boolean model and native keyboard activation.
 *
 * `button[uiToggle]` styles the host directly and never submits a form.
 * Angular Forms receives value changes on activation and touch notifications on blur.
 */
@Component({
    selector: 'button[uiToggle]',
    template: '<ng-content />',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiToggleComponent),
            multi: true,
        },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiToggleComponent) },
    ],
    host: {
        'data-slot': 'toggle',
        '[class]': 'buttonClass()',
        '[attr.type]': '"button"',
        '[attr.id]': 'resolvedId()',
        '[attr.disabled]': 'isDisabled() ? "" : null',
        '[attr.aria-label]': 'ariaLabelAttribute()',
        '[attr.aria-labelledby]': 'ariaLabelledBy()',
        '[attr.aria-describedby]': 'describedBy()',
        '[attr.aria-invalid]': 'resolvedInvalid()',
        '[attr.aria-pressed]': 'pressed()',
        '[attr.data-state]': 'pressed() ? "on" : "off"',
        '[attr.data-pressed]': 'pressed() ? "" : null',
        '[attr.data-disabled]': 'isDisabled() ? "" : null',
        '[attr.data-size]': 'size()',
        '[attr.data-variant]': 'variant()',
        '(click)': 'onReplayClick($event)',
        '(blur)': 'markTouched()',
    },
    exportAs: 'uiToggle',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToggleComponent
    implements AfterViewInit, OnChanges, OnInit, ControlValueAccessor, UiFormControlBridge
{
    private readonly element = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    // Scope the counter to the application so a new SSR request starts with the same Toggle
    // IDs.
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-toggle-');
    private readonly cvaDisabled = signal(false);
    private readonly formState = signal<UiFormControlState | null>(null);
    private hasPressedBinding = false;
    private usesValueAccessor = false;
    private onChange: ((value: boolean) => void) | null = null;
    private onTouched: (() => void) | null = null;

    /**
     * Appearance and sizing. Custom classes apply directly to the button.
     */
    readonly variant = input<UiToggleVariant>('default');

    /**
     * Sets the height to 28, 32, or 36 px and scales icons accordingly. The button keeps its
     * dimensions when the pressed state changes.
     */
    readonly size = input<UiToggleSize>('default');

    /**
     * Applies additional classes to the button. Custom
     * utilities take precedence when `cn` resolves conflicts.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Boolean model for two-way signal binding and classic forms. The initial `defaultPressed`
     * applies only when no external value is supplied.
     */
    readonly pressed = model(false);

    /**
     * Initial selection for standalone use, read once at creation. An explicit `pressed` or
     * form value takes precedence, including `false`.
     */
    readonly defaultPressed = input(false, { transform: booleanAttribute });

    /**
     * Combines the caller's disabled setting with the form state. A disabled native button
     * leaves the tab order and ignores activation.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Enables error styling and `aria-invalid` without changing the model value. When present,
     * `uiFormControl` supplies the form's error state.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * Request emitted before writing a new value. Call `cancel()` to keep the previous state.
     * Programmatic form writes bypass this user request.
     */
    readonly pressedChangeDetails = output<UiToggleChangeEvent>();

    /**
     * Marks the control touched on blur. Each blur after a form reset invokes the callback
     * again, preserving subsequent changes with `updateOn: 'blur'`.
     */
    readonly touched = model(false);

    /**
     * Reports each completed interaction separately from the boolean `touched` flag. Form rules
     * that run on blur require repeated notifications.
     */
    readonly touch = output<void>();

    /**
     * Forwards the ID and ARIA labels to the focusable button.
     */
    readonly id = input<string | null>(null);

    /**
     * Primary accessible label for an icon-only toggle. Describe the action and keep the label
     * stable as `aria-pressed` changes.
     */
    readonly ariaLabelAttribute = input<string | null>(null, { alias: 'aria-label' });

    /**
     * Names the button using existing text elements. Separate multiple IDs with spaces as
     * required by ARIA.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Combines additional description IDs with form metadata. The shared `mergeIds` helper
     * removes duplicates.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });

    /**
     * Accepts native error states, including `grammar` and `spelling`. An explicit `invalid`
     * state or form error takes precedence and sets the value to `true`.
     */
    readonly ariaInvalid = input<UiToggleAriaInvalid | null>(null, { alias: 'aria-invalid' });

    protected readonly resolvedId = computed(
        () => this.formState()?.id ?? this.id() ?? this.fallbackId,
    );
    protected readonly describedBy = computed(() =>
        mergeIds(this.formState()?.describedBy, this.ariaDescribedBy()),
    );
    protected readonly isDisabled = computed(
        () => this.disabled() || this.cvaDisabled() || (this.formState()?.disabled ?? false),
    );
    protected readonly resolvedInvalid = computed(() => {
        if (this.formState()?.invalid ?? this.invalid()) {
            return 'true';
        }
        const value = this.ariaInvalid();
        return value === null ? null : String(value);
    });
    protected readonly buttonClass = computed(() =>
        toggleVariants({
            variant: this.variant(),
            size: this.size(),
            pressed: this.pressed(),
            className: this.className(),
        }),
    );

    /**
     * Distinguishes an explicit `false` from an omitted binding before applying
     * `defaultPressed`.
     */
    ngOnChanges(changes: SimpleChanges): void {
        if (changes['pressed']) {
            this.hasPressedBinding = true;
        }
    }

    /**
     * Applies the standalone initial state once, including during server rendering.
     */
    ngOnInit(): void {
        if (!this.hasPressedBinding && !this.usesValueAccessor && this.defaultPressed()) {
            this.pressed.set(true);
        }
    }

    /**
     * Installs the native listener after Angular template listeners so a consumer can
     * cancel a click before it changes the form value.
     */
    ngAfterViewInit(): void {
        bindUiAction(
            this.element,
            this.renderer,
            this.destroyRef,
            false,
            () => this.activationBlocked(),
            (event: MouseEvent) => this.onToggle(event),
        );
    }

    /**
     * Angular only replays declarative events. Allow template listeners to cancel the
     * replay before applying it, and leave ordinary clicks to the native listener.
     */
    protected onReplayClick(event: MouseEvent): void {
        if (event.eventPhase !== EventPhase.REPLAY || this.activationBlocked()) {
            return;
        }
        queueMicrotask(() => {
            if (!this.destroyRef.destroyed && !event.defaultPrevented && !this.activationBlocked()) {
                this.onToggle(event);
            }
        });
    }

    /**
     * Includes inherited fieldset restrictions, even for synthetic and replayed clicks.
     */
    private activationBlocked(): boolean {
        return this.isDisabled() || this.element.matches(':disabled');
    }

    /**
     * Gives listeners one final opportunity to cancel the change before notifying forms.
     */
    private onToggle(event: MouseEvent): void {
        const next = !this.pressed();
        const details = new UiToggleChangeEvent(next, event);
        this.pressedChangeDetails.emit(details);
        if (details.isCanceled || event.defaultPrevented) {
            return;
        }
        this.pressed.set(next);
        this.onChange?.(next);
    }

    /**
     * Reports each blur independently of value changes, without a one-time flag.
     */
    protected markTouched(): void {
        this.touched.set(true);
        this.touch.emit();
        this.onTouched?.();
    }

    /**
     * Receives label, description, error, and disabled metadata from `uiFormControl`.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formState.set(state);
    }

    /**
     * Focuses the single native button while honoring the caller's scroll options.
     */
    focus(options?: FocusOptions): void {
        this.element.focus(options);
    }

    /**
     * Resets the touched state without overwriting the model supplied by the form.
     */
    reset(): void {
        this.touched.set(false);
    }

    /**
     * Writes a strict boolean without calling back into the form. A `null` value after reset
     * and all nonboolean values turn the button off.
     */
    writeValue(value: unknown): void {
        this.usesValueAccessor = true;
        this.pressed.set(value === true);
        this.touched.set(false);
    }

    /**
     * Registers the form callback before the standalone value is initialized.
     */
    registerOnChange(callback: (value: boolean) => void): void {
        this.usesValueAccessor = true;
        this.onChange = callback;
    }

    /**
     * Stores the interaction callback invoked on every blur.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Combines the form's disabled state with the `disabled` input and `uiFormControl` state.
     */
    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }
}

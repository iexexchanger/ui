import { isUiReplay, preventUiDefault } from '../../utils/activation';
import { injectUiText, uiLabel } from '../../utils/locale';
import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { UiIdGenerator } from '../../utils';
import {NgTemplateOutlet} from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChild,
    forwardRef,
    input,
    inject,
    model,
    numberAttribute,
    signal,
    viewChildren,
} from '@angular/core';
import type {OnInit} from '@angular/core';
import {NG_VALUE_ACCESSOR} from '@angular/forms';
import type {ControlValueAccessor} from '@angular/forms';

import {UI_FORM_CONTROL_BRIDGE} from '../form/form.tokens';
import type {UiFormControlBridge, UiFormControlState} from '../form/form.tokens';
import {UiFormFieldComponent} from '../form/form-field.component';

import {
    ratingHostClass,
    ratingIconClass,
    ratingItemClass,
} from './rating.variants';
import {
    UiRatingOffIconDirective,
    UiRatingOnIconDirective,
} from './rating-icon.directive';
import type {
    UiRatingIconContext,
    UiRatingSize,
    UiRatingTone,
    UiRatingToneMode,
} from './rating.types';

/**
 * iEX UI rating control with a PrimeVue-style API. Binds through `[(value)]` or Reactive Forms with
 * `formControlName`. Supports hover previews, disabled, read-only, and invalid states, value-based
 * colors with `toneMode="value"`, and custom on/off icon templates. Native radio inputs provide
 * keyboard interaction and accessible selection.
 *
 * @example
 * ```html
 * <ui-rating
 *     formControlName="rate_speed"
 *     size="xl"
 *     toneMode="value"
 *     [invalid]="hasFieldError('rate_speed')"
 * />
 * ```
 */
@Component({
    selector: 'ui-rating',
    imports: [
        NgTemplateOutlet,
        UiDraftValueDirective,
    ],
    template: `
        <div
            [class]="hostClass()"
            role="radiogroup"
            [attr.aria-label]="localizedAriaLabel()"
            [attr.aria-describedby]="formControlState()?.describedBy ?? null"
            [attr.aria-disabled]="isDisabled() ? 'true' : null"
            [attr.aria-required]="isRequired() ? 'true' : null"
            [attr.aria-readonly]="readonly() ? 'true' : null"
            [attr.aria-invalid]="isInvalid() ? 'true' : null"
            [attr.data-disabled]="isDisabled() ? 'true' : null"
            [attr.data-readonly]="readonly() ? 'true' : null"
            [attr.data-invalid]="isInvalid() ? 'true' : null"
            [attr.data-tone]="activeTone()"
            (mouseleave)="clearPreview()"
        >
            @for (option of options(); track option.value) {
                <label
                    [class]="itemClass(option.value)"
                    [attr.data-active]="isStarActive(option.value) ? 'true' : 'false'"
                    [attr.data-pulse]="isPulseStar(option.value) ? 'true' : null"
                    [attr.data-value]="option.value"
                    (mouseenter)="previewStar(option.value)"
                >
                    <input
                        #radioInput
                        type="radio"
                        class="peer sr-only"
                        [attr.id]="option.id"
                        [attr.name]="resolvedName()"
                        [attr.value]="option.value"
                        [uiDraftValue]="value() === option.value"
                        [attr.checked]="initialValue === option.value ? '' : null"
                        [disabled]="isDisabled()"
                        [required]="isRequired()"
                        [attr.aria-label]="starAriaLabel(option.value)"
                        [attr.aria-describedby]="formControlState()?.describedBy ?? null"
                        [attr.aria-invalid]="isInvalid() ? 'true' : null"
                        (click)="onNativeStarClick(option.value, $event)"
                        (change)="onNativeStarChange(option.value, $event)"
                        (keydown)="onNativeStarKeydown($event)"
                    />

                    <span
                        class="ui-rating-icon-wrap relative inline-flex items-center justify-center"
                        aria-hidden="true"
                        (animationend)="clearPulse(option.value)"
                    >
                        @if (isStarActive(option.value)) {
                            @if (onIconTemplate(); as template) {
                                <ng-container
                                    [ngTemplateOutlet]="template"
                                    [ngTemplateOutletContext]="iconContext(option.value, true)"
                                />
                            } @else {
                                <svg
                                    viewBox="0 0 24 24"
                                    [class]="iconClass(option.value)"
                                >
                                    <path
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        stroke-width="1.8"
                                        d="M11.48 3.5a.58.58 0 0 1 1.04 0l2.13 4.31a.58.58 0 0 0 .44.32l4.76.69a.58.58 0 0 1 .32.99l-3.44 3.36a.58.58 0 0 0-.17.51l.81 4.74a.58.58 0 0 1-.84.61l-4.26-2.24a.58.58 0 0 0-.54 0l-4.26 2.24a.58.58 0 0 1-.84-.61l.81-4.74a.58.58 0 0 0-.17-.51L3.83 9.81a.58.58 0 0 1 .32-.99l4.76-.69a.58.58 0 0 0 .44-.32L11.48 3.5Z"
                                    />
                                </svg>
                            }
                        } @else {
                            @if (offIconTemplate(); as template) {
                                <ng-container
                                    [ngTemplateOutlet]="template"
                                    [ngTemplateOutletContext]="iconContext(option.value, false)"
                                />
                            } @else {
                                <svg
                                    viewBox="0 0 24 24"
                                    [class]="iconClass(option.value)"
                                >
                                    <path
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        stroke-width="1.8"
                                        d="M11.48 3.5a.58.58 0 0 1 1.04 0l2.13 4.31a.58.58 0 0 0 .44.32l4.76.69a.58.58 0 0 1 .32.99l-3.44 3.36a.58.58 0 0 0-.17.51l.81 4.74a.58.58 0 0 1-.84.61l-4.26-2.24a.58.58 0 0 0-.54 0l-4.26 2.24a.58.58 0 0 1-.84-.61l.81-4.74a.58.58 0 0 0-.17-.51L3.83 9.81a.58.58 0 0 1 .32-.99l4.76-.69a.58.58 0 0 0 .44-.32L11.48 3.5Z"
                                    />
                                </svg>
                            }
                        }
                    </span>
                </label>
            }
        </div>
    `,
    styles: [`
        :host {
            display: inline-flex;
            min-inline-size: 0;
            max-inline-size: 100%;
            vertical-align: middle;
        }

        .ui-rating-icon-wrap {
            isolation: isolate;
        }

        .ui-rating-icon-wrap::before {
            position: absolute;
            inset: -0.45rem;
            z-index: -1;
            border-radius: 9999px;
            border: 1px solid currentColor;
            background: currentColor;
            content: '';
            opacity: 0;
            transform: scale(0.55);
        }

        label[data-active="true"] {
            filter: saturate(1.08);
        }

        label[data-pulse="true"] .ui-rating-icon-wrap {
            animation: ui-rating-selected-bounce 420ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        label[data-pulse="true"] .ui-rating-icon-wrap::before {
            animation: ui-rating-selected-ring 520ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        :host([data-disabled="true"]) {
            opacity: 0.55;
        }

        @keyframes ui-rating-selected-bounce {
            0% {
                transform: scale(0.82) rotate(-8deg);
            }

            50% {
                transform: scale(1.22) rotate(5deg);
            }

            72% {
                transform: scale(0.96) rotate(-2deg);
            }

            100% {
                transform: scale(1) rotate(0deg);
            }
        }

        @keyframes ui-rating-selected-ring {
            0% {
                opacity: 0.22;
                transform: scale(0.55);
            }

            70% {
                opacity: 0.08;
                transform: scale(1.35);
            }

            100% {
                opacity: 0;
                transform: scale(1.55);
            }
        }

        @media (prefers-reduced-motion: reduce) {
            label,
            svg,
            .ui-rating-icon-wrap,
            .ui-rating-icon-wrap::before {
                transition: none !important;
                animation: none !important;
            }
        }
    `],
    host: {
        'data-slot': 'rating',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.data-readonly]': 'readonly() ? "true" : null',
        '[attr.data-invalid]': 'isInvalid() ? "true" : null',
        '[attr.data-tone]': 'activeTone()',
        '(focusout)': 'onFocusOut($event)',
    },
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiRatingComponent),
            multi: true,
        },
        {provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiRatingComponent)},
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiRatingComponent implements OnInit, ControlValueAccessor, UiFormControlBridge {
    private readonly destroyRef = inject(DestroyRef);
    private readonly translateUi = injectUiText();
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly formField = inject(UiFormFieldComponent, {optional: true});
    private readonly radioInputs = viewChildren<ElementRef<HTMLInputElement>>('radioInput');
    private usesValueAccessor = false;
    protected initialValue = 0;
    /** All radio inputs in the composite field share descriptions and validation state. */
    protected readonly formControlState = signal<UiFormControlState | null>(null);
    /**
     * Custom host classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Current rating. Supports `[value]`, `[(value)]`, and `formControlName`.
     */
    readonly value = model(0);

    /**
     * Number of stars.
     */
    readonly stars = input(5, { transform: numberAttribute });

    /**
     * Control size.
     */
    readonly size = input<UiRatingSize>('default');

    /**
     * Whether the field is disabled.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Whether the rating is read-only.
     */
    readonly readonly = input(false, { transform: booleanAttribute });

    /**
     * Whether a rating is required.
     */
    readonly required = input(false, { transform: booleanAttribute });

    /**
     * Whether the current rating is invalid.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * By default, choosing the selected star keeps its value. Enable this option to clear
     * the rating by clicking that star again or pressing Space while it has focus.
     */
    readonly allowClear = input(false, { transform: booleanAttribute });

    /**
     * Active star colors. `default` always uses primary. `value` uses destructive for 1–2, warning
     * for 3, and primary for 4 or higher.
     */
    readonly toneMode = input<UiRatingToneMode>('default');

    /**
     * Highest rating that uses the red tone.
     */
    readonly dangerMax = input(2, { transform: numberAttribute });

    /**
     * Rating that uses the warning tone.
     */
    readonly warningValue = input(3, { transform: numberAttribute });

    /**
     * Radio group name.
     */
    readonly name = input<string | null>(null);

    /**
     * Accessible name for the group.
     */
    readonly ariaLabel = input<string>($localize`:@@ui.rating.ariaLabel:Оценка`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.rating.ariaLabel', 'Rating');

    /**
     * Template for active icons.
     */
    private readonly onIconDirective = contentChild(UiRatingOnIconDirective);

    /**
     * Template for inactive icons.
     */
    private readonly offIconDirective = contentChild(UiRatingOffIconDirective);

    /**
     * Rating previewed on hover.
     */
    private readonly previewValue = signal(0);

    /**
     * Value of the star currently playing the selection animation.
     */
    private readonly pulseValue = signal(0);

    /**
     * Disabled state supplied by ControlValueAccessor.
     */
    private readonly cvaDisabled = signal(false);

    /**
     * Stable fallback ID for the rating control.
     */
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-rating-');

    /**
     * Callback for value changes.
     */
    private onChange: ((value: number) => void) | null = null;

    /**
     * Angular Forms callback for marking the rating as touched.
     */
    private onTouched: (() => void) | null = null;

    /**
     * Reconciles the model and radio inputs after a form reset unless canceled. Rechecks form
     * ownership at event time and before restoration. Destruction cancels subscriptions and pending
     * work.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            const release = this.nativeReset.bind(
                () => this.radioInputs()[0]?.nativeElement.form,
                () => {
                    if (!this.usesValueAccessor) {
                        this.value.set(this.initialValue);
                    }
                    this.previewValue.set(0);
                    this.pulseValue.set(0);
                    this.syncNativeSelection();
                },
            );
            cleanup(release);
        });
    }

    ngOnInit(): void {
        this.initialValue = this.value();
    }

    /**
     * Normalized star count.
     */
    protected readonly normalizedStars = computed<number>(() => {
        const stars = this.stars();

        if (!Number.isFinite(stars)) {
            return 5;
        }

        return Math.max(1, Math.min(20, Math.trunc(stars)));
    });

    /**
     * Radio group name.
     */
    protected readonly resolvedName = computed<string>(() => {
        return this.name() ?? `${this.fallbackId}-name`;
    });

    /**
     * Available radio options.
     */
    protected readonly options = computed<readonly {readonly id: string; readonly value: number}[]>(() => {
        const controlId = this.formControlState()?.id;
        return Array.from({length: this.normalizedStars()}, (_, index) => {
            const value = index + 1;

            return {
                id: value === 1 && controlId ? controlId : `${this.fallbackId}-${value}`,
                value,
            };
        });
    });

    /**
     * Rating shown in the UI.
     */
    protected readonly displayValue = computed<number>(() => {
        return this.previewValue() || this.value();
    });

    /**
     * Host classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return ratingHostClass({
            className: this.className(),
        });
    });

    /**
     * TemplateRef for the active icon.
     */
    protected readonly onIconTemplate = computed(() => {
        return this.onIconDirective()?.templateRef ?? null;
    });

    /**
     * TemplateRef for the inactive icon.
     */
    protected readonly offIconTemplate = computed(() => {
        return this.offIconDirective()?.templateRef ?? null;
    });

    /**
     * Checks component availability.
     *
     * @returns True if the rating is disabled.
     */
    protected isDisabled(): boolean {
        return this.disabled() || this.cvaDisabled() || (this.formControlState()?.disabled ?? false);
    }

    protected isRequired(): boolean {
        return this.required() || (this.formControlState()?.required ?? false);
    }

    protected isInvalid(): boolean {
        return this.invalid() || (this.formControlState()?.invalid ?? false);
    }

    /**
     * Checks interaction restrictions.
     *
     * @returns True if the value cannot change.
     */
    protected isInteractionBlocked(): boolean {
        return this.isDisabled() || this.readonly();
    }

    /**
     * Checks a star's visual state.
     *
     * @param star Star value.
     * @returns True if the star is active.
     */
    protected isStarActive(star: number): boolean {
        return star <= this.displayValue();
    }

    /**
     * Checks whether to play the pulse animation.
     *
     * @param star Star value.
     * @returns True if this star should pulse.
     */
    protected isPulseStar(star: number): boolean {
        return this.pulseValue() === star;
    }

    /**
     * Resolves the current rating color.
     *
     * @returns Tone for active stars.
     */
    protected activeTone(): UiRatingTone {
        if (this.toneMode() !== 'value') {
            return 'primary';
        }

        const value = this.displayValue();

        if (value > 0 && value <= this.normalizedDangerMax()) {
            return 'danger';
        }

        if (value === this.normalizedWarningValue()) {
            return 'warning';
        }

        return 'primary';
    }

    /**
     * Styles a star element.
     *
     * @param star Star value.
     * @returns CSS classes for the star.
     */
    protected itemClass(star: number): string {
        return ratingItemClass({
            size: this.size(),
            active: this.isStarActive(star),
            blocked: this.isInteractionBlocked(),
            tone: this.activeTone(),
        });
    }

    /**
     * Styles the SVG icon.
     *
     * @param star Star value.
     * @returns CSS classes for its icon.
     */
    protected iconClass(star: number): string {
        return ratingIconClass({
            active: this.isStarActive(star),
        });
    }

    /**
     * Names an individual star.
     *
     * @param star Star value.
     * @returns Accessible label for the radio option.
     */
    protected starAriaLabel(star: number): string {
        return this.translateUi('ui.rating.starAriaLabel', $localize`:@@ui.rating.starAriaLabel:Оценка ${star} из ${this.normalizedStars()}`, 'Rating {star} of {total}', undefined, { star, total: this.normalizedStars() });
    }

    /**
     * Builds the custom icon context.
     *
     * @param star Star value.
     * @param active Whether the star is active.
     * @returns Template context.
     */
    protected iconContext(star: number, active: boolean): UiRatingIconContext {
        return {
            $implicit: star,
            value: star,
            active,
            disabled: this.isDisabled(),
            readonly: this.readonly(),
        };
    }

    /**
     * Previews a rating on hover.
     *
     * @param star Value to preview.
     */
    protected previewStar(star: number): void {
        if (this.isInteractionBlocked()) {
            return;
        }

        this.previewValue.set(star);
    }

    /**
     * Clears the hover preview.
     */
    protected clearPreview(): void {
        if (this.previewValue() === 0) {
            return;
        }

        this.previewValue.set(0);
    }

    /**
     * Handles native radio clicks for `allowClear`. Clicking an already selected radio does not
     * emit a native `change`. Only the final selected radio can clear the replayed value.
     *
     * @param star Star value.
     * @param event Native click.
     */
    protected onNativeStarClick(star: number, event: Event): void {
        if (isUiReplay(event) && event.target instanceof HTMLInputElement && !event.target.checked) {
            return;
        }
        if (this.isInteractionBlocked()) {
            preventUiDefault(event);
            this.syncNativeSelection();
            return;
        }

        if (this.allowClear() && this.value() === star) {
            this.clearSelection(event);
        }
    }

    /**
     * Accept only the last checked star during replay. Restoring an earlier radio would
     * overwrite the final selection before its own change event reaches the component.
     *
     * @param star Star value.
     * @param event Native change event.
     */
    protected onNativeStarChange(star: number, event: Event): void {
        const input = event.target instanceof HTMLInputElement ? event.target : null;
        if (isUiReplay(event) && input && !input.checked) return;
        if (this.isInteractionBlocked() || !input?.checked || input.matches(':disabled')) {
            preventUiDefault(event);
            this.syncNativeSelection();
            return;
        }

        this.commitValue(star);
    }

    /**
     * Clears pulse state when the animation finishes.
     *
     * @param star Value of the animated star.
     */
    protected clearPulse(star: number): void {
        if (this.pulseValue() !== star) {
            return;
        }

        this.pulseValue.set(0);
    }

    /**
     * Marks the control as touched.
     */
    protected markAsTouched(): void {
        // Each edit needs an `onTouched` callback for `updateOn: 'blur'`. A one-time flag would
        // miss later changes and visits after reset.
        this.onTouched?.();
    }

    /** Moving between stars stays within one composite form field. */
    protected onFocusOut(event: FocusEvent): void {
        const view = this.hostElement.ownerDocument.defaultView;
        if (view && event.relatedTarget instanceof view.Node && this.hostElement.contains(event.relatedTarget)) {
            return;
        }
        this.markAsTouched();
    }

    /**
     * Read-only radios keep focus and form participation. Cancel only their selection keys.
     * Some browsers omit a click when Space targets an already checked radio. Clear that
     * star once and cancel the live click. During replay the browser may already have
     * checked a new star. Wait for its native change before allowing a subsequent clear.
     *
     * @param event Keyboard event from a native star input.
     */
    protected onNativeStarKeydown(event: KeyboardEvent): void {
        if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
        if (this.readonly()) {
            const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', ' '];
            if (keys.includes(event.key)) preventUiDefault(event);
            return;
        }
        if (
            event.key !== ' ' ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.shiftKey ||
            !this.allowClear() ||
            this.isDisabled() ||
            !(event.target instanceof HTMLInputElement) ||
            event.target.matches(':disabled')
        ) {
            return;
        }
        if (event.repeat) {
            preventUiDefault(event);
            return;
        }
        if (event.target.checked && Number(event.target.value) === this.value()) {
            this.clearSelection(event);
        }
    }

    /**
     * A star chosen and cleared before hydration starts and ends unchecked in Angular.
     * The browser can still submit that star because the binding did not change. Wait
     * until queued changes have read the native selection before reconciling the radios.
     */
    private clearSelection(event: Event): void {
        preventUiDefault(event);
        this.commitValue(0);
        if (isUiReplay(event)) {
            queueMicrotask(() => {
                if (!this.destroyRef.destroyed && this.value() === 0) this.syncNativeSelection();
            });
        }
    }

    /**
     * Match the native radios to the final model after replay, reset or a rejected
     * change. Only update inputs owned by this instance.
     */
    private syncNativeSelection(): void {
        for (const { nativeElement: input } of this.radioInputs()) {
            input.checked = Number(input.value) === this.value();
        }
    }

    /**
     * Writes a rating.
     *
     * @param nextValue New rating.
     */
    private commitValue(nextValue: number): void {
        const normalizedValue = this.normalizeValue(nextValue);
        const hasChanged = normalizedValue !== this.value();

        this.value.set(normalizedValue);
        this.previewValue.set(0);
        this.restartPulse(normalizedValue);

        this.onChange?.(normalizedValue);
        if (hasChanged) {
            this.formField?.dismissErrorAfterUserChange();
        }
    }

    /**
     * Restart the animation only if the star is still selected. A later queued clear
     * can otherwise animate a star that no longer contributes to the submitted rating.
     *
     * @param value Selected star's value.
     */
    private restartPulse(value: number): void {
        this.pulseValue.set(0);

        if (value <= 0) {
            return;
        }

        queueMicrotask(() => {
            if (!this.destroyRef.destroyed && this.value() === value) this.pulseValue.set(value);
        });
    }

    /**
     * Normalizes a rating.
     *
     * @param value Incoming rating.
     * @returns Normalized value.
     */
    private normalizeValue(value: unknown): number {
        const numericValue = typeof value === 'number'
            ? value
            : Number(value);

        if (!Number.isFinite(numericValue)) {
            return 0;
        }

        return Math.max(0, Math.min(this.normalizedStars(), Math.round(numericValue)));
    }

    /**
     * Normalizes the danger threshold.
     *
     * @returns Highest rating using the danger tone.
     */
    private normalizedDangerMax(): number {
        const value = this.dangerMax();

        if (!Number.isFinite(value)) {
            return 2;
        }

        return Math.max(0, Math.min(this.normalizedStars(), Math.trunc(value)));
    }

    /**
     * Normalizes the warning threshold.
     *
     * @returns Rating using the warning tone.
     */
    private normalizedWarningValue(): number {
        const value = this.warningValue();

        if (!Number.isFinite(value)) {
            return 3;
        }

        return Math.max(0, Math.min(this.normalizedStars(), Math.trunc(value)));
    }

    /**
     * Writes an external value through ControlValueAccessor.
     *
     * @param value Rating supplied by the form.
     */
    public writeValue(value: unknown): void {
        this.value.set(this.normalizeValue(value));
        this.previewValue.set(0);
        this.pulseValue.set(0);
    }

    /**
     * Registers the Forms change callback.
     *
     * @param fn Handler for rating changes.
     */
    public registerOnChange(fn: (value: number) => void): void {
        this.usesValueAccessor = true;
        this.onChange = fn;
    }

    /**
     * Registers the Forms touch callback.
     *
     * @param fn Handler for focus loss.
     */
    public registerOnTouched(fn: () => void): void {
        this.onTouched = fn;
    }

    /**
     * Updates availability through ControlValueAccessor.
     *
     * @param isDisabled Whether to disable the rating.
     */
    public setDisabledState(isDisabled: boolean): void {
        this.cvaDisabled.set(isDisabled);
    }

    /** Clears metadata when `uiFormControl` detaches so standalone inputs remain usable. */
    public setUiFormControlState(state: UiFormControlState | null): void {
        this.formControlState.set(state);
    }
}

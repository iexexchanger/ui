import { preventUiDefault } from '../../utils/activation';
import { UiDraftOptionDirective } from '../../utils/draft-option.directive';
import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { injectUiText } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Injector,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal,
    viewChild,
    type DoCheck,
    type OnInit,
    type OnChanges,
    type OnDestroy,
    type SimpleChanges,
} from '@angular/core';
import { AbstractControl, FormResetEvent, NgControl } from '@angular/forms';
import { FormField, type FormValueControl } from '@angular/forms/signals';
import type { Subscription } from 'rxjs';
import { isDomNode } from '../../utils/dom';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiNativeDisabledState } from '../../utils/native-disabled';
import { UiNativeFormName } from '../../utils/native-form-name';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import {
    clamp,
    fromHsl,
    fromRgb,
    normalizeHsva,
    parseHex,
    toHex,
    toHsl,
    toRgb,
    type Hsva,
} from './color-picker-color';
import { colorPickerLabels } from './color-picker.labels';
import type { UiColorPickerLabels } from './color-picker.types';
import { UiColorPickerEyedropper } from './color-picker-eyedropper';

/**
 * Bounds captured when the primary pointer goes down. Reuse them throughout the drag to avoid
 * measuring layout on every move.
 */
interface ColorDrag {
    readonly pointerId: number;
    readonly bounds: DOMRect;
    readonly rtl: boolean;
}

/**
 * A palette button keeps its original eight-digit color as its identity. The value
 * displayed and submitted by the picker can omit the alpha channel.
 */
interface ColorSwatch {
    readonly key: string;
    readonly value: string;
}

/**
 * A numeric channel in the current format. The upper bound is a byte for RGB, degrees for hue, and
 * a percentage for the other scales.
 */
interface Channel {
    readonly key: 'r' | 'g' | 'b' | 'h' | 's' | 'l' | 'a';
    readonly label: string;
    readonly max: number;
    readonly value: number;
}

/**
 * Pending edit in a single text field. The key prevents an outdated channel value from applying
 * after the focus or format changes.
 */
interface Draft {
    readonly key: Channel['key'] | 'hex';
    readonly text: string;
    readonly rejected?: boolean;
}

/**
 * Edits colors in HSVA and emits full hex codes. Colors with an alpha channel always use eight
 * digits. Use `input[uiColorPicker]` for the native system dialog.
 */
@Component({
    selector: 'ui-color-picker',
    imports: [UiDraftValueDirective, UiDraftOptionDirective],
    templateUrl: './color-picker.component.html',
    styleUrl: './color-picker.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'data-slot': 'color-picker',
        role: 'group',
        '[attr.aria-label]': 'ariaLabel() || text().picker',
        '[attr.aria-disabled]': 'isDisabled() || null',
        '[attr.aria-invalid]': 'invalid() || null',
        '[attr.data-disabled]': 'isDisabled() ? "" : null',
        '[attr.data-readonly]': 'readonly() ? "" : null',
        '(focusout)': 'onFocusOut($event)',
    },
})
export class UiColorPickerComponent
    implements FormValueControl<string>, OnInit, OnChanges, DoCheck, OnDestroy
{
    private readonly translateUi = injectUiText();
    /**
     * Value for two-way binding and standard Angular Forms adapters. External writes never echo as
     * user selections.
     */
    readonly value = model<string>('#000000');
    readonly touch = output<void>();

    /**
     * Enables the opacity slider, alpha input, and eight-digit form value. When disabled, the
     * swatch ignores any stored transparency.
     */
    readonly alpha = input(false, { transform: booleanAttribute });
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly readonly = input(false, { transform: booleanAttribute });
    readonly invalid = input(false, { transform: booleanAttribute });
    readonly name = input('');

    /**
     * Palette colors in display order. Excludes invalid values and duplicates after normalizing to
     * the active hex length.
     */
    readonly swatches = input<readonly string[]>([]);
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly labels = input<Partial<UiColorPickerLabels>>({});

    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly area = viewChild<ElementRef<HTMLElement>>('area');
    private readonly native = viewChild<ElementRef<HTMLInputElement>>('native');
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly ngControl = inject(NgControl, { self: true, optional: true });
    private observed: AbstractControl<unknown> | null = null;
    private resetSubscription: Subscription | undefined;
    private readonly nativeName = new UiNativeFormName(this.name);
    protected readonly fieldName = this.nativeName.value;
    protected readonly errorId = inject(UiIdGenerator).getId('ui-color-picker-error-');
    protected readonly eyedropper = new UiColorPickerEyedropper(
        /**
         * Applies the confirmed screen sample while retaining the edited layer's opacity.
         * @param hex sRGB color returned by the system eyedropper without alpha.
         */
        (hex) => {
            const sample = parseHex(hex, this.color().h);
            if (sample) this.commit({ ...sample, a: this.color().a }, 'screen');
        },
    );
    private readonly fieldset = new UiNativeDisabledState(
        () => this.native()?.nativeElement,
        () => this.cancelInteraction(),
    );
    // Share the result across all buttons and channels so adding swatches
    // does not trigger extra walks up the fieldset hierarchy.
    protected readonly isDisabled = computed(() => this.disabled() || this.fieldset.isDisabled());
    protected readonly blocked = computed(() => this.readonly() || this.isDisabled());
    private initialValue = '';
    private readonly defaults = computed(() => colorPickerLabels(this.translateUi));
    protected readonly text = computed(() => ({ ...this.defaults(), ...this.labels() }));

    // Grayscale hex values lose hue. Keep the previous angle and exact
    // cursor position until the next external write.
    private readonly resetRevision = signal(0);
    private readonly selected = linkedSignal<{ raw: string; revision: number }, Hsva>({
        source: () => ({ raw: this.value(), revision: this.resetRevision() }),
        computation: ({ raw, revision }, previous) => {
            const hue = previous?.source.revision === revision ? previous.value.h : 0;
            return parseHex(raw, hue) ?? { h: hue, s: 0, v: 0, a: 1 };
        },
    });
    protected readonly color = computed(() =>
        this.alpha() ? this.selected() : { ...this.selected(), a: 1 },
    );
    protected readonly opaque = computed(() => toHex(this.color()));
    protected readonly hex = computed(() =>
        this.alpha() ? toHex(this.color(), true) : this.opaque(),
    );
    protected readonly hue = computed(() => Math.round(this.color().h));
    protected readonly opacity = computed(() => Math.round(this.color().a * 100));
    protected readonly saturation = computed(() => Math.round(this.color().s));
    protected readonly coordinates = computed(
        () =>
            `${this.text().saturation} ${this.saturation()}%, ${this.text().brightness} ${Math.round(this.color().v)}%`,
    );
    private drag: ColorDrag | null = null;
    /**
     * Keep the first swatch for each visible value. Using the formatted value as the
     * button key would discard keyboard focus whenever the host toggles opacity.
     */
    protected readonly samples = computed<readonly ColorSwatch[]>(() => {
        const includeAlpha = this.alpha();
        const samples = new Map<string, ColorSwatch>();
        for (const entry of this.swatches()) {
            const parsed = parseHex(entry);
            if (!parsed) continue;

            const key = toHex(parsed, true);
            const value = includeAlpha ? key : key.slice(0, 7);
            if (!samples.has(value)) {
                samples.set(value, { key, value });
            }
        }
        return Array.from(samples.values());
    });

    protected readonly format = signal<'hex' | 'rgb' | 'hsl'>('hex');
    protected readonly channels = computed<readonly Channel[]>(() => {
        const color = this.color();
        const labels = this.text();
        const channels: Channel[] = [];
        if (this.format() === 'rgb') {
            const { r, g, b } = toRgb(color);
            channels.push(
                { key: 'r', label: labels.red, max: 255, value: r },
                { key: 'g', label: labels.green, max: 255, value: g },
                { key: 'b', label: labels.blue, max: 255, value: b },
            );
        } else {
            const { h, s, l } = toHsl(color);
            channels.push(
                { key: 'h', label: labels.hue, max: 360, value: Math.round(h) },
                { key: 's', label: labels.saturation, max: 100, value: Math.round(s) },
                { key: 'l', label: labels.lightness, max: 100, value: Math.round(l) },
            );
        }
        if (this.alpha()) {
            channels.push({ key: 'a', label: labels.alpha, max: 100, value: this.opacity() });
        }
        return channels;
    });
    protected readonly draft = linkedSignal<Draft | null>(() => {
        this.color();
        this.blocked();
        this.format();
        return null;
    });
    protected readonly invalidHex = computed(() => {
        const draft = this.draft();
        return draft?.key === 'hex' && draft.rejected === true;
    });

    /**
     * Waits for the native form reset and all reset handlers to finish. Angular Forms manages its
     * own model. Standalone pickers restore the initial color, including hue lost in grayscale hex
     * values. Destroying the picker releases the handlers.
     */
    constructor() {
        const injector = inject(Injector);
        afterRenderEffect((cleanup) => {
            const managed = this.ngControl || injector.get(FormField, null, { self: true });
            cleanup(
                this.nativeReset.bind(
                    () => this.native()?.nativeElement.form,
                    () => {
                        if (!managed) this.value.set(this.initialValue);
                        this.reset();
                    },
                ),
            );
        });
    }

    /**
     * Records the explicit field name, including an empty name that excludes the field from
     * `FormData`.
     * @param changes Latest changes to public inputs.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.nativeName.onChanges(changes);
        if (this.disabled() || this.readonly()) {
            this.cancelInteraction();
        } else if (changes['value'] || changes['alpha']) {
            this.eyedropper.cancel();
        }
    }

    /**
     * Reads the Signal Forms field name after adjacent directives initialize and saves the value
     * for standalone resets.
     */
    ngOnInit(): void {
        this.nativeName.initialize();
        this.initialValue = this.value();
    }

    /**
     * Reconnects the reset listener only when the `FormControl` instance changes. Watching value
     * changes alone misses same-color resets while an input still has an uncommitted draft.
     */
    ngDoCheck(): void {
        // Signal Forms also exposes NgControl, but its adapter calls reset directly
        // and has no AbstractControl event stream.
        const candidate = this.ngControl?.control;
        const current = candidate instanceof AbstractControl ? candidate : null;
        if (current === this.observed) return;
        this.resetSubscription?.unsubscribe();
        this.observed = current;
        this.resetSubscription = current?.events.subscribe((event) => {
            if (event instanceof FormResetEvent) this.reset();
        });
    }

    /**
     * Unsubscribes from the external `FormControl`, which can outlive the picker.
     */
    ngOnDestroy(): void {
        this.resetSubscription?.unsubscribe();
    }

    /**
     * Restores the initial editing mode after a form reset while keeping the owner's value. Signal
     * Forms calls this method directly. Restore grayscale hue even when the hex code stays the
     * same.
     */
    reset(): void {
        this.cancelInteraction();
        this.format.set('hex');
        // Angular calls reset before passing the new value to the model.
        // The next coordinate read uses the updated hex value.
        this.resetRevision.update((revision) => revision + 1);
    }

    /**
     * Focuses the main two-dimensional control for form navigation.
     * @param options Options for the native `focus` call.
     */
    focus(options?: FocusOptions): void {
        if (!this.isDisabled()) this.area()?.nativeElement.focus(options);
    }

    /**
     * Notifies the form only when focus leaves the entire panel so `updateOn: 'blur'` does not
     * commit edits between channels.
     * @param event Focus change on a descendant.
     */
    protected onFocusOut(event: FocusEvent): void {
        if (isDomNode(event.relatedTarget) && this.host.contains(event.relatedTarget)) return;
        this.touch.emit();
    }

    /**
     * Cancels pending work on disable or reset so a late browser response cannot overwrite the
     * restored value.
     */
    private cancelInteraction(): void {
        this.drag = null;
        this.draft.set(null);
        this.eyedropper.cancel();
    }

    /**
     * Applies a validated swatch and preserves hue for neutral colors.
     * @param sample Normalized color from a palette button.
     */
    protected choose(sample: string): void {
        const next = parseHex(sample, this.color().h);
        if (next) this.commit(next);
    }

    /**
     * Reads the resolved direction of the container, including inherited CSS.
     * @param area Two-dimensional color control.
     */
    private isRtl(area: HTMLElement): boolean {
        const direction = area.ownerDocument.defaultView?.getComputedStyle(area).direction;
        return (direction || area.closest('[dir]')?.getAttribute('dir')) === 'rtl';
    }

    /**
     * Captures a mouse, pen, or primary touch. Skips zero-sized areas in hidden panels to avoid
     * converting pixel offsets against empty bounds.
     * @param event Primary pointer press.
     * @param area Focusable saturation and brightness surface.
     */
    protected startDrag(event: PointerEvent, area: HTMLElement): void {
        if (this.blocked() || event.button !== 0 || !event.isPrimary || this.drag) return;
        const bounds = area.getBoundingClientRect();
        if (bounds.width <= 0 || bounds.height <= 0) return;
        this.drag = { pointerId: event.pointerId, bounds, rtl: this.isRtl(area) };
        area.focus({ preventScroll: true });
        if (event.isTrusted) area.setPointerCapture?.(event.pointerId);
        this.moveDrag(event);
    }

    /**
     * Maps captured pointer coordinates to a range of 0–100. White stays at the inline start and
     * black at the bottom, including in RTL.
     * @param event Pointer movement inside or outside the surface.
     */
    protected moveDrag(event: PointerEvent): void {
        if (event.pointerId !== this.drag?.pointerId || this.blocked()) return;
        const { bounds, rtl } = this.drag;
        const x = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
        const y = clamp((event.clientY - bounds.top) / bounds.height, 0, 1);
        this.commit({ ...this.color(), s: (rtl ? 1 - x : x) * 100, v: (1 - y) * 100 });
    }

    /**
     * Stops tracking on release, cancellation, or loss of pointer capture.
     * @param event End of an individual pointer interaction.
     */
    protected stopDrag(event: PointerEvent): void {
        if (event.pointerId === this.drag?.pointerId) this.drag = null;
    }

    /**
     * Arrow keys move the marker one percentage point, or ten with Shift. Home and End set
     * saturation to its limits. PageUp and PageDown adjust brightness. Replayed arrows still
     * move the marker because the native surface cannot perform this action.
     * @param event Key press on the color surface.
     * @param area Element used to resolve the physical direction of arrow keys.
     */
    protected moveMarker(event: KeyboardEvent, area: HTMLElement): void {
        if (this.blocked() || event.altKey || event.ctrlKey || event.metaKey) return;
        const step = event.shiftKey ? 10 : 1;
        let { s, v } = this.color();
        switch (event.key) {
            case 'ArrowRight':
                s += this.isRtl(area) ? -step : step;
                break;
            case 'ArrowLeft':
                s += this.isRtl(area) ? step : -step;
                break;
            case 'ArrowUp':
                v += step;
                break;
            case 'ArrowDown':
                v -= step;
                break;
            case 'PageUp':
                v += 10;
                break;
            case 'PageDown':
                v -= 10;
                break;
            case 'Home':
                s = 0;
                break;
            case 'End':
                s = 100;
                break;
            default:
                return;
        }
        preventUiDefault(event);
        event.stopPropagation();
        this.commit({ ...this.color(), s, v });
    }

    /**
     * Updates a linear slider. Native range inputs lack `readonly` support, so restore the
     * position even after an externally triggered input event.
     * @param field Native slider with keyboard and touch support.
     * @param channel Hue in degrees or opacity as a percentage.
     */
    protected slide(field: HTMLInputElement, channel: 'h' | 'a'): void {
        if (this.blocked()) {
            field.value = String(channel === 'h' ? this.hue() : this.opacity());
            return;
        }
        const value = field.valueAsNumber;
        this.commit({ ...this.color(), [channel]: channel === 'h' ? value : value / 100 });
    }

    /**
     * Switches the display format without rounding any channels.
     * @param value Selected option from the native list.
     */
    protected setFormat(value: string): void {
        if (!this.isDisabled() && (value === 'hex' || value === 'rgb' || value === 'hsl')) {
            this.format.set(value);
        }
    }

    /**
     * Stores partial input separately from the committed color. The first keystroke supersedes any
     * pending screen color selection.
     * @param field Editor for a single value.
     * @param channel Numeric channel. Omit for hex input.
     */
    protected edit(field: HTMLInputElement, channel?: Channel): void {
        if (this.blocked()) {
            field.value = String(channel?.value ?? this.hex());
            return;
        }
        if (this.eyedropper.pending()) this.eyedropper.cancel();
        this.draft.set({ key: channel?.key ?? 'hex', text: field.value });
    }

    /**
     * Keeps text edits local until Enter or blur. Escape cancels only the pending edit within the
     * popup. Enter may confirm an edit after hydration without trying to cancel its original
     * keyboard event.
     * @param event Key press in the field.
     * @param field Input containing the caret.
     * @param channel Numeric channel used to restore the value.
     */
    protected onFieldKey(event: KeyboardEvent, field: HTMLInputElement, channel?: Channel): void {
        if (event.isComposing) return;
        if (event.key === 'Enter') {
            preventUiDefault(event);
            this.confirm(field, channel, true);
        } else if (event.key === 'Escape' && this.draft() !== null) {
            preventUiDefault(event);
            event.stopPropagation();
            this.draft.set(null);
            field.value = String(channel?.value ?? this.hex());
        }
    }

    /**
     * Accepts a number or a short or full hex code. Enter leaves incomplete text available for
     * correction. Blur restores the current color.
     * @param field Active input.
     * @param channel Numeric channel or the full color.
     * @param keepInvalid Whether to retain invalid text for correction.
     */
    protected confirm(field: HTMLInputElement, channel?: Channel, keepInvalid = false): void {
        const draft = this.draft();
        if (draft?.key !== (channel?.key ?? 'hex')) return;
        const next = channel
            ? this.withChannel(channel, draft.text)
            : parseHex(draft.text, this.color().h);
        if (!next && keepInvalid) {
            this.draft.set({ ...draft, rejected: true });
            return;
        }
        if (next) this.commit(next);
        this.draft.set(null);
        const latest = channel && this.channels().find((item) => item.key === channel.key);
        field.value = String(latest?.value ?? this.hex());
    }

    /**
     * Replaces only the edited channel. Rounding other HSL channels or alpha would cause
     * successive edits to change neighboring fields.
     * @param channel Scale and upper bound for this input.
     * @param text Numeric draft.
     * @returns Updated color, or `null` for an empty or incomplete number.
     */
    private withChannel(channel: Channel, text: string): Hsva | null {
        const inputValue = Number(text);
        if (!text.trim() || !Number.isFinite(inputValue)) return null;
        const value = clamp(Math.round(inputValue), 0, channel.max);
        const color = this.color();
        if (channel.key === 'a') return { ...color, a: value / 100 };
        if (this.format() === 'rgb')
            return fromRgb({ ...toRgb(color), [channel.key]: value }, color.h);
        return fromHsl({ ...toHsl(color), [channel.key]: value });
    }

    /**
     * Updates the exact coordinates and reports a change in color bytes once.
     * @param next Channel values before normalization and hex rounding.
     * @param source Local edits cancel earlier eyedropper requests. The eyedropper itself finishes
     *   without canceling its own signal.
     */
    private commit(next: Hsva, source: 'panel' | 'screen' = 'panel'): void {
        // Check the DOM for synchronous fieldset changes before the observer runs.
        // The template reads the shared computed state.
        if (this.blocked() || this.fieldset.isDisabled()) return;
        if (source === 'panel' && this.eyedropper.pending()) this.eyedropper.cancel();
        const color = normalizeHsva(next);
        const hex = toHex(color, this.alpha());
        this.value.set(hex);
        this.selected.set(color);
    }
}

import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';
import type { UiIcon } from '../../utils/icon';
import { LoaderCircle } from '@lucide/icons';
import { cn } from '../../utils/cn';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import type {
    UiSpinnerLabelPosition,
    UiSpinnerSize,
    UiSpinnerState,
    UiSpinnerTone,
    UiSpinnerValueFormatter,
    UiSpinnerVariant,
} from './spinner.types';

/**
 * Leave room for the progress ring's stroke inside the 24×24 viewBox.
 */
const CIRCLE_RADIUS = 10;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

/**
 * Use literal classes so Tailwind can discover them. An explicit CSS size is only needed when a
 * visible label makes the host larger than the icon.
 */
const SIZES: Readonly<Record<UiSpinnerSize, { readonly className: string; readonly length: string }>> = {
    default: { className: 'size-4', length: '1rem' },
    xs: { className: 'size-3', length: '.75rem' },
    sm: { className: 'size-4', length: '1rem' },
    md: { className: 'size-5', length: '1.25rem' },
    lg: { className: 'size-6', length: '1.5rem' },
    xl: { className: 'size-8', length: '2rem' },
    '2xl': { className: 'size-10', length: '2.5rem' },
};

/**
 * Theme tokens supply the color. A standard `text-*` class can override it.
 */
const TONES: Readonly<Record<UiSpinnerTone, string>> = {
    current: 'text-current',
    primary: 'text-primary',
    accent: 'text-accent-foreground',
    muted: 'text-muted-foreground',
    destructive: 'text-destructive',
};

/**
 * Accepts numbers and numeric strings without coercing arbitrary objects. Empty values, NaN, and
 * infinity indicate indeterminate progress.
 */
function nullableNumber(value: unknown): number | null {
    if (typeof value !== 'number' && typeof value !== 'string') {
        return null;
    }
    if (typeof value === 'string' && value.trim() === '') {
        return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

/**
 * Falls back to 100 for a zero or negative maximum to avoid invalid division.
 */
function positiveNumber(value: unknown): number {
    const number = nullableNumber(value);
    return number !== null && number > 0 ? number : 100;
}

/**
 * Preserves an omitted setting as null while supporting a bare HTML boolean attribute.
 */
function nullableBoolean(value: unknown): boolean | null {
    return value === null || value === undefined ? null : booleanAttribute(value);
}

/**
 * Compact loading indicator with inherited sizing and color. Defaults to a 16 px Lucide
 * LoaderCircle with constant-speed rotation. A custom `class="size-*"` scales the entire graphic,
 * including the nested SVG. Determinate progress and existing variants work without JavaScript
 * timers, observers, or browser globals.
 */
@Component({
    selector: 'ui-spinner',
    imports: [UiControlGlyphComponent],
    templateUrl: './spinner.component.html',
    styleUrl: './spinner.component.scss',
    host: {
        'data-slot': 'spinner',
        '[class]': 'hostClass()',
        '[style.--ui-spinner-size]': 'indicatorLength()',
        '[attr.data-state]': 'state()',
        '[attr.data-variant]': 'resolvedVariant()',
        '[attr.data-size]': 'size()',
        '[attr.data-tone]': 'tone()',
        '[attr.data-percent]': 'isDeterminate() ? roundedPercent() : null',
        '[attr.data-with-text]': 'hasText() ? "" : null',
        '[attr.role]': 'hiddenFromAccessibility() ? null : isDeterminate() ? "progressbar" : "status"',
        '[attr.aria-label]': 'hiddenFromAccessibility() ? null : accessibleLabel()',
        '[attr.aria-hidden]': 'hiddenFromAccessibility() ? "true" : null',
        '[attr.aria-valuemin]': '!hiddenFromAccessibility() && isDeterminate() ? 0 : null',
        '[attr.aria-valuemax]': '!hiddenFromAccessibility() && isDeterminate() ? 100 : null',
        '[attr.aria-valuenow]': '!hiddenFromAccessibility() && isDeterminate() ? roundedPercent() : null',
        '[attr.aria-valuetext]': '!hiddenFromAccessibility() && isDeterminate() ? formattedValue() : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSpinnerComponent {
    /**
     * Size and color of a standalone indicator. Host classes apply last so size-6, text-primary,
     * and responsive utilities keep their expected precedence.
     */
    readonly size = input<UiSpinnerSize>('default');

    /**
     * Selects a semantic color. Use current to inherit the surrounding text color or a `text-*`
     * class to override the selected tone.
     */
    readonly tone = input<UiSpinnerTone>('current');

    /**
     * Selects a circle, dots, bars, or pulse for indeterminate loading. A known percentage always
     * uses a progress ring.
     */
    readonly variant = input<UiSpinnerVariant>('circle');

    /**
     * Applies classes to the root last and supports responsive utilities. On a standalone icon,
     * `size-*` also resizes the nested SVG.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Defaults to Lucide. A custom UiIcon replaces the graphic while preserving spinner behavior.
     * The template renders the SVG with `size-full` so a parent button's ordinary icon styles
     * cannot override its size. The component never interprets arbitrary HTML.
     */
    readonly icon = input<UiIcon>(LoaderCircle);

    /**
     * Determinate progress uses value and max unless percent takes precedence. With no percentage,
     * a null value keeps the indicator indeterminate.
     */
    readonly value = input<number | null, unknown>(null, { transform: nullableNumber });

    /**
     * Positive maximum for value. Invalid values fall back to 100 to prevent division by zero and
     * invalid ARIA attributes.
     */
    readonly max = input<number, unknown>(100, { transform: positiveNumber });

    /**
     * An explicit percentage takes precedence over value and max and is clamped to 0–100. Pass null
     * to calculate progress from value or show indeterminate loading when no value is available.
     */
    readonly percent = input<number | null, unknown>(null, { transform: nullableNumber });

    /**
     * Localized accessible label, visually hidden by default. A standard `aria-label` overrides it
     * for this instance without changing the visible text.
     */
    readonly label = input($localize`:@@components.spinner.spinner.text.001:Загрузка`);
    protected readonly localizedLabel = uiLabel(this.label, 'components.spinner.spinner.text.001', 'Loading');

    /**
     * Overrides the accessible name without changing the visible label. Decorative indicators omit
     * both the name and the role.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

    /**
     * Hides a redundant indicator from screen readers, for example next to button text. The graphic
     * and animation remain visible.
     */
    readonly decorative = input(false, { transform: booleanAttribute });

    /**
     * The standard HTML attribute behaves like decorative. Angular's booleanAttribute keeps the
     * string "false" from hiding content.
     */
    readonly ariaHidden = input(false, { alias: 'aria-hidden', transform: booleanAttribute });

    /**
     * Optional labels and numeric progress remain available for existing screens. In overlay mode,
     * only the value inside the ring is visible.
     */
    readonly labelPosition = input<UiSpinnerLabelPosition>('right');

    /**
     * Shows label text outside the graphic without resizing the icon. In overlay mode, the label
     * supplies only the accessible name.
     */
    readonly showLabel = input(false, { transform: booleanAttribute });

    /**
     * Displays a formatted value only for known progress. labelPosition places it beside or inside
     * the ring.
     */
    readonly showValue = input(false, { transform: booleanAttribute });

    /**
     * Formats normalized progress for both visible text and `aria-valuetext`. A shared computed
     * signal avoids calling the formatter for each output.
     */
    readonly valueFormatter = input<UiSpinnerValueFormatter | null>(null);

    /**
     * By default, a rotating icon has no track and a progress ring does. An explicit true or false
     * preserves the existing showTrack preference.
     */
    readonly showTrack = input<boolean | null, unknown>(null, { transform: nullableBoolean });

    protected readonly circumference = CIRCLE_CIRCUMFERENCE.toFixed(3);
    protected readonly indicatorLength = computed(() => SIZES[this.size()].length);
    protected readonly hiddenFromAccessibility = computed(() => this.decorative() || this.ariaHidden());
    protected readonly accessibleLabel = computed(() => this.ariaLabel() ?? this.localizedLabel());
    protected readonly isDeterminate = computed(() => this.percent() !== null || this.value() !== null);
    protected readonly resolvedPercent = computed(() => {
        const percent = this.percent() ?? ((this.value() ?? 0) / this.max()) * 100;
        return Math.min(100, Math.max(0, percent));
    });
    protected readonly roundedPercent = computed(() => Math.round(this.resolvedPercent()));
    protected readonly state = computed<UiSpinnerState>(() => {
        if (!this.isDeterminate()) {
            return 'indeterminate';
        }
        return this.resolvedPercent() >= 100 ? 'complete' : 'loading';
    });
    protected readonly resolvedVariant = computed(() => (this.isDeterminate() ? 'circle' : this.variant()));
    protected readonly trackVisible = computed(() => this.showTrack() ?? this.isDeterminate());
    protected readonly formattedValue = computed(
        () =>
            this.valueFormatter()?.({
                value: this.value(),
                max: this.max(),
                percent: this.resolvedPercent(),
            }) ?? `${this.roundedPercent()}%`,
    );
    protected readonly dashOffset = computed(() =>
        (CIRCLE_CIRCUMFERENCE * (1 - this.resolvedPercent() / 100)).toFixed(3),
    );
    protected readonly visibleLabel = computed(() => this.showLabel() && this.labelPosition() !== 'overlay');
    protected readonly overlayValue = computed(
        () => this.showValue() && this.isDeterminate() && this.labelPosition() === 'overlay',
    );
    protected readonly sideValue = computed(
        () => this.showValue() && this.isDeterminate() && this.labelPosition() !== 'overlay',
    );
    protected readonly hasText = computed(() => this.visibleLabel() || this.sideValue());
    protected readonly hostClass = computed(() =>
        cn(
            'inline-flex shrink-0 items-center justify-center align-middle',
            TONES[this.tone()],
            this.hasText() ? 'gap-2' : SIZES[this.size()].className,
            this.hasText() && this.labelPosition() === 'bottom' && 'flex-col gap-1.5 text-center',
            this.className(),
        ),
    );
}

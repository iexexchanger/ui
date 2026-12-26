import { uiLabel } from '../../utils/locale';
import { NgTemplateOutlet } from '@angular/common';
import { clampNumber } from '../../utils/number';
import { cn } from '../../utils/cn';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import type {
    UiProgressLabelPosition,
    UiProgressOrientation,
    UiProgressRadius,
    UiProgressSize,
    UiProgressState,
    UiProgressTone,
    UiProgressValueFormatter,
    UiProgressVariant,
} from './progress.types';

/**
 * Height of a horizontal progress bar.
 *
 * Spell out each class in full so Tailwind 4 can detect it at build time.
 */
const HORIZONTAL_SIZE_CLASS_MAP: Record<UiProgressSize, string> = {
    xs: 'h-1',
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
    xl: 'h-4',
};

/**
 * Size of a vertical progress bar.
 *
 * Sets both width and height.
 */
const VERTICAL_SIZE_CLASS_MAP: Record<UiProgressSize, string> = {
    xs: 'h-20 w-1',
    sm: 'h-24 w-1.5',
    md: 'h-28 w-2',
    lg: 'h-32 w-3',
    xl: 'h-40 w-4',
};

/**
 * Font size for the label and value.
 */
const TEXT_SIZE_CLASS_MAP: Record<UiProgressSize, string> = {
    xs: 'text-xs',
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-sm',
    xl: 'text-sm',
};

/**
 * Corner radius for the track and indicator.
 */
const RADIUS_CLASS_MAP: Record<UiProgressRadius, string> = {
    none: 'rounded-none',
    sm: 'rounded-sm',
    md: 'rounded-md',
    lg: 'rounded-lg',
    full: 'rounded-full',
};

/**
 * Main indicator color.
 */
const INDICATOR_TONE_CLASS_MAP: Record<UiProgressTone, string> = {
    primary: 'bg-primary',
    accent: 'bg-accent-foreground',
    muted: 'bg-muted-foreground',
    destructive: 'bg-destructive',
    success: 'bg-success',
    warning: 'bg-warning',
    info: 'bg-info',
};

/**
 * Buffer layer color.
 *
 * Keep the buffer less prominent than the main indicator.
 */
const BUFFER_TONE_CLASS_MAP: Record<UiProgressTone, string> = {
    primary: 'bg-primary/25',
    accent: 'bg-accent-foreground/25',
    muted: 'bg-muted-foreground/25',
    destructive: 'bg-destructive/25',
    success: 'bg-success/25',
    warning: 'bg-warning/25',
    info: 'bg-info/25',
};

/**
 * Converts the input to a number or `null`.
 *
 * A `null` value means progress is indeterminate.
 */
function coerceNullableNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    const numericValue = Number(value);

    return Number.isFinite(numericValue) ? numericValue : null;
}

/**
 * Normalizes `max` to a positive number.
 *
 * Guards against division by zero, `NaN`, and negative values.
 */
function coercePositiveNumber(value: unknown): number {
    const numericValue = Number(value);

    return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : 100;
}

/**
 * Displays completion and buffered progress with an accessible name and value. The indicator
 * remains indeterminate until a value becomes available.
 */
@Component({
    selector: 'ui-progress',
    imports: [NgTemplateOutlet],
    templateUrl: './progress.component.html',
    styleUrl: './progress.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'data-slot': 'progress',

        '[attr.data-state]': 'state()',
        '[attr.data-size]': 'size()',
        '[attr.data-tone]': 'tone()',
        '[attr.data-variant]': 'variant()',
        '[attr.data-orientation]': 'orientation()',
        '[attr.data-percent]': 'dataPercent()',
        '[attr.data-buffer-percent]': 'dataBufferPercent()',

        role: 'progressbar',
        '[attr.aria-label]': 'localizedLabel()',
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        '[attr.aria-valuenow]': 'ariaValueNow()',
        '[attr.aria-valuetext]': 'ariaValueText()',
        '[attr.aria-busy]': 'ariaBusy()',

        '[class]': 'hostClass()',
    },
})
export class UiProgressComponent {
    /**
     * Current progress value.
     *
     * For example, `value = 40` and `max = 100` produce 40%.
     */
    readonly value = input<number | null, unknown>(null, {
        transform: coerceNullableNumber,
    });

    /**
     * Maximum progress value.
     */
    readonly max = input<number, unknown>(100, {
        transform: coercePositiveNumber,
    });

    /**
     * Progress supplied directly as a percentage.
     *
     * Takes precedence over `value / max`.
     */
    readonly percent = input<number | null, unknown>(null, {
        transform: coerceNullableNumber,
    });

    /**
     * Amount buffered so far.
     *
     * For example, `value = 40` and `bufferValue = 70`.
     */
    readonly bufferValue = input<number | null, unknown>(null, {
        transform: coerceNullableNumber,
    });

    /**
     * Buffer progress supplied directly as a percentage.
     *
     * Takes precedence over `bufferValue / max`.
     */
    readonly bufferPercent = input<number | null, unknown>(null, {
        transform: coerceNullableNumber,
    });

    /**
     * Size of the progress bar.
     */
    readonly size = input<UiProgressSize>('md');

    /**
     * Progress bar color.
     */
    readonly tone = input<UiProgressTone>('primary');

    /**
     * Visual style of the progress bar.
     */
    readonly variant = input<UiProgressVariant>('default');

    /**
     * Orientation of the progress bar.
     */
    readonly orientation = input<UiProgressOrientation>('horizontal');

    /**
     * Corner radius of the progress bar.
     */
    readonly radius = input<UiProgressRadius>('full');

    /**
     * Text used for both `aria-label` and the visible label.
     */
    readonly label = input($localize`:@@components.progress.progress.text.001:Прогресс`);
    protected readonly localizedLabel = uiLabel(this.label, 'components.progress.progress.text.001', 'Progress');

    /**
     * Placement of the label and value.
     */
    readonly labelPosition = input<UiProgressLabelPosition>('none');

    /**
     * Whether to show the visible label.
     */
    readonly showLabel = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Whether to display the progress value.
     */
    readonly showValue = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Whether to show stripes.
     */
    readonly striped = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Whether to animate the stripes.
     */
    readonly animated = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Whether the progress bar is disabled.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Custom formatter for the progress value.
     */
    readonly valueFormatter = input<UiProgressValueFormatter | null>(null);

    /**
     * Whether a determinate progress value is available.
     */
    protected readonly isDeterminate = computed<boolean>(() => {
        return this.percent() !== null || this.value() !== null;
    });

    /**
     * Resolved progress percentage.
     *
     * Uses `percent` first, then `value / max * 100`, and falls back to 0 for indeterminate
     * progress.
     */
    protected readonly resolvedPercent = computed<number>(() => {
        const directPercent = this.percent();

        if (directPercent !== null) {
            return clampNumber(directPercent, 0, 100);
        }

        const value = this.value();

        if (value === null) {
            return 0;
        }

        return clampNumber((value / this.max()) * 100, 0, 100);
    });

    /**
     * Whether a buffer value is available.
     */
    protected readonly hasBuffer = computed<boolean>(() => {
        return this.bufferPercent() !== null || this.bufferValue() !== null;
    });

    /**
     * Resolved buffer percentage.
     *
     * Buffered progress cannot fall below the main progress value.
     */
    protected readonly resolvedBufferPercent = computed<number | null>(() => {
        const directBufferPercent = this.bufferPercent();

        if (directBufferPercent !== null) {
            return clampNumber(Math.max(directBufferPercent, this.resolvedPercent()), 0, 100);
        }

        const bufferValue = this.bufferValue();

        if (bufferValue === null) {
            return null;
        }

        return clampNumber(Math.max((bufferValue / this.max()) * 100, this.resolvedPercent()), 0, 100);
    });

    /**
     * Current progress state.
     */
    protected readonly state = computed<UiProgressState>(() => {
        if (!this.isDeterminate()) {
            return 'indeterminate';
        }

        return this.resolvedPercent() >= 100 ? 'complete' : 'loading';
    });

    /**
     * Value of `data-percent` for styling and tests.
     */
    protected readonly dataPercent = computed<string | null>(() => {
        return this.isDeterminate() ? String(Math.round(this.resolvedPercent())) : null;
    });

    /**
     * Value of `data-buffer-percent` for styling and tests.
     */
    protected readonly dataBufferPercent = computed<string | null>(() => {
        const bufferPercent = this.resolvedBufferPercent();

        return bufferPercent === null ? null : String(Math.round(bufferPercent));
    });

    /**
     * CSS variable for the main progress value.
     *
     * Return a number such as `45` rather than a percentage string like `45%`. The SCSS scales
     * it with `calc(var(...) * 0.01)`.
     */
    protected readonly progressValueStyle = computed<string>(() => {
        return String(this.resolvedPercent());
    });

    /**
     * CSS variable for the buffered value.
     */
    protected readonly bufferValueStyle = computed<string>(() => {
        const bufferPercent = this.resolvedBufferPercent();

        return String(bufferPercent ?? 0);
    });

    /**
     * Omit `aria-valuenow` when progress is indeterminate.
     */
    protected readonly ariaValueNow = computed<string | null>(() => {
        return this.isDeterminate() ? String(Math.round(this.resolvedPercent())) : null;
    });

    /**
     * Readable progress value for screen readers.
     */
    protected readonly ariaValueText = computed<string | null>(() => {
        return this.isDeterminate() ? this.formattedValue() : null;
    });

    /**
     * `aria-busy` indicates that the operation is still in progress.
     */
    protected readonly ariaBusy = computed<'true' | 'false'>(() => {
        return this.state() === 'complete' ? 'false' : 'true';
    });

    /**
     * Formatted progress value.
     */
    protected readonly formattedValue = computed<string>(() => {
        const formatter = this.valueFormatter();

        if (formatter) {
            return formatter({
                value: this.value(),
                max: this.max(),
                percent: this.resolvedPercent(),
                bufferPercent: this.resolvedBufferPercent(),
                state: this.state(),
            });
        }

        return `${Math.round(this.resolvedPercent())}%`;
    });

    /**
     * Reserve space above or below the bar only when a label or numeric value is visible.
     */
    protected readonly hasCaption = computed(() =>
        this.showLabel() || (this.showValue() && this.isDeterminate()),
    );

    /**
     * Whether to display the value inside the progress bar.
     */
    protected readonly shouldShowInsideValue = computed<boolean>(() => {
        return (
            this.showValue() &&
            this.isDeterminate() &&
            this.labelPosition() === 'inside' &&
            this.orientation() === 'horizontal'
        );
    });

    /**
     * CSS classes for the host element.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex min-w-0',
            this.orientation() === 'horizontal' && 'w-full flex-col',
            this.orientation() === 'vertical' && 'inline-flex items-center',
            this.disabled() && 'pointer-events-none opacity-50',
        );
    });

    /**
     * CSS classes for the label and value container.
     */
    protected readonly metaClass = computed<string>(() => {
        return cn(
            'flex min-w-0 items-center justify-between gap-3',
            this.labelPosition() === 'top' && 'mb-1.5',
            this.labelPosition() === 'bottom' && 'mt-1.5',
            TEXT_SIZE_CLASS_MAP[this.size()],
        );
    });

    /**
     * CSS classes for the label.
     */
    protected readonly labelClass = computed<string>(() => {
        return cn('min-w-0 truncate font-medium text-foreground', TEXT_SIZE_CLASS_MAP[this.size()]);
    });

    /**
     * CSS classes for the value.
     */
    protected readonly valueClass = computed<string>(() => {
        return cn(
            'shrink-0 font-medium tabular-nums text-muted-foreground',
            TEXT_SIZE_CLASS_MAP[this.size()],
        );
    });

    /**
     * CSS classes for the track.
     */
    protected readonly trackClass = computed<string>(() => {
        return cn(
            'ui-progress__track relative overflow-hidden bg-muted',
            this.orientation() === 'horizontal' && 'w-full',
            this.orientation() === 'horizontal' && HORIZONTAL_SIZE_CLASS_MAP[this.size()],
            this.orientation() === 'vertical' && VERTICAL_SIZE_CLASS_MAP[this.size()],
            RADIUS_CLASS_MAP[this.radius()],
            this.variant() === 'outline' && 'border border-border bg-background',
            this.variant() === 'soft' && 'bg-muted/70',
        );
    });

    /**
     * CSS classes for the buffer indicator.
     */
    protected readonly bufferClass = computed<string>(() => {
        return cn(
            'ui-progress__buffer absolute inset-0',
            BUFFER_TONE_CLASS_MAP[this.tone()],
            RADIUS_CLASS_MAP[this.radius()],
            this.orientation() === 'horizontal' && 'origin-left',
            this.orientation() === 'vertical' && 'origin-bottom',
        );
    });

    /**
     * CSS classes for the main indicator.
     */
    protected readonly indicatorClass = computed<string>(() => {
        return cn(
            'ui-progress__indicator absolute inset-0',
            INDICATOR_TONE_CLASS_MAP[this.tone()],
            RADIUS_CLASS_MAP[this.radius()],
            this.orientation() === 'horizontal' && 'origin-left',
            this.orientation() === 'vertical' && 'origin-bottom',
            this.striped() && 'ui-progress__indicator--striped',
            this.striped() && this.animated() && 'ui-progress__indicator--animated',
            this.state() === 'indeterminate' && 'ui-progress__indicator--indeterminate',
            this.orientation() === 'vertical' &&
                this.state() === 'indeterminate' &&
                'ui-progress__indicator--indeterminate-vertical',
        );
    });

    /**
     * CSS classes for the value inside the progress bar.
     */
    protected readonly insideValueClass = computed<string>(() => {
        return cn(
            'pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-2 text-[11px] font-medium tabular-nums text-primary-foreground',
            this.size() === 'xs' && 'sr-only',
            this.size() === 'sm' && 'text-[10px]',
        );
    });
}

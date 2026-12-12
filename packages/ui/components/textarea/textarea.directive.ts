import { isPlatformBrowser } from '@angular/common';
import {
    DestroyRef,
    Directive,
    ElementRef,
    Injector,
    PendingTasks,
    PLATFORM_ID,
    Renderer2,
    afterNextRender,
    afterRenderEffect,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    signal,
} from '@angular/core';
import type { AfterRenderRef, AfterViewInit, DoCheck, OnDestroy } from '@angular/core';
import { NgControl } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';

import { cn } from '../../utils';

/**
 * Base classes for the iEX UI textarea.
 *
 * This primitive styles a native textarea. Compose labels, descriptions, and error messages
 * outside the directive.
 *
 * The fill and border use `--input-background` and `--input`, just like Input. The field
 * palette stays independent of the page background.
 */
const TEXTAREA_BASE_CLASS = cn(
    'flex min-h-20 w-full rounded-[var(--input-border-radius,var(--field-container-radius,var(--radius-lg)))] border border-input bg-input-background px-3 py-2 text-base shadow-xs',
    'resize-y outline-none transition-[color,box-shadow,border-color,height]',
    'placeholder:text-muted-foreground',
    'selection:bg-primary selection:text-primary-foreground',
    'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
    'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30',
    'aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20',
    'dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
    'md:text-sm',
);

/**
 * Converts an input value to a row count.
 *
 * @param value Input value.
 * @returns Row count, or `null`.
 */
function coerceRows(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    const parsed = typeof value === 'number'
        ? value
        : Number(value);

    if (!Number.isFinite(parsed)) {
        return null;
    }

    return Math.max(1, Math.floor(parsed));
}

/**
 * Native textarea with iEX UI styling.
 *
 * Set `autosize` to adjust the height automatically. Use `autosizeMinRows` and
 * `autosizeMaxRows` to set the lower and upper row limits.
 *
 * Height stays in sync with native input, form resets, CVA, and Signal Forms, including classic
 * model writes with `emitEvent: false`. The native `aria-invalid` attribute remains intact
 * unless explicitly overridden. `invalid=true` takes precedence over the `aria-invalid` input.
 * Releasing control restores the previous state if the DOM still holds the directive's last
 * value.
 *
 * Basic usage
 * ```html
 * <textarea uiTextarea placeholder="Enter a message"></textarea>
 * ```
 *
 * Automatic height
 * ```html
 * <textarea uiTextarea autosize></textarea>
 * ```
 *
 * Automatic height with row limits
 * ```html
 * <textarea
 *     uiTextarea
 *     autosize
 *     autosizeMinRows="3"
 *     autosizeMaxRows="10"
 * ></textarea>
 * ```
 */
@Directive({
    selector: 'textarea[uiTextarea]',
    host: {
        'data-slot': 'textarea',
        '[class]': 'hostClasses()',
        '[attr.data-autosize]': 'autosize() ? "true" : null',
        '(input)': 'onInput()',
    },
})
export class UiTextareaDirective implements AfterViewInit, DoCheck, OnDestroy {
    /**
     * Native multiline input element.
     */
    private readonly hostElement = inject(ElementRef<HTMLTextAreaElement>).nativeElement;

    /**
     * Updates the managed ARIA attribute consistently in the browser and during SSR.
     */
    private readonly renderer = inject(Renderer2);
    private ownsAriaInvalid = false;
    private originalAriaInvalid: string | null = null;
    private managedAriaInvalid: string | null = null;

    /**
     * Injector for `afterNextRender`.
     */
    private readonly injector = inject(Injector);

    /**
     * Destruction state used to cancel deferred measurements.
     */
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Native reset completes after the event. Angular tracks the deferred read of the restored
     * value when determining stability.
     */
    private readonly pendingTasks = inject(PendingTasks);

    /**
     * ID of the platform running Angular.
     */
    private readonly platformId = inject(PLATFORM_ID);

    /**
     * Optional Angular Forms adapter.
     *
     * Enables resizing on programmatic value changes through `formControl.setValue()`,
     * `form.patchValue()`, and `ngModel` updates.
     */
    private readonly ngControl = inject(NgControl, {
        optional: true,
        self: true,
    });
    /**
     * Restores the current adapter when the form changes or the directive is destroyed. The
     * directive leaves the value flow intact and registers no separate CVA.
     */
    private observedValueAccessor: ControlValueAccessor | null = null;
    private restoreValueAccessor: (() => void) | null = null;
    /**
     * The native `form` attribute can designate a separate form as the reset owner.
     */
    private observedForm: HTMLFormElement | null = null;

    /**
     * Deferred resets keep Angular unstable until the native action finishes. Moving or
     * destroying the field clears timers and releases their `PendingTasks`.
     */
    private readonly pendingFormResets = new Map<ReturnType<typeof setTimeout>, () => void>();

    /**
     * Reads the final value after the native reset completes. A separate task runs after all
     * callbacks and the default action. A microtask could run before the next handler and
     * before the browser restores the value.
     */
    private readonly onFormReset = (event: Event): void => {
        const complete = this.pendingTasks.add();
        const timer = setTimeout(() => {
            this.pendingFormResets.delete(timer);
            try {
                if (!event.defaultPrevented && !this.destroyRef.destroyed) {
                    this.scheduleResize('value');
                }
            } finally {
                complete();
            }
        }, 0);
        this.pendingFormResets.set(timer, complete);
    };

    /**
     * Whether the current environment is a browser.
     */
    private readonly isBrowser = isPlatformBrowser(this.platformId);

    /**
     * Merges custom classes with the defaults through an input signal. Class changes also
     * trigger height measurement because fonts and padding can change even if the text and
     * width stay the same.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Whether the view is ready.
     */
    private readonly viewReady = signal(false);

    /**
     * `ResizeObserver` that updates automatic sizing when the textarea width changes.
     *
     * Width changes affect line wrapping and therefore `scrollHeight`.
     */
    private resizeObserver: ResizeObserver | null = null;

    /** A single pending measurement combines native input and Angular Forms events. */
    private pendingResize: AfterRenderRef | null = null;

    /** Size or configuration changes require measurement even when the text is unchanged. */
    private layoutInvalidated = false;

    /** The last measured text lets repeated writes of the same value skip measurement. */
    private lastMeasuredValue: string | null = null;

    /** Height changes made by the directive itself must not trigger a second measurement. */
    private observedWidth: number | null = null;

    /**
     * Visual and semantic invalid state.
     *
     * Controls `aria-invalid` and the error styles for the border and focus ring.
     */
    readonly invalid = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Native error state, including `grammar` and `spelling`. An explicit `null` removes the
     * attribute. With `undefined`, the caller retains control. A direct `attr.aria-invalid`
     * binding can update the DOM independently. Use this input for dynamic overrides alongside
     * `invalid`, since native writes that match the override are indistinguishable from
     * directive writes.
     */
    readonly ariaInvalid = input<boolean | 'true' | 'false' | 'grammar' | 'spelling' | null | undefined>(
        undefined,
        { alias: 'aria-invalid' },
    );

    /**
     * Enables automatic height adjustment for the textarea.
     *
     * Off by default to preserve the standard iEX UI textarea behavior.
     */
    readonly autosize = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Minimum row count when automatic sizing is enabled.
     *
     * Defaults to the current CSS minimum height.
     */
    readonly autosizeMinRows = input<number | null, unknown>(null, {
        transform: coerceRows,
    });

    /**
     * Maximum row count when automatic sizing is enabled.
     *
     * If omitted, the textarea can grow without an upper limit.
     */
    readonly autosizeMaxRows = input<number | null, unknown>(null, {
        transform: coerceRows,
    });

    /**
     * Final CSS classes for the textarea.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(
            TEXTAREA_BASE_CLASS,
            this.autosize() && 'resize-none overflow-hidden',
            this.className(),
        );
    });

    /**
     * Schedules measurement after model or configuration changes reach the DOM. Signal Forms is
     * observed through the public `NgControl.value` property, so normal application renders
     * skip checks and measurements for unchanged textareas. ARIA management is opt-in,
     * preserving native caller attributes and `uiFormControl` state by default.
     */
    public constructor() {
        effect(() => {
            const invalid = this.invalid();
            const ariaInvalid = this.ariaInvalid();
            if (!invalid && ariaInvalid === undefined) {
                this.releaseAriaInvalid();
                return;
            }

            if (!this.ownsAriaInvalid) {
                this.originalAriaInvalid = this.hostElement.getAttribute('aria-invalid');
                this.ownsAriaInvalid = true;
            }
            const value = invalid ? 'true' : ariaInvalid;
            this.managedAriaInvalid = value === null ? null : String(value);
            this.writeAriaInvalid(this.managedAriaInvalid);
        });
        afterRenderEffect({
            mixedReadWrite: () => {
                if (!this.autosize()) {
                    return;
                }
                // Signal Forms exposes a reactive getter here. The CVA below reports writes to
                // classic controls.
                void this.ngControl?.value;
                this.measureChangedContent();
            },
        });
        effect(() => {
            const viewReady = this.viewReady();
            const autosize = this.autosize();

            this.autosizeMinRows();
            this.autosizeMaxRows();
            this.className();

            if (!viewReady) {
                return;
            }

            if (!autosize) {
                this.cancelPendingResize();
                this.disconnectResizeObserver();
                this.resetAutosizeStyles();
                return;
            }

            this.connectResizeObserver();
            this.scheduleResize('layout');
        });
    }

    /**
     * Removes an override while preserving subsequent external DOM changes. Restore the
     * original attribute only if the directive's last write is still present. A different value
     * or a removal belongs to the caller. This comparison requires no observers and works
     * during SSR.
     */
    private releaseAriaInvalid(): void {
        if (!this.ownsAriaInvalid) {
            return;
        }
        if (this.hostElement.getAttribute('aria-invalid') === this.managedAriaInvalid) {
            this.writeAriaInvalid(this.originalAriaInvalid);
        }
        this.ownsAriaInvalid = false;
    }

    /**
     * Updates only explicitly managed ARIA state and skips duplicate writes.
     *
     * @param value Error state, or `null` to remove the attribute.
     */
    private writeAriaInvalid(value: string | null): void {
        if (this.hostElement.getAttribute('aria-invalid') === value) {
            return;
        }
        if (value === null) {
            this.renderer.removeAttribute(this.hostElement, 'aria-invalid');
        } else {
            this.renderer.setAttribute(this.hostElement, 'aria-invalid', value);
        }
    }

    /**
     * Initializes the directive after the first render.
     */
    public ngAfterViewInit(): void {
        this.viewReady.set(true);
        this.observeValueAccessor();
        this.synchronizeFormReset();
    }

    /**
     * Supports adapter replacement without recreating the textarea. The reference check
     * requires neither layout measurements nor an `AbstractControl`.
     */
    public ngDoCheck(): void {
        this.observeValueAccessor();
        this.synchronizeFormReset();
    }

    /**
     * Releases the size observer, native reset listener, and form adapter connection. Cancels
     * pending measurements before the element leaves the document.
     */
    public ngOnDestroy(): void {
        this.restoreValueAccessor?.();
        this.restoreValueAccessor = null;
        this.observedValueAccessor = null;
        this.observedForm?.removeEventListener('reset', this.onFormReset);
        this.observedForm = null;
        this.cancelPendingFormResets();
        this.cancelPendingResize();
        this.disconnectResizeObserver();
    }

    /**
     * Recalculates height as the user types.
     */
    protected onInput(): void {
        this.scheduleResize('value');
    }

    /**
     * Observes the public path from the model to the DOM in classic Angular Forms.
     *
     * `writeValue` runs even with `emitEvent: false`, when `valueChanges` stays silent. Signal
     * Forms can expose `NgControl` without `AbstractControl` or a CVA. Read its native value
     * after rendering without subscribing to an external model. Restore the original method
     * when the adapter changes or the directive is destroyed.
     */
    private observeValueAccessor(): void {
        if (!this.isBrowser) {
            return;
        }

        const accessor = this.ngControl?.valueAccessor ?? null;
        if (accessor === this.observedValueAccessor) {
            return;
        }

        this.restoreValueAccessor?.();
        this.restoreValueAccessor = null;
        this.observedValueAccessor = accessor;
        if (!accessor) {
            return;
        }

        const originalWriteValue = accessor.writeValue;
        const writeAndResize = (value: unknown): void => {
            originalWriteValue.call(accessor, value);
            this.scheduleResize('value');
        };
        accessor.writeValue = writeAndResize;
        this.restoreValueAccessor = () => {
            if (accessor.writeValue === writeAndResize) {
                accessor.writeValue = originalWriteValue;
            }
        };
        this.scheduleResize('value');
    }

    /**
     * Tracks the form that owns native reset, including through the `form` attribute. Moving
     * the field to another form detaches the previous listener after rendering.
     */
    private synchronizeFormReset(): void {
        if (!this.isBrowser) {
            return;
        }
        const form = this.autosize() ? this.hostElement.form : null;
        if (form === this.observedForm) {
            return;
        }
        this.observedForm?.removeEventListener('reset', this.onFormReset);
        this.cancelPendingFormResets();
        this.observedForm = form;
        form?.addEventListener('reset', this.onFormReset);
    }

    /**
     * Cancels the previous form's pending reset work and releases its tracked tasks. An old
     * event must never measure a field that moved or was destroyed.
     */
    private cancelPendingFormResets(): void {
        for (const [timer, complete] of this.pendingFormResets) {
            clearTimeout(timer);
            complete();
        }
        this.pendingFormResets.clear();
    }

    /**
     * Measures only changed text or explicitly invalidated dimensions. The post-render check
     * sees Signal Forms writes. Repeated Angular passes and overlapping form events require no
     * extra style reads.
     */
    private measureChangedContent(): void {
        if (!this.isBrowser || this.destroyRef.destroyed || !this.autosize() || !this.viewReady()) {
            return;
        }
        const needsMeasurement = this.layoutInvalidated || this.lastMeasuredValue !== this.hostElement.value;
        this.layoutInvalidated = false;
        if (needsMeasurement) {
            this.resizeToFitContent();
        }
    }

    /**
     * Schedules one measurement of the final state after rendering. Preserve the reason when
     * merging requests so a later form event with unchanged text cannot mask a layout change.
     */
    private scheduleResize(reason: 'value' | 'layout'): void {
        if (!this.isBrowser || this.destroyRef.destroyed || !this.autosize() || !this.viewReady()) {
            return;
        }

        this.layoutInvalidated ||= reason === 'layout';
        if (this.pendingResize) {
            return;
        }

        this.pendingResize = afterNextRender({
            // Shrinking a textarea requires resetting its height before reading `scrollHeight`.
            // Do both once for the final text in an explicit mixed read/write phase.
            mixedReadWrite: () => {
                this.pendingResize = null;
                this.measureChangedContent();
            },
        }, { injector: this.injector });
    }

    /** Cancels scheduled work when automatic sizing is disabled or the field is destroyed. */
    private cancelPendingResize(): void {
        this.pendingResize?.destroy();
        this.pendingResize = null;
        this.layoutInvalidated = false;
        this.lastMeasuredValue = null;
    }

    /**
     * Adjusts the textarea height to fit its content.
     */
    private resizeToFitContent(): void {
        if (!this.isBrowser || this.destroyRef.destroyed || !this.autosize()) {
            return;
        }

        const textarea = this.hostElement;
        const view = textarea.ownerDocument.defaultView;

        if (!view) {
            return;
        }

        const styles = view.getComputedStyle(textarea);

        const lineHeight = this.resolveLineHeight(styles);
        const paddingTop = this.parsePx(styles.paddingTop);
        const paddingBottom = this.parsePx(styles.paddingBottom);
        const borderTop = this.parsePx(styles.borderTopWidth);
        const borderBottom = this.parsePx(styles.borderBottomWidth);
        const cssMinHeight = this.parsePx(styles.minHeight);

        const verticalPadding = paddingTop + paddingBottom;
        const verticalBorder = borderTop + borderBottom;
        const borderBox = styles.boxSizing === 'border-box';
        const heightExtra = borderBox ? verticalPadding + verticalBorder : 0;

        const minRows = this.autosizeMinRows();
        const maxRows = this.autosizeMaxRows();

        const minHeightFromRows = minRows !== null
            ? (lineHeight * minRows) + heightExtra
            : 0;

        const minHeight = Math.max(cssMinHeight, minHeightFromRows);

        const maxHeightFromRows = maxRows !== null
            ? (lineHeight * maxRows) + heightExtra
            : Number.POSITIVE_INFINITY;
        const cssMaxHeight = styles.maxHeight.trim();
        const hasPixelMaxHeight = cssMaxHeight.endsWith('px');
        // Leave percentages and unresolved CSS expressions to the browser. `parseFloat` would
        // misinterpret `50%` as 50 px.
        const hasNativeMaxHeight = cssMaxHeight !== '' && cssMaxHeight !== 'none' && !hasPixelMaxHeight;
        // CSS gives `min-height` precedence when limits conflict. Apply the same rule to row
        // counts and respect the external `max-height`.
        const maxHeight = Math.max(minHeight, Math.min(
            maxHeightFromRows,
            hasPixelMaxHeight ? this.parsePx(cssMaxHeight) : Number.POSITIVE_INFINITY,
        ));

        /**
         * Reset the height before reading `scrollHeight` so the textarea can shrink as well as
         * grow.
         */
        textarea.style.height = 'auto';

        const scrollHeight = textarea.scrollHeight;
        // `scrollHeight` includes padding but excludes borders. Convert the measurement to the
        // box used for CSS `height`.
        const contentHeight = Math.max(0, scrollHeight + (borderBox ? verticalBorder : -verticalPadding));
        const nextHeight = Math.min(
            Math.max(contentHeight, minHeight),
            maxHeight,
        );

        textarea.style.height = `${nextHeight}px`;
        const overflowY = hasNativeMaxHeight || contentHeight > maxHeight ? 'auto' : 'hidden';
        if (textarea.style.overflowY !== overflowY) {
            textarea.style.overflowY = overflowY;
        }
        this.lastMeasuredValue = textarea.value;
    }

    /**
     * Restores standard textarea behavior when automatic sizing is turned off.
     */
    private resetAutosizeStyles(): void {
        if (!this.isBrowser) {
            return;
        }

        this.hostElement.style.height = '';
        this.hostElement.style.overflowY = '';
    }

    /**
     * Connects the `ResizeObserver`.
     */
    private connectResizeObserver(): void {
        const Observer: typeof ResizeObserver | undefined = this.hostElement.ownerDocument.defaultView?.ResizeObserver;
        if (!this.isBrowser || this.resizeObserver || !Observer) {
            return;
        }

        const observer = new Observer((entries) => {
            const entry = entries.find((candidate) => candidate.target === this.hostElement);
            if (!entry || entry.contentRect.width === this.observedWidth) {
                return;
            }

            this.observedWidth = entry.contentRect.width;
            this.scheduleResize('layout');
        });

        this.resizeObserver = observer;
        observer.observe(this.hostElement);
    }

    /**
     * Disconnects the `ResizeObserver`.
     */
    private disconnectResizeObserver(): void {
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;
        this.observedWidth = null;
    }

    /**
     * Parses a CSS value in pixels.
     *
     * @param value CSS value to parse.
     * @returns Numeric value in pixels.
     */
    private parsePx(value: string): number {
        const parsed = Number.parseFloat(value);

        return Number.isFinite(parsed) ? parsed : 0;
    }

    /**
     * Returns the line height in pixels.
     *
     * If the browser returns `normal`, derive a safe fallback from the current `font-size`.
     *
     * @param styles Computed styles of the textarea.
     * @returns Line height in pixels.
     */
    private resolveLineHeight(styles: CSSStyleDeclaration): number {
        const rawLineHeight = styles.lineHeight;

        if (rawLineHeight !== 'normal') {
            return this.parsePx(rawLineHeight);
        }

        const fontSize = this.parsePx(styles.fontSize);

        return fontSize > 0 ? fontSize * 1.4 : 20;
    }
}

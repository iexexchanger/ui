import { uiLabel } from '../../utils/locale';
import { cn } from '../../utils/cn';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    booleanAttribute,
    computed,
    inject,
    input,
    linkedSignal,
    numberAttribute,
    output,
} from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer, type Subscription } from 'rxjs';

import type { UiIcon } from '../../utils/icon';
import { Check, CircleExclamationPoint, Copy } from '@lucide/icons';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';

import type {
    UiClipboardCopiedEvent,
    UiClipboardSize,
    UiClipboardState,
    UiClipboardVariant,
} from './clipboard.types';

/**
 * Normalizes the delay before the button resets.
 */
function coerceResetDelay(value: unknown): number {
    const numericValue = numberAttribute(value);

    return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : 1400;
}

/**
 * Copies the current text with Angular CDK and reports the result through the button and a live
 * region. Changing the text or reaching `resetDelay` restores the initial state. Pass custom
 * `UiIcon` definitions to replace the Lucide defaults without registering a collection or adding a
 * rendering service.
 */
@Component({
    selector: 'ui-clipboard',
    imports: [UiControlGlyphComponent],
    templateUrl: './clipboard.component.html',
    styleUrl: './clipboard.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'data-slot': 'clipboard',
        '[attr.data-state]': 'state()',
        '[attr.data-variant]': 'variant()',
        '[attr.data-size]': 'size()',
        '[class]': 'hostClass()',
    },
})
export class UiClipboardComponent {
    /**
     * Uses the CDK Clipboard service directly to control state, animation, and emitted events.
     */
    private readonly clipboard = inject(Clipboard);

    /**
     * Stops the timer subscription when the component is destroyed.
     */
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Pending automatic reset. A subsequent click cancels the previous timer.
     */
    private resetSubscription: Subscription | null = null;

    /**
     * Text to copy.
     */
    readonly value = input.required<string>();

    /**
     * Text beside the button. Defaults to `value`.
     */
    readonly displayValue = input<string | null>(null);

    /**
     * Display variant.
     */
    readonly variant = input<UiClipboardVariant>('icon');

    /**
     * Control size.
     */
    readonly size = input<UiClipboardSize>('md');

    /**
     * Whether to show text beside the button.
     */
    readonly showText = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Disables the button.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * How long to show success or failure before returning to idle.
     */
    readonly resetDelay = input(1400, {
        transform: coerceResetDelay,
    });

    /**
     * Accessible label while idle.
     */
    readonly ariaLabel = input($localize`:@@components.clipboard.clipboard.text.001:Скопировать`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'components.clipboard.clipboard.text.001', 'Copy');

    /**
     * Message shown after a successful copy.
     */
    readonly copiedLabel = input($localize`:@@components.clipboard.clipboard.text.002:Скопировано`);
    protected readonly localizedCopiedLabel = uiLabel(this.copiedLabel, 'components.clipboard.clipboard.text.002', 'Copied');

    /**
     * Message shown when copying fails.
     */
    readonly errorLabel = input(
        $localize`:@@components.clipboard.clipboard.text.003:Не удалось скопировать`,
    );
    protected readonly localizedErrorLabel = uiLabel(this.errorLabel, 'components.clipboard.clipboard.text.003', 'Copy failed');

    /**
     * Button title.
     */
    readonly title = input<string | null>(null);

    /**
     * Copy icon.
     */
    readonly copyIcon = input<UiIcon>(Copy);

    /**
     * Success icon.
     */
    readonly successIcon = input<UiIcon>(Check);

    /**
     * Error icon.
     */
    readonly errorIcon = input<UiIcon>(CircleExclamationPoint);

    /**
     * Emits the result of the copy attempt.
     */
    readonly copied = output<UiClipboardCopiedEvent>();

    /**
     * Each result belongs to a specific value. Changing `value` immediately makes the new text
     * available to copy.
     */
    protected readonly state = linkedSignal<string, UiClipboardState>({
        source: this.value,
        computation: () => 'idle',
    });

    /**
     * Whether the button accepts clicks.
     */
    protected readonly isButtonDisabled = computed<boolean>(() => {
        return this.disabled() || !this.value();
    });

    /**
     * Resolved display text.
     */
    protected readonly visibleText = computed<string>(() => {
        return this.displayValue() ?? this.value();
    });

    /**
     * Current accessible label.
     */
    protected readonly resolvedAriaLabel = computed<string>(() => {
        switch (this.state()) {
            case 'success':
                return this.localizedCopiedLabel();

            case 'error':
                return this.localizedErrorLabel();

            case 'idle':
            default:
                return this.localizedAriaLabel();
        }
    });

    /**
     * Button title.
     */
    protected readonly resolvedTitle = computed<string>(() => {
        return this.title() ?? this.resolvedAriaLabel();
    });

    /**
     * Icon for the current state.
     */
    protected readonly currentIcon = computed<UiIcon>(() => {
        switch (this.state()) {
            case 'success':
                return this.successIcon();

            case 'error':
                return this.errorIcon();

            case 'idle':
            default:
                return this.copyIcon();
        }
    });

    /**
     * Status message for the live region.
     */
    protected readonly liveText = computed(() =>
        this.state() === 'idle' ? '' : this.resolvedAriaLabel(),
    );

    protected readonly hostClass = computed<string>(() => {
        return cn('inline-flex min-w-0 items-center', this.variant() !== 'icon' && 'gap-2');
    });

    protected readonly buttonClass = computed<string>(() => {
        return cn(
            'ui-clipboard__button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent transition-all duration-200',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            'disabled:pointer-events-none disabled:opacity-50',
            this.size() === 'sm' && 'size-8 text-sm',
            this.size() === 'md' && 'size-9 text-base',
            this.size() === 'lg' && 'size-10 text-lg',
            this.variant() !== 'button' &&
                'bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
            this.variant() === 'button' &&
                'border-border bg-background text-muted-foreground shadow-sm hover:bg-muted hover:text-foreground',
            this.state() === 'success' && 'text-success hover:text-success',
            this.state() === 'error' && 'text-destructive hover:text-destructive',
        );
    });

    protected readonly textClass = computed<string>(() => {
        return cn(
            'ui-clipboard__text min-w-0 truncate text-sm transition-colors duration-200',
            this.state() === 'idle' && 'text-muted-foreground',
            this.state() === 'success' && 'text-success',
            this.state() === 'error' && 'text-destructive',
        );
    });

    /**
     * Copies the current value to the clipboard.
     */
    protected copy(): void {
        if (this.isButtonDisabled()) {
            return;
        }

        const value = this.value();
        const copied = this.clipboard.copy(value);

        this.state.set(copied ? 'success' : 'error');
        this.copied.emit({ value, copied });
        this.scheduleReset();
    }

    /**
     * Schedules the return to idle.
     */
    private scheduleReset(): void {
        this.resetSubscription?.unsubscribe();

        this.resetSubscription = timer(this.resetDelay())
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.state.set('idle');
                this.resetSubscription = null;
            });
    }
}

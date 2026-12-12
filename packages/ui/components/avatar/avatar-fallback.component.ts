import { isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    PLATFORM_ID,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    linkedSignal,
    numberAttribute,
    untracked,
} from '@angular/core';

import { cn } from '../../utils';
import { UiAvatarComponent } from './avatar.component';
import { getAvatarInitials } from './avatar.utils';

/**
 * Shows fallback text or an icon until the image is ready. Angular updates a single projection
 * slot across loads without DOM reads, observers, or repeated initials generation.
 */
@Component({
    selector: 'ui-avatar-fallback',
    template: `
        <span
            class="max-w-full items-center justify-center"
            [style.display]="text() === null ? 'inline-flex' : 'none'"
        >
            <ng-content />
        </span>
        @if (text() !== null) {
            <span class="truncate">{{ displayText() }}</span>
        }
    `,
    host: {
        'data-slot': 'avatar-fallback',
        '[attr.data-loading]': 'avatar.imageLoadingStatus() === "loading" ? "" : null',
        '[attr.data-error]': 'avatar.imageLoadingStatus() === "error" ? "" : null',
        '[style.display]': 'isVisible() ? null : "none"',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAvatarFallbackComponent {
    protected readonly avatar = inject(UiAvatarComponent);

    /**
     * Delay in milliseconds before the fallback first appears. Matches Base UI's `delay` and
     * defaults to 0.
     */
    readonly delay = input<number | undefined, unknown>(undefined, { transform: optionalDelay });

    /**
     * Legacy delay used when `delay` is omitted.
     */
    readonly delayMs = input(0, { transform: numberAttribute });

    /**
     * Name to use for initials. Without `text`, the component projects the content between its
     * tags unchanged, including SVG.
     */
    readonly text = input<string | null>(null);

    /**
     * Converts `text` to initials. Set to `false` to show the full string.
     */
    readonly asInitials = input(true, { transform: booleanAttribute });

    /**
     * Number of initials to display. Accepts 1 or 2 and defaults to 2 for any other value.
     */
    readonly maxCharacters = input<number>(2);

    /**
     * Classes applied to the visible element override its default styles.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Keeps negative, infinite, and excessively large delays out of the browser timer.
     */
    private readonly resolvedDelay = computed<number>(() => {
        const delay = this.delay() ?? this.delayMs();
        return Number.isFinite(delay) ? Math.min(Math.max(0, delay), 2_147_483_647) : 0;
    });

    /**
     * Once visible, the fallback stays visible when the delay or URL changes.
     */
    private readonly delayPassed = linkedSignal<number, boolean>({
        source: this.resolvedDelay,
        computation: (delay, previous) => delay === 0 || previous?.value === true,
    });

    protected readonly isVisible = computed<boolean>(
        () => this.avatar.imageLoadingStatus() !== 'loaded' && this.delayPassed(),
    );

    /**
     * Deriving the value from inputs keeps server and hydrated output consistent.
     */
    protected readonly displayText = computed<string>(() =>
        this.asInitials()
            ? getAvatarInitials(this.text() ?? '', this.maxCharacters() === 1 ? 1 : 2)
            : (this.text() ?? ''),
    );

    /**
     * A single line and a flex wrapper center projected icons and initials alike.
     */
    protected readonly hostClass = computed<string>(() =>
        cn(
            'absolute inset-0 flex size-full items-center justify-center rounded-[inherit]',
            'bg-muted text-muted-foreground',
            this.avatar.size() === 'sm' ? 'text-xs' : 'text-sm',
            'leading-none [&_ui-icon]:inline-flex',
            this.className(),
        ),
    );

    /**
     * Delays only the first appearance of the fallback.
     *
     * The client starts the timer and cancels it when the delay changes or the component is
     * destroyed. A new image URL leaves an already visible fallback in place.
     */
    constructor() {
        if (!isPlatformBrowser(inject(PLATFORM_ID))) {
            return;
        }
        afterRenderEffect((onCleanup) => {
            const delay = this.resolvedDelay();
            if (untracked(this.delayPassed)) {
                return;
            }
            const timer = setTimeout(() => this.delayPassed.set(true), delay);
            onCleanup(() => clearTimeout(timer));
        });
    }
}

/**
 * Uses Angular's standard coercion for an explicit delay.
 *
 * An omitted value stays `undefined` so the legacy `delayMs` input still works. `resolvedDelay`
 * enforces the allowed range.
 *
 * @param value Value supplied by a binding or attribute.
 * @returns Delay as a number, or `undefined` if omitted.
 */
function optionalDelay(value: unknown): number | undefined {
    return value === null || value === undefined ? undefined : numberAttribute(value);
}

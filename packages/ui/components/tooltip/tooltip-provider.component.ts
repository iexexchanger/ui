import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';
import type { OnDestroy } from '@angular/core';

/**
 * Groups tooltips under a shared delay with one active member. For `timeout` milliseconds after
 * closing, the next tooltip opens immediately. A timestamp is sufficient, so the provider needs no
 * background timers or history of mounted tooltips.
 */
@Component({
    selector: 'ui-tooltip-provider',
    template: `
        <ng-content />
    `,
    styles: [':host { display: contents; }'],
    host: { 'data-slot': 'tooltip-provider' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTooltipProviderComponent implements OnDestroy {
    /**
     * The provider opens tooltips immediately by default. The older delayDuration name remains
     * supported, but an explicit delay takes precedence.
     */
    readonly delay = input<number | null>(null);
    readonly delayDuration = input(0);
    readonly closeDelay = input(0);
    readonly timeout = input(400);
    readonly disableHoverableContent = input(false, { transform: booleanAttribute });
    readonly resolvedDelay = computed(() => this.delay() ?? this.delayDuration());

    private active: object | null = null;
    private closeActive: (() => void) | null = null;
    private closedAt = Number.NEGATIVE_INFINITY;

    /**
     * Resolves the delay based on the previous group member. The trigger's local delay applies only
     * after the instant-open window ends.
     */
    getDelay(value: number): number {
        const timeout = Number.isFinite(this.timeout()) ? Math.max(0, this.timeout()) : 400;
        return this.active !== null || Date.now() - this.closedAt < timeout ? 0 : value;
    }

    /**
     * Registers the new owner before closing the previous tooltip. The release operation checks
     * ownership so cleanup of the previous member cannot clear the new one.
     */
    activate(owner: object, close: () => void): void {
        if (this.active === owner) {
            return;
        }
        const previousClose = this.closeActive;
        this.active = owner;
        this.closeActive = close;
        previousClose?.();
    }

    /**
     * Releases only the current tooltip and starts the instant-open window.
     */
    release(owner: object): void {
        if (this.active === owner) {
            this.active = null;
            this.closeActive = null;
            this.closedAt = Date.now();
        }
    }

    /**
     * Drops the owner's callback when the group container is destroyed.
     */
    ngOnDestroy(): void {
        this.active = null;
        this.closeActive = null;
    }
}

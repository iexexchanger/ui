import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';
import type { UiTraceOrientation } from './trace.types';

/**
 * Groups process steps in order while leaving execution and transport to the caller. A native
 * `ol` or `ul` preserves list semantics. Automatic announcements are off by default. Enable
 * `polite` for brief updates without rereading the log.
 */
@Component({
    selector: 'ui-trace, ol[uiTrace], ul[uiTrace]',
    template: '<ng-content />',
    host: {
        'data-slot': 'trace',
        role: 'list',
        '[attr.data-orientation]': 'orientation()',
        '[attr.aria-label]': 'localizedAriaLabel()',
        '[attr.aria-live]': 'ariaLive()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTraceComponent {
    /** A horizontal list supports native scrolling and preserves DOM order. */
    readonly orientation = input<UiTraceOrientation>('vertical');
    /** Accessible name that describes the process being displayed. */
    readonly ariaLabel = input($localize`:@@ui.trace.label:Ход выполнения`, {
        alias: 'aria-label',
    });
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.trace.label', 'Execution progress');
    /**
     * Controls announcements for the entire list. Use `off` to avoid repeated readings of
     * streaming updates.
     */
    readonly ariaLive = input<'off' | 'polite' | 'assertive'>('off', { alias: 'aria-live' });
    /** Extends list styles with the application's semantic utilities. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'group/trace m-0 flex min-w-0 list-none gap-3 p-0',
            this.orientation() === 'vertical'
                ? 'flex-col'
                : 'flex-row overflow-x-auto overscroll-x-contain *:min-w-56 *:flex-1',
            this.className(),
        ),
    );
}

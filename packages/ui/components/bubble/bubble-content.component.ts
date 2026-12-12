import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Places text or an attachment inside a message bubble. Native selectors preserve `href`,
 * `type`, `disabled`, and event handlers without adding another button. Long links wrap to fit.
 */
@Component({
    selector: 'ui-bubble-content, [uiBubbleContent]',
    template: `
        <ng-content />
    `,
    styles: [``],
    host: {
        'data-slot': 'bubble-content',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiBubbleContentComponent {
    /**
     * Custom styles follow the base classes so callers can adjust padding and dimensions.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges classes when inputs change and gives explicit application styles precedence.
     */
    protected readonly hostClasses = computed(() => {
        return cn(
            'block w-fit max-w-full min-w-0 overflow-hidden rounded-3xl border border-transparent px-3 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere] group-data-[align=end]/bubble:self-end [&:is(button)]:text-start [&:is(button,a)]:transition-colors [&:is(button,a)]:outline-none [&:is(button,a)]:focus-visible:border-ring [&:is(button,a)]:focus-visible:ring-3 [&:is(button,a)]:focus-visible:ring-ring/30 motion-reduce:transition-none',
            this.className(),
        );
    });
}

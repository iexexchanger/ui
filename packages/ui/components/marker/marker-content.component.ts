import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Text of a system message with links and an optional shimmer.
 *
 * The `shimmer` class animates in CSS without a JavaScript timer. Long text wraps to the available
 * width, even between divider lines. Screen readers can read the text normally.
 */
@Component({
    selector: 'ui-marker-content, [uiMarkerContent]',
    template: `
        <ng-content />
    `,
    styleUrl: './marker-content.component.scss',
    host: {
        'data-slot': 'marker-content',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMarkerContentComponent {
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges text styles with caller utilities.
     *
     * The divider allows text to shrink and wrap on narrow screens. Inline links keep their URLs
     * and native keyboard behavior.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'min-w-0 wrap-break-word',
            'group-data-[variant=separator]/marker:flex-[0_1_auto] group-data-[variant=separator]/marker:text-center',
            '*:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
            this.className(),
        );
    });
}

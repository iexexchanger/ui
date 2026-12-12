import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Holds the alert text, links, and paragraphs. The parent handles spacing so the content works with
 * or without a title.
 */
@Component({
    selector: 'ui-alert-description',
    template: `
        <ng-content />
    `,
    host: { 'data-slot': 'alert-description', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDescriptionComponent {
    /**
     * Customizes this section without shifting the alert or its siblings.
     */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'min-w-0 text-sm text-muted-foreground text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-4',
            this.className(),
        ),
    );
}

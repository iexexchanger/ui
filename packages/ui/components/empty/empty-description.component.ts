import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Styles explanatory text and links in an empty state.
 *
 * Extra line height keeps long descriptions readable. Direct child links are underlined and retain
 * their native accessibility behavior.
 */
@Component({
    selector: 'ui-empty-description',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'empty-description',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiEmptyDescriptionComponent {
    /**
     * Additional classes apply last so the application can customize one empty state without
     * overriding shared library styles.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Recomputes only when the input changes. `cn` resolves utility conflicts in favor of
     * application styles.
     */
    protected readonly hostClass = computed(() => {
        return cn(
            'text-sm/relaxed text-muted-foreground [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary',
            this.className(),
        );
    });
}

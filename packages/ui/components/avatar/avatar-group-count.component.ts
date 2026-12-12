import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Displays a caller-provided count or icon for additional members at the end of the group.
 *
 * Text and SVG scale with the group members. Content projection supports both a count and a
 * standalone icon.
 */
@Component({
    selector: 'ui-avatar-group-count',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'avatar-group-count',
        // Keeps the sign before the digits in a count such as +3, even in RTL groups.
        dir: 'ltr',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAvatarGroupCountComponent {
    /**
     * Custom counter classes. Use `role` and `aria-label` to describe the counter.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * CSS derives the size from the group without DOM queries or observers. Font sizes scale
     * from 12 to 14 to 16 px. The SVG selectors cover standalone icons and icons inside
     * `ui-icon`.
     */
    protected readonly hostClass = computed<string>(() =>
        cn(
            'relative flex size-8 shrink-0 items-center justify-center rounded-full',
            'bg-muted text-sm text-muted-foreground ring-2 ring-background text-center tabular-nums',
            'group-has-data-[size=sm]/avatar-group:text-xs group-has-data-[size=lg]/avatar-group:text-base',
            'leading-none group-has-data-[size=sm]/avatar-group:leading-none',
            'group-has-data-[size=lg]/avatar-group:leading-none [&_ui-icon]:inline-flex',
            'group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=sm]/avatar-group:size-6',
            '[&_svg]:size-4! group-has-data-[size=lg]/avatar-group:[&_svg]:size-5!',
            'group-has-data-[size=sm]/avatar-group:[&_svg]:size-3!',
            this.className(),
        ),
    );
}

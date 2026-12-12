import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Arranges avatars with an 8 px overlap and a background-colored ring between them.
 *
 * Each avatar controls its size and image state. The group uses logical spacing to position
 * avatars in either direction.
 */
@Component({
    selector: 'ui-avatar-group',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'avatar-group',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAvatarGroupComponent {
    /**
     * Customizes overlap, spacing, and group appearance.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Tailwind 4 uses logical margins for `space-x`, so the same classes work in LTR and RTL.
     */
    protected readonly hostClass = computed<string>(() =>
        cn(
            'group/avatar-group flex -space-x-2',
            '*:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-background',
            this.className(),
        ),
    );
}

import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { cn } from '../../utils';
import { UiAvatarComponent } from './avatar.component';

/**
 * Positions a status badge at the avatar's bottom end corner, including in RTL layouts.
 *
 * The avatar size determines the dot and icon sizes. The badge stays outside the content flow
 * and extends past the rounded edge.
 */
@Component({
    selector: 'ui-avatar-badge',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'avatar-badge',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAvatarBadgeComponent {
    private readonly avatar = inject(UiAvatarComponent);

    /**
     * Use classes to customize the badge color, size, and ring.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * The `sm` size hides the icon. At other sizes, local styles center the SVG inside the
     * badge regardless of its intrinsic size or the text baseline.
     */
    protected readonly hostClass = computed<string>(() =>
        cn(
            'absolute end-0 bottom-0 z-10 inline-flex items-center justify-center rounded-full',
            'bg-primary text-primary-foreground bg-blend-color ring-2 ring-background select-none leading-none',
            '[&_ui-icon]:inline-flex',
            this.avatar.size() === 'sm'
                ? 'size-2 [&_svg]:hidden!'
                : this.avatar.size() === 'lg'
                  ? 'size-3 [&_svg]:size-2!'
                  : 'size-2.5 [&_svg]:size-2!',
            this.className(),
        ),
    );
}

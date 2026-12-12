import { ChangeDetectionStrategy, Component, computed, contentChild, input } from '@angular/core';

import { cn } from '../../utils';
import { UI_AVATAR_IMAGE_STATE } from './avatar.tokens';
import type { UiAvatarImageLoadingStatus, UiAvatarSize } from './avatar.types';

/**
 * Groups a user's image, fallback, and badge. State follows the current child image, so
 * removing it immediately restores `idle` without a manual reset or stale flags.
 */
@Component({
    selector: 'ui-avatar',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'avatar',
        '[attr.data-size]': 'size()',
        '[attr.data-loading]': 'imageLoadingStatus() === "loading" ? "" : null',
        '[attr.data-error]': 'imageLoadingStatus() === "error" ? "" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAvatarComponent {
    /**
     * Custom classes can override the size, shape, and appearance.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Reference sizes are 24 px for `sm`, 32 px for `default`, and 40 px for `lg`.
     */
    readonly size = input<UiAvatarSize>('default');

    /**
     * The single image associated with this avatar.
     */
    private readonly image = contentChild(UI_AVATAR_IMAGE_STATE);

    /**
     * Exposes the current state as a read-only signal.
     */
    readonly imageLoadingStatus = computed<UiAvatarImageLoadingStatus>(
        () => this.image()?.imageLoadingStatus() ?? 'idle',
    );

    /**
     * The outline overlays the content without affecting layout or intercepting pointer events.
     * Only the image is clipped, so the badge stays intact. Inheriting the radius supports
     * round and square avatars.
     */
    protected readonly hostClass = computed<string>(() =>
        cn(
            'group/avatar relative inline-flex shrink-0 select-none rounded-full align-middle',
            'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit]',
            'after:border after:border-border after:mix-blend-darken dark:after:mix-blend-lighten',
            this.size() === 'sm' ? 'size-6' : this.size() === 'lg' ? 'size-10' : 'size-8',
            this.className(),
        ),
    );

    /**
     * Checks whether the current child image is ready.
     *
     * Preserves the existing container API by reading the same signal that controls the
     * fallback. Returns `false` after image removal.
     *
     * @returns `true` only in the `loaded` state.
     */
    hasImageLoaded(): boolean {
        return this.imageLoadingStatus() === 'loaded';
    }

    /**
     * Checks whether the current child image failed to load.
     *
     * Removing or replacing an image discards its state, so an absent image remains distinct
     * from a failed load.
     *
     * @returns `true` only in the `error` state.
     */
    hasImageError(): boolean {
        return this.imageLoadingStatus() === 'error';
    }
}

import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import { UiItemComponent } from './item.component';
import type { UiItemMediaVariant, UiItemSize } from './item.types';

/**
 * Displays an icon, avatar, image, or custom media alongside the item content.
 */
@Component({
    selector: 'ui-item-media',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: inline-flex;
        }
    `],
    host: {
        'data-slot': 'item-media',
        '[attr.data-variant]': 'variant()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemMediaComponent {

    /**
     * The parent item.
     */
    private readonly item = inject(UiItemComponent, { optional: true });

    /**
     * How to display the media.
     */
    readonly variant = input<UiItemMediaVariant>('default');

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved media classes.
     */
    protected readonly hostClass = computed<string>(() => {
        const size = this.getItemSize();
        const variant = this.variant();

        return cn(
            'col-[1] shrink-0 self-start',
            variant === 'default' && 'inline-flex items-center justify-center',
            variant === 'icon' && [
                'inline-flex items-center justify-center rounded-lg border bg-muted text-muted-foreground',
                size === 'default' && 'size-10 rounded-xl [&_svg]:size-5',
                size === 'sm' && 'size-9 rounded-lg [&_svg]:size-4',
                size === 'xs' && 'size-8 rounded-md [&_svg]:size-4',
                '[&_svg]:shrink-0',
            ],
            variant === 'image' && [
                'overflow-hidden border bg-muted',
                size === 'default' && 'size-12 rounded-xl',
                size === 'sm' && 'size-10 rounded-lg',
                size === 'xs' && 'size-8 rounded-md',
                '[&_img]:h-full [&_img]:w-full [&_img]:object-cover',
            ],
            variant === 'avatar' && [
                'overflow-hidden rounded-full',
                size === 'default' && 'size-10',
                size === 'sm' && 'size-8',
                size === 'xs' && 'size-7',
                '[&_img]:h-full [&_img]:w-full [&_img]:object-cover',
            ],
            this.className(),
        );
    });

    /**
     * Reads the size from the parent item.
     *
     * @returns The item's current size.
     */
    private getItemSize(): UiItemSize {
        return this.item?.getSize() ?? 'default';
    }
}

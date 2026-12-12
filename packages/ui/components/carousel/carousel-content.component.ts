import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterNextRender,
    computed,
    inject,
    input,
    viewChild,
} from '@angular/core';

import { cn } from '../../utils';
import { UiCarouselComponent } from './carousel.component';

/**
 * Wraps the Embla viewport and the flex track that holds the slides. The viewport clips overflow by
 * default. For a carousel with three or more banners, set `viewportClass` to `overflow-visible` to
 * preview adjacent banners.
 */
@Component({
    selector: 'ui-carousel-content',
    template: `
        <div #viewport [class]="viewportClasses()">
            <div [class]="containerClasses()">
                <ng-content />
            </div>
        </div>
    `,
    styles: [
        `
            :host {
                display: block;
                min-width: 0;
            }

            .ui-carousel__container--horizontal,
            .ui-carousel__container--vertical {
                /*
                 * Split the space left after gaps and previews. With two full slides, each gets
                 * exactly (100% - gap) / 2.
                 */
                --ui-carousel-slide-size: max(
                    1px,
                    (100% + var(--ui-carousel-gap) - min(90%, var(--ui-carousel-preview-space))) /
                        max(1, var(--ui-carousel-slides-per-view)) - var(--ui-carousel-gap)
                );
            }

            .ui-carousel__container--horizontal {
                touch-action: pan-y pinch-zoom;
            }

            .ui-carousel__container--vertical {
                touch-action: pan-x pinch-zoom;
            }
        `,
    ],
    host: {
        'data-slot': 'carousel-content',
        // Angular also keeps the static class on the host. Apply it only to the track to avoid
        // doubling spacing and height constraints.
        '[attr.class]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCarouselContentComponent {
    private readonly carousel = inject(UiCarouselComponent);
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Classes for the flex track.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the Embla viewport.
     */
    readonly viewportClassName = input<string>('', { alias: 'viewportClass' });

    private readonly viewportRef = viewChild.required<ElementRef<HTMLElement>>('viewport');

    protected readonly viewportClasses = computed<string>(() => {
        return cn(
            'relative overflow-hidden',
            this.carousel.isVertical() && 'h-[270px]',
            this.viewportClassName(),
        );
    });

    protected readonly containerClasses = computed<string>(() => {
        return cn(
            this.carousel.isVertical()
                ? 'ui-carousel__container--vertical flex h-full flex-col'
                : 'ui-carousel__container--horizontal flex',
            'gap-[var(--ui-carousel-gap)]',
            this.className(),
        );
    });

    /**
     * Registers the viewport after rendering. Replacing the content releases the old Embla instance
     * and registers the new element.
     */
    public constructor() {
        afterNextRender(() => {
            const viewport = this.viewportRef().nativeElement;
            this.carousel.registerViewport(viewport);
            this.destroyRef.onDestroy(() => this.carousel.unregisterViewport(viewport));
        });
    }
}

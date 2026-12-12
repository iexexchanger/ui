import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
    numberAttribute,
} from '@angular/core';

/**
 * Reserves space for media before it loads. Absolute positioning keeps the image or video's
 * intrinsic dimensions out of the height calculation. CSS handles all sizing.
 */
@Component({
    selector: 'ui-aspect-ratio',
    template: '<div class="absolute inset-0"><ng-content /></div>',
    host: {
        class: 'relative block min-w-0 w-full',
        'data-slot': 'aspect-ratio',
        '[style.aspect-ratio]': 'proportion()',
        '[class.overflow-hidden]': 'clip()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAspectRatioComponent {
    /**
     * Width divided by height, such as 16 / 9. Invalid values fall back to 1, reserving a
     * square until the dimensions are known.
     */
    readonly ratio = input(1, { transform: numberAttribute });

    /**
     * Clips overflow at the container edge. Off by default so focus outlines on nested elements
     * stay visible.
     */
    readonly clip = input(false, { transform: booleanAttribute });

    /**
     * CSS requires a finite, positive aspect ratio.
     */
    protected readonly proportion = computed<number>(() => {
        const ratio = this.ratio();
        return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
    });
}

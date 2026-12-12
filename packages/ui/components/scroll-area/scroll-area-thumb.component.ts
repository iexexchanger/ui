import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    inject,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import { UiScrollAreaScrollbarComponent } from './scroll-area-scrollbar.component';

/**
 * Proportional scrollbar thumb with rounded corners and the border color. The parent scrollbar
 * manages coordinates and pointer capture. Move and end events bubble up to the parent for
 * processing exactly once.
 */
@Component({
    selector: 'ui-scroll-area-thumb',
    template: ``,
    styles: [`
        :host {
            position: relative;
            display: block;
            flex: none;
            touch-action: none;
        }
    `],
    exportAs: 'uiScrollAreaThumb',
    host: {
        'data-slot': 'scroll-area-thumb',
        '[attr.data-state]': 'scrollbar.getThumbState()',
        '[attr.data-orientation]': 'scrollbar.orientation()',
        '[style.height.px]': 'scrollbar.orientation() === "vertical" ? scrollbar.getThumbSize() : null',
        '[style.width.px]': 'scrollbar.orientation() === "horizontal" ? scrollbar.getThumbSize() : null',
        '[style.transform]': 'scrollbar.getThumbTransform()',
        '[class]': 'hostClass()',
        '(pointerdown)': 'onPointerDown($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiScrollAreaThumbComponent {
    /**
     * Parent scrollbar.
     */
    protected readonly scrollbar = inject(UiScrollAreaScrollbarComponent);

    /**
     * Component's DOM element in the current document.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /**
     * Original classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Custom classes extend or override the base styles.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'rounded-full bg-border transition-colors',
            'data-[state=hidden]:opacity-0',
            'data-[state=visible]:opacity-100',
            this.className(),
        );
    });

    /**
     * Starts a drag with the primary pointer.
     *
     * @param event Native pointer event.
     */
    protected onPointerDown(event: PointerEvent): void {
        this.scrollbar.startDrag(event, this.hostElement);
    }

}

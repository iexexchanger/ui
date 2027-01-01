import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { ChevronDown } from '@lucide/icons';
import { cn } from '../../utils';
import { SELECT_SCROLL_BUTTON_CLASSES, UI_SELECT_SCROLL_CONTROLLER } from './select-scroll';

/**
 * Indicates that more options are available below. Move a pointer over the arrow to scroll.
 * Touch keeps native scrolling and the indicator adds no tab stop between options.
 */
@Component({
    selector: 'ui-select-scroll-down-button',
    imports: [UiControlGlyphComponent],
    template: `
        <svg [uiControlGlyph]="icon" class="size-3.5 data-[provider=fontawesome]:size-3" />
    `,
    host: {
        'data-slot': 'select-scroll-down-button',
        'aria-hidden': 'true',
        '[class]': 'hostClass()',
        '[style.display]': 'scroll.canScrollDown() ? null : "none"',
        '(pointermove)': 'onPointerMove($event)',
        '(pointerleave)': 'scroll.stopScrolling()',
        '(pointerdown)': '$event.preventDefault()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectScrollDownButtonComponent {
    protected readonly scroll = inject(UI_SELECT_SCROLL_CONTROLLER);
    protected readonly icon = ChevronDown;

    /**
     * Styles the indicator while keeping it above the scrollable list.
     */
    readonly className = input<string>('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(SELECT_SCROLL_BUTTON_CLASSES, 'bottom-0', this.className()),
    );

    /**
     * Start only when a mouse or pen moves over the arrow. Resizing the panel can move the
     * arrow under a stationary pointer, which also produces a pointerenter event.
     */
    protected onPointerMove(event: PointerEvent): void {
        if (event.pointerType !== 'touch') {
            this.scroll.startScrolling(1);
        }
    }
}

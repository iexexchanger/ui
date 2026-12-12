import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { ChevronUp } from '@lucide/icons';
import { cn } from '../../utils';
import { UI_SELECT_SCROLL_CONTROLLER } from './select-scroll';

/**
 * Indicates that more options are available above. Hovering scrolls the list, while touch input
 * keeps native scrolling. The indicator adds no tab stop between options.
 */
@Component({
    selector: 'ui-select-scroll-up-button',
    imports: [UiControlGlyphComponent],
    template: `
        <svg [uiControlGlyph]="icon" class="size-3" />
    `,
    host: {
        'data-slot': 'select-scroll-up-button',
        'aria-hidden': 'true',
        '[class]': 'hostClass()',
        '[style.display]': 'scroll.canScrollUp() ? null : "none"',
        '(pointerenter)': 'onPointerEnter($event)',
        '(pointerleave)': 'scroll.stopScrolling()',
        '(pointerdown)': '$event.preventDefault()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectScrollUpButtonComponent {
    protected readonly scroll = inject(UI_SELECT_SCROLL_CONTROLLER);
    protected readonly icon = ChevronUp;

    /**
     * Styles the indicator while keeping it above the scrollable list.
     */
    readonly className = input<string>('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'absolute inset-x-0 top-0 z-10 flex h-6 cursor-default items-center justify-center bg-popover text-popover-foreground',
            this.className(),
        ),
    );

    /**
     * Skips automatic scrolling for touch pointers.
     */
    protected onPointerEnter(event: PointerEvent): void {
        if (event.pointerType !== 'touch') {
            this.scroll.startScrolling(-1);
        }
    }
}

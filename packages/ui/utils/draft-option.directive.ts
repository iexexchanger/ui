import { Directive, ElementRef, Renderer2, inject, input } from '@angular/core';
import type { OnChanges, SimpleChanges } from '@angular/core';

/**
 * Keeps native selection intact until Angular can replay the user's change. Each option
 * owns its default so the same code works for single and multiple selection and for
 * new options inserted after the first render.
 */
@Directive({
    selector: 'option[uiDraftSelected]',
})
export class UiDraftOptionDirective implements OnChanges {
    private readonly option = inject<ElementRef<HTMLOptionElement>>(ElementRef);
    private readonly renderer = inject(Renderer2);

    /**
     * Whether this option belongs to the current selection. The first value supplies
     * the native form default. Subsequent values update only the live selection.
     */
    readonly uiDraftSelected = input.required<boolean>();

    /**
     * Avoid even an identical attribute write during hydration. Reapplying the default
     * on one option can displace a different option chosen by the user.
     *
     * @param changes Current binding changes for this option.
     */
    ngOnChanges(changes: SimpleChanges): void {
        const option = this.option.nativeElement;
        const selected = this.uiDraftSelected();
        if (!changes['uiDraftSelected'].firstChange) {
            this.renderer.setProperty(option, 'selected', selected);
        } else if (option.hasAttribute('selected') !== selected) {
            if (selected) this.renderer.setAttribute(option, 'selected', '');
            else this.renderer.removeAttribute(option, 'selected');
        }
    }
}

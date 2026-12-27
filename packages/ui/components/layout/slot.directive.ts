import { Directive, TemplateRef, computed, inject, input } from '@angular/core';

/**
 * Names the sections a page can place independently of their declaration order.
 */
export type UiSlotName =
    'header' | 'actions' | 'filters' | 'content' | 'empty' | 'details' | 'footer';

/**
 * Identifies the active slot inside a reusable template through its implicit let variable.
 */
export interface UiSlotContext {
    readonly $implicit: UiSlotName;
}

/**
 * Declares a named page section while keeping the template in its original injection context.
 */
@Directive({ selector: 'ng-template[uiSlot]' })
export class UiSlotDirective {
    /**
     * Required placement for this template. The first direct child wins when a name repeats.
     */
    readonly uiSlot = input.required<UiSlotName>();
    readonly template = inject<TemplateRef<UiSlotContext>>(TemplateRef);
    readonly context = computed<UiSlotContext>(() => ({ $implicit: this.uiSlot() }));

    /**
     * Narrows the template's implicit variable to the supported page locations.
     */
    static ngTemplateContextGuard(
        _directive: UiSlotDirective,
        _context: unknown,
    ): _context is UiSlotContext {
        return true;
    }
}

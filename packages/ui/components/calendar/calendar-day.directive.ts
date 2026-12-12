import { Directive, TemplateRef, inject, input } from '@angular/core';
import type { UiCalendarDayAriaLabelFormatter, UiCalendarDayContext } from './calendar.types';

/**
 * Declares a typed template for a calendar day. Use `ariaLabel` to include meaningful prices or
 * events in the date's accessible name while preserving calendar semantics and focus
 * management.
 */
@Directive({
    selector: 'ng-template[uiCalendarDay]',
})
export class UiCalendarDayDirective {
    readonly template = inject<TemplateRef<UiCalendarDayContext>>(TemplateRef);

    /**
     * Names custom day content for assistive technology. Without a formatter, the calendar uses
     * the full localized date.
     */
    readonly ariaLabel = input<UiCalendarDayAriaLabelFormatter | null>(null);

    /**
     * Provides types for `let-date` and `let-cell="cell"` so Angular can check the template
     * without traversing the DOM.
     */
    static ngTemplateContextGuard(
        _directive: UiCalendarDayDirective,
        _context: unknown,
    ): _context is UiCalendarDayContext {
        return true;
    }
}

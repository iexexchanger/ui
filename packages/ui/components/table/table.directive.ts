import { booleanAttribute, computed, Directive, input } from '@angular/core';
import { cn } from '../../utils';
import type { UiTableDensity } from './table.types';
import { tableDensityClasses } from './table.variants';

/**
 * Styles the native table, preserving its caption, sections, rows, and cells. Density applies to
 * this table's headers and data cells. The directive adds no grid role, focus management, sorting
 * state, or filtering.
 */
@Directive({
    selector: 'table[uiTable]',
    host: {
        'data-slot': 'table',
        '[attr.data-density]': 'density()',
        '[attr.data-sticky-header]': 'stickyHeader() ? "true" : null',
        '[class]': 'hostClasses()',
    },
})
export class UiTableDirective {
    /**
     * Custom classes override the base table styles. For example, `table-fixed` enables fixed
     * column layout.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Sets vertical cell padding to 6 px for `compact`, 8 px for `default`, or 12 px for
     * `comfortable`. Callers size buttons and fields inside cells independently.
     */
    readonly density = input<UiTableDensity>('default');

    /**
     * Pins `th` cells in `thead` to the top of the nearest scroll region. An overflow container
     * needs a height constraint for vertical scrolling.
     */
    readonly stickyHeader = input(false, { transform: booleanAttribute });

    /**
     * Apply layout to the native `table` without wrapping content in a `div`. Sticky cells use an
     * opaque semantic background in both themes.
     */
    protected readonly hostClasses = computed<string>(() =>
        cn(
            'w-full caption-bottom border-collapse text-sm leading-5',
            tableDensityClasses(this.density()),
            this.stickyHeader() &&
                '[&>thead>tr>th]:sticky [&>thead>tr>th]:top-0 [&>thead>tr>th]:z-10 [&>thead>tr>th]:bg-background',
            this.className(),
        ),
    );
}

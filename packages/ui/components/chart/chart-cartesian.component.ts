import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';

import { UiIdGenerator } from '../../utils/id-generator';
import { calculateCartesianGeometry } from './chart-cartesian.geometry';
import { cartesianAxes, cartesianLabels } from './chart-cartesian.labels';
import { barPath, cartesianPaths } from './chart-cartesian.paths';
import type { UiChartCartesianOptions } from './chart-cartesian.types';
import type { UiChartCartesianVariant, UiChartRow, UiChartSeries } from './chart.types';

/**
 * Renders line, area, and bar charts in a shared coordinate system. The parent owns row selection,
 * the accessible slider, and the data table. Changing the active index updates markers without
 * rebuilding paths. Revealing the plot beneath a stationary pointer preserves the active row.
 *
 * @internal Used only by `UiChartComponent` and excluded from the chart entry point.
 */
@Component({
    selector: 'ui-chart-cartesian',
    templateUrl: './chart-cartesian.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'block w-full min-w-0' },
    styles: [
        `
            :host {
                container-type: inline-size;
            }
            /* Compensate for viewBox scaling without measuring the DOM. */
            text {
                font-size: clamp(6.5px, 20px - 2.5cqi, 14.5px);
            }
            @container (min-width: 640px) {
                text {
                    font-size: clamp(3.5px, 9.8px - 0.6cqi, 6.1px);
                }
            }
            @container (min-width: 1120px) {
                text {
                    font-size: clamp(2px, 6.1px - 0.24cqi, 3.5px);
                }
            }
            @container (max-width: 351px) {
                .chart-label-tail {
                    display: none;
                }
            }
            /*
             * WebKit computes fill-box differently for SVG text and paths. Use the anchor's
             * horizontal coordinate in viewBox units.
             */
            svg:dir(rtl) text {
                transform-box: view-box;
                transform-origin: var(--chart-text-x) 0;
                transform: scaleX(-1);
            }
            svg:dir(rtl) {
                transform: scaleX(-1);
            }
        `,
    ],
})
export class UiChartCartesianComponent {
    readonly label = input.required<string>();
    readonly rows = input.required<readonly UiChartRow[]>();
    readonly series = input.required<readonly UiChartSeries[]>();
    readonly variant = input.required<UiChartCartesianVariant>();
    readonly options = input<UiChartCartesianOptions>({});
    readonly activeIndex = input(0);
    readonly pick = output<number>();

    protected readonly gradientId = inject(UiIdGenerator).getId('ui-chart-gradient-');
    protected readonly gradient = computed(
        () => this.variant() === 'area' && this.options().gradient,
    );
    protected readonly gradientZero = computed(() => {
        const { high, low, zero } = this.geometry().scale;
        return (zero - high) / (low - high);
    });

    protected readonly geometry = computed(() =>
        calculateCartesianGeometry(
            this.rows(),
            this.series().length,
            this.variant(),
            this.options(),
        ),
    );

    protected readonly axes = computed(() =>
        cartesianAxes(this.geometry().scale, this.rows(), this.options()),
    );

    protected readonly labels = computed(() =>
        cartesianLabels(
            this.geometry(),
            this.rows(),
            this.series(),
            this.options(),
            this.variant(),
        ),
    );

    protected readonly paths = computed(() => {
        const { columns, scale } = this.geometry();
        return columns.map((points, index) =>
            cartesianPaths(
                points,
                scale,
                this.variant(),
                this.options(),
                this.rows(),
                this.series()[index].color,
            ),
        );
    });

    /**
     * Build the active group outline from the current values in each series. Pointer movement
     * leaves the combined paths for thousands of bars intact.
     */
    protected readonly activeBars = computed(() => {
        if (!this.options().active || this.variant() !== 'bar') return [];
        const { columns, scale } = this.geometry();
        const bars: string[] = [];
        for (const points of columns) {
            const point = points[this.activeIndex()];
            if (point) bars.push(barPath(scale, point, this.options().radius));
        }
        return bars;
    });

    /**
     * Maps a pointer position to a category index, accounting for a centered `viewBox`, aspect
     * ratio changes, and RTL mirroring. The parent selects the nearest nonempty row.
     *
     * Mouse hover follows movement. Closing a menu can generate a new entry event with no
     * movement or related target, while a touch can begin directly on a category.
     *
     * @param svg Chart that received the event.
     * @param event Pointer movement, touch, or click.
     */
    protected pickCategory(svg: Element, event: MouseEvent): void {
        const count = this.rows().length;
        if (!count || event.defaultPrevented) return;
        if (event.type === 'pointerenter' && 'pointerType' in event && event.pointerType === 'mouse') {
            return;
        }
        const bounds = svg.getBoundingClientRect();
        const zoom = Math.min(bounds.width / 320, bounds.height / 160);
        if (!zoom) return;
        const { horizontal, start, step } = this.geometry().scale;
        const x = (event.clientX - bounds.left - bounds.width / 2) / zoom;
        const y = (event.clientY - bounds.top - bounds.height / 2) / zoom;
        const offset = svg.matches(':dir(rtl)') ? -x : x;
        const category = horizontal ? 80 + y : 160 + offset;
        const index = Math.floor((category - start) / step);
        this.pick.emit(Math.min(count - 1, Math.max(0, index)));
    }
}

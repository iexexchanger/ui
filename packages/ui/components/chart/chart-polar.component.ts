import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { UiIdGenerator } from '../../utils/id-generator';
import { centerLabel, sectorLabels } from './chart-polar-labels';
import { buildRadar } from './chart-polar-radar';
import { buildPie, buildRadial, ringBounds } from './chart-polar-rings';
import type { UiChartPolarOptions } from './chart-polar.types';
import type { UiChartPolarVariant, UiChartRow, UiChartSeries } from './chart.types';

/**
 * Renders polar charts for `UiChart`. Preserves the figure's accessible name and reports the
 * original category index to the shared tooltip.
 *
 * @internal Used only by `UiChartComponent` and excluded from the chart entry point.
 */
@Component({
    selector: 'ui-chart-polar',
    templateUrl: './chart-polar.component.html',
    styles: [
        `
            :host,
            svg {
                display: block;
                width: 100%;
            }
            :host {
                container-type: inline-size;
            }
            svg {
                height: auto;
                max-height: 20rem;
            }
            text {
                dominant-baseline: central;
                unicode-bidi: plaintext;
                stroke-linejoin: round;
            }
            /*
             * Compensate for viewBox scaling of labels in narrow containers. The center number
             * still scales with the radius.
             */
            text:not([data-slot='chart-center']) {
                font-size: clamp(10px, 24px - 4cqi, 14px);
            }
            /*
             * Skip text outlines when the browser can choose a contrasting color from the sector
             * token.
             */
            @supports (fill: contrast-color(black)) {
                .inner-label {
                    fill: contrast-color(var(--label-surface));
                    stroke: none;
                }
            }
        `,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiChartPolarComponent {
    /**
     * The parent supplies a normalized matrix. Changing chart type reuses the colors, legend, and
     * values.
     */
    readonly variant = input.required<UiChartPolarVariant>();
    readonly label = input.required<string>();
    readonly rows = input.required<readonly UiChartRow[]>();
    readonly series = input.required<readonly UiChartSeries[]>();
    readonly options = input<UiChartPolarOptions>({});
    readonly activeIndex = input(-1);
    /**
     * Reports the original row position, including gaps. `UiChart` manages keyboard focus and
     * tooltip state.
     */
    readonly pick = output<number>();

    /**
     * One stable prefix per instance keeps text guides unique across charts and consistent through
     * hydration.
     */
    protected readonly guideId = inject(UiIdGenerator).getId('ui-chart-guide-') + '-';
    protected readonly bounds = computed(() => ringBounds(this.variant(), this.options()));
    protected readonly radar = computed(() =>
        this.variant() === 'radar' ? buildRadar(this.rows(), this.series(), this.options()) : null,
    );
    /**
     * Trim the space below an upper semicircle while leaving room for a caption beneath the number.
     */
    protected readonly viewBox = computed(() => {
        if (this.radar()) return '-160 -120 320 240';
        const { start, span } = this.bounds();
        const upper = (start === -90 && span === 180) || (start === 90 && span === -180);
        return upper ? '-160 -128 320 160' : '-160 -120 320 240';
    });
    protected readonly radial = computed(() =>
        this.variant() === 'radial'
            ? buildRadial(this.rows(), this.series(), this.options(), this.bounds())
            : null,
    );
    protected readonly sectors = computed(() => {
        if (this.radar()) return [];
        return (
            this.radial()?.sectors ??
            buildPie(this.rows(), this.series(), this.options(), this.bounds())
        );
    });
    protected readonly labels = computed(
        () =>
            this.radar()?.labels ??
            sectorLabels(
                this.sectors(),
                this.rows(),
                this.series(),
                this.options(),
                this.variant() === 'radial',
            ),
    );
    /**
     * Track row selection only in `active` mode. Pointer movement should never recalculate the
     * total.
     */
    protected readonly center = computed(() => {
        if (this.radar()) return null;
        const options = this.options();
        const index = options.center === 'active' ? this.activeIndex() : -1;
        return centerLabel(this.rows(), this.series(), options, this.bounds().hole, index);
    });

    /**
     * Finds the nearest axis from the pointer angle relative to the shared hit area's center.
     * Measures only in response to browser events.
     *
     * @param event Pointer event or click on the polar chart.
     * @param target Invisible circle shared by all series and categories.
     */
    protected pickAxis(event: MouseEvent, target: Element): void {
        const radar = this.radar();
        const rows = this.rows();
        if (!radar || !rows.length) return;
        const bounds = target.getBoundingClientRect();
        const dx = event.clientX - bounds.left - bounds.width / 2;
        const dy = event.clientY - bounds.top - bounds.height / 2;
        if (!bounds.width || !bounds.height || (!dx && !dy)) return;
        const angle = (Math.atan2(dx, -dy) * 180) / Math.PI - radar.start;
        const index = Math.round(((angle + 720) / 360) * rows.length) % rows.length;
        if (rows[index]?.values.some((value) => value !== null && Number.isFinite(value))) {
            this.pick.emit(index);
        }
    }
}

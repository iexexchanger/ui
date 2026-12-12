import { ChangeDetectionStrategy, Component, afterNextRender, signal } from '@angular/core';
import { UiChartComponent, type UiChartMultiDatum } from '@ui/components/chart';
import {
    UiCarouselComponent,
    UiCarouselContentComponent,
    UiCarouselItemComponent,
    UiCarouselNextComponent,
    UiCarouselPreviousComponent,
} from '@ui/components/carousel';

/**
 * Checks the server markup of two independent multi-series charts and a carousel that inherits
 * RTL. Gradients, arc labels, and tooltips need distinct SVG and ARIA references in the same
 * document.
 */
@Component({
    selector: 'verification-chart-carousel',
    imports: [
        UiChartComponent,
        UiCarouselComponent,
        UiCarouselContentComponent,
        UiCarouselItemComponent,
        UiCarouselNextComponent,
        UiCarouselPreviousComponent,
    ],
    template: `
        <main id="chart-carousel" [attr.data-hydrated]="hydrated() ? 'ready' : 'pending'">
            <h1>Графики и карусель</h1>
            <section class="verification-stack">
                <ui-chart
                    label="Трафик"
                    tableLabel="Таблица трафика"
                    variant="area"
                    [data]="visits"
                    [config]="config"
                    [cartesian]="{ gradient: true, axis: true }"
                    [legend]="true"
                    [tooltip]="{ persistent: true, indicator: 'line', totalLabel: 'Всего' }"
                    [attr.data-index]="trafficIndex()"
                    [(activeIndex)]="trafficIndex"
                />
                <ui-chart
                    label="Распределение"
                    variant="radial"
                    [data]="visits"
                    [config]="config"
                    [polar]="{ stacked: true, labels: 'name', active: true }"
                    [tooltip]="{ persistent: true, indicator: 'dashed' }"
                    [attr.data-index]="shareIndex()"
                    [(activeIndex)]="shareIndex"
                />
            </section>
            <section class="verification-stack" dir="rtl">
                <ui-carousel
                    #strip
                    aria-label="Недели"
                    [slidesPerView]="2"
                    [gap]="12"
                    [attr.data-engine]="engineReady() ? 'ready' : 'pending'"
                    [attr.data-snaps]="strip.snapCount()"
                    [attr.data-snap]="strip.selectedIndex()"
                    (initApi)="engineReady.set(true)"
                >
                    <ui-carousel-content>
                        @for (week of [1, 2, 3, 4]; track week) {
                            <ui-carousel-item>
                                <div class="grid h-24 place-items-center border">{{ week }}</div>
                            </ui-carousel-item>
                        }
                    </ui-carousel-content>
                    <ui-carousel-previous />
                    <ui-carousel-next />
                </ui-carousel>
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartCarouselFixtureComponent {
    protected readonly hydrated = signal(false);
    protected readonly engineReady = signal(false);
    protected readonly trafficIndex = signal(2);
    protected readonly shareIndex = signal(0);
    protected readonly config = {
        desktop: { label: 'ПК', color: 'var(--primary)' },
        mobile: { label: 'Телефон', color: 'var(--foreground)' },
    };
    protected readonly visits: readonly UiChartMultiDatum[] = [
        { label: 'Январь', values: { desktop: 24, mobile: 12 } },
        { label: 'Февраль', values: { desktop: null, mobile: 20 } },
        { label: 'Март', values: { desktop: 40, mobile: 16 } },
    ];

    /**
     * Tracks Angular readiness separately from Embla API availability. Both must remain unset
     * during SSR.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set(true));
    }
}

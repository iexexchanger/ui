import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { UiCarouselApi, UiCarouselPlugin } from '@ui/components/carousel';
import {
    UiCarouselComponent,
    UiCarouselContentComponent,
    UiCarouselItemComponent,
    UiCarouselNextComponent,
    UiCarouselPreviousComponent,
} from '@ui/components/carousel';
import { UiSwitchComponent } from '@ui/components/switch';

import { ExampleCardComponent } from '../../example-card.component';

/**
 * Demonstrates single slides, spacing, sizing, horizontal and vertical scrolling, and RTL. Only
 * the toggle example shows the edges of adjacent cards. Named regions support screen reader
 * navigation. Toggle and plugin state belong to the page or gallery instance.
 */
@Component({
    selector: 'iex-carousel-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiCarouselComponent,
        UiCarouselContentComponent,
        UiCarouselItemComponent,
        UiCarouselPreviousComponent,
        UiCarouselNextComponent,
        UiSwitchComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            class="example-card-host--wide"
            title="Carousel"
            description="Drag, swipe or use the arrow keys to move between slides."
            packageName="@ui/components/carousel"
        >
            <ui-carousel
                aria-label="Component overview"
                class="mx-auto w-full max-w-[17.5rem] sm:max-w-[25.5rem]"
            >
                <ui-carousel-content>
                    @for (slide of [1, 2, 3, 4, 5]; track slide) {
                        <ui-carousel-item>
                            <div
                                class="grid aspect-square place-items-center rounded-xl border bg-card text-4xl font-semibold text-card-foreground tabular-nums"
                            >
                                {{ slide }}
                            </div>
                        </ui-carousel-item>
                    }
                </ui-carousel-content>
                <ui-carousel-previous />
                <ui-carousel-next />
            </ui-carousel>
        </iex-example-card>
        <iex-example-card
            class="example-card-host--wide"
            title="Carousel Sizes"
            description="Two slides fit in a compact view. Wider views show three."
            packageName="@ui/components/carousel"
        >
            <div class="@container">
                <ui-carousel
                    aria-label="Responsive slide sizes"
                    class="mx-auto w-full max-w-[29.5rem] [--ui-carousel-slides-per-view:2] @md:[--ui-carousel-slides-per-view:3]"
                >
                    <ui-carousel-content>
                        @for (slide of slides; track slide) {
                            <ui-carousel-item>
                                <div [class]="squareCard">{{ slide }}</div>
                            </ui-carousel-item>
                        }
                    </ui-carousel-content>
                    <ui-carousel-previous />
                    <ui-carousel-next />
                </ui-carousel>
            </div>
        </iex-example-card>
        <iex-example-card
            class="example-card-host--wide"
            title="Carousel Spacing"
            description="Reduce the space between slides from 16 to 8 pixels."
            packageName="@ui/components/carousel"
        >
            <div class="@container">
                <ui-carousel
                    aria-label="Slide spacing"
                    class="mx-auto w-full max-w-[29.5rem] [--ui-carousel-slides-per-view:2] @md:[--ui-carousel-slides-per-view:3]"
                    [gap]="8"
                >
                    <ui-carousel-content>
                        @for (slide of slides; track slide) {
                            <ui-carousel-item>
                                <div [class]="squareCard">{{ slide }}</div>
                            </ui-carousel-item>
                        }
                    </ui-carousel-content>
                    <ui-carousel-previous />
                    <ui-carousel-next />
                </ui-carousel>
            </div>
        </iex-example-card>
        <iex-example-card
            class="example-card-host--wide"
            title="Carousel Orientation"
            description="Use Left and Right for horizontal slides, or Up and Down for vertical slides."
            packageName="@ui/components/carousel"
        >
            <div class="carousel-orientation-layout">
                <section class="carousel-orientation-demo">
                    <h3>Horizontal</h3>
                    <ui-carousel
                        aria-label="Horizontal slides"
                        class="mx-auto w-full max-w-[22.375rem]"
                        [slidesPerView]="2"
                        [gap]="12"
                    >
                        <ui-carousel-content>
                            @for (slide of slides; track slide) {
                                <ui-carousel-item>
                                    <div [class]="squareCard">{{ slide }}</div>
                                </ui-carousel-item>
                            }
                        </ui-carousel-content>
                        <ui-carousel-previous />
                        <ui-carousel-next />
                    </ui-carousel>
                </section>

                <section class="carousel-orientation-demo">
                    <h3>Vertical</h3>
                    <ui-carousel
                        aria-label="Vertical slides"
                        orientation="vertical"
                        class="mx-auto w-full max-w-xs"
                        [slidesPerView]="2"
                        [gap]="12"
                    >
                        <ui-carousel-content>
                            @for (slide of slides; track slide) {
                                <ui-carousel-item>
                                    <div
                                        class="grid h-full place-items-center rounded-xl border bg-card text-3xl font-semibold text-card-foreground tabular-nums"
                                    >
                                        {{ slide }}
                                    </div>
                                </ui-carousel-item>
                            }
                        </ui-carousel-content>
                        <ui-carousel-previous />
                        <ui-carousel-next />
                    </ui-carousel>
                </section>
            </div>
        </iex-example-card>
        <iex-example-card
            class="example-card-host--wide"
            title="Carousel Peek"
            description="Show a 48-pixel preview of the neighboring slide."
            packageName="@ui/components/carousel"
        >
            <ui-carousel
                aria-label="Peek slides"
                class="mx-auto w-full max-w-[29.5rem]"
                [peek]="showAdjacent() ? 48 : 0"
            >
                <ui-carousel-content>
                    @for (slide of slides; track slide) {
                        <ui-carousel-item>
                            <div
                                class="grid h-36 place-items-center rounded-xl border bg-card text-3xl font-semibold text-card-foreground tabular-nums"
                            >
                                {{ slide }}
                            </div>
                        </ui-carousel-item>
                    }
                </ui-carousel-content>
                <ui-carousel-previous />
                <ui-carousel-next />
            </ui-carousel>
            <label class="mx-auto flex cursor-pointer items-center gap-3 text-sm font-medium">
                <ui-switch [(checked)]="showAdjacent" />
                Peek at adjacent slides
            </label>
        </iex-example-card>
        <iex-example-card
            class="example-card-host--wide"
            title="Carousel RTL"
            description="In a right-to-left layout, the Left arrow advances to the next slide."
            packageName="@ui/components/carousel"
        >
            <ui-carousel
                aria-label="Right-to-left slides"
                dir="rtl"
                class="mx-auto w-full max-w-[17.5rem] sm:max-w-[25.5rem]"
                [opts]="{ direction: 'rtl' }"
            >
                <ui-carousel-content>
                    @for (slide of ['١', '٢', '٣', '٤', '٥']; track slide) {
                        <ui-carousel-item>
                            <div [class]="singleCard" lang="ar">{{ slide }}</div>
                        </ui-carousel-item>
                    }
                </ui-carousel-content>
                <ui-carousel-previous />
                <ui-carousel-next />
            </ui-carousel>
        </iex-example-card>
        <iex-example-card
            class="example-card-host--wide"
            title="Carousel API and Plugins"
            description="The API reports the current slide. The plugin counts initialization and slide changes."
            packageName="@ui/components/carousel"
        >
            <ui-carousel
                #carousel
                aria-label="Carousel plugin events"
                class="mx-auto w-full max-w-[17.5rem] sm:max-w-[25.5rem]"
                [plugins]="interactionPlugins"
            >
                <ui-carousel-content>
                    @for (slide of slides; track slide) {
                        <ui-carousel-item>
                            <div [class]="singleCard">{{ slide }}</div>
                        </ui-carousel-item>
                    }
                </ui-carousel-content>
                <ui-carousel-previous />
                <ui-carousel-next />
            </ui-carousel>
            <div
                class="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted-foreground tabular-nums"
            >
                <span role="status" aria-label="Slide position">
                    Slide {{ carousel.selectedIndex() + 1 }} of
                    {{ carousel.snapCount() || slides.length }}
                </span>
                <span role="status" aria-label="Plugin events">
                    Plugin events: {{ pluginEventCount() }}
                </span>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarouselDetailedExamplesComponent {
    protected readonly slides = [1, 2, 3, 4, 5] as const;
    protected readonly squareCard =
        'grid aspect-square place-items-center rounded-xl border bg-card text-3xl font-semibold text-card-foreground tabular-nums';
    protected readonly singleCard =
        'grid aspect-square place-items-center rounded-xl border bg-card text-4xl font-semibold text-card-foreground tabular-nums';
    protected readonly showAdjacent = signal(false);
    protected readonly pluginEventCount = signal(0);
    protected readonly interactionPlugins: UiCarouselPlugin[] = [this.createInteractionPlugin()];

    /**
     * Subscribes the demo counter to Embla selection events. On reinitialization, destroy
     * removes the previous subscription.
     * @returns A plugin with state scoped to one carousel.
     */
    private createInteractionPlugin(): UiCarouselPlugin {
        let carouselApi: UiCarouselApi | null = null;

        /**
         * Counts plugin initialization and each subsequent slide change.
         */
        const trackInteraction = (): void => {
            this.pluginEventCount.update((value) => value + 1);
        };

        return {
            name: 'iexInteractionCounter',
            options: {},
            /**
             * Connects the plugin to the current carousel engine.
             * @param emblaApi Source of selection events for this run.
             */
            init: (emblaApi: UiCarouselApi): void => {
                carouselApi = emblaApi;
                carouselApi.on('select', trackInteraction);
                trackInteraction();
            },
            /**
             * Removes the listener on teardown and before Embla reinitializes.
             */
            destroy: (): void => {
                carouselApi?.off('select', trackInteraction);
                carouselApi = null;
            },
        };
    }
}

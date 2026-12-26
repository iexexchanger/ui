import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { UiButtonComponent } from '../button';
import { carouselControlClass } from './carousel-control';
import { UiCarouselComponent } from './carousel.component';

/**
 * Moves back one position. The native button disables at the start unless looping is enabled.
 */
@Component({
    selector: 'ui-carousel-previous',
    imports: [UiButtonComponent],
    template: `
        <button
            uiButton
            type="button"
            variant="outline"
            size="icon"
            [class]="buttonClass()"
            [disabled]="!carousel.canScrollPrev()"
            [attr.aria-label]="localizedAriaLabel()"
            (click)="carousel.scrollPrev()"
        >
            <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <path d="M19 12H5m6-6-6 6 6 6" />
            </svg>
        </button>
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    host: {
        'data-slot': 'carousel-previous',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCarouselPreviousComponent {
    protected readonly carousel = inject(UiCarouselComponent);

    /** Accessible button name. Callers can override the translation for this instance. */
    readonly ariaLabel = input(
        $localize`:@@components.carousel.previous.text.001:Предыдущий слайд`,
    );
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'components.carousel.previous.text.001', 'Previous slide');
    readonly className = input<string>('', { alias: 'class' });

    protected readonly buttonClass = computed(() =>
        carouselControlClass(
            'previous',
            this.carousel.isVertical(),
            this.carousel.direction(),
            this.className(),
        ),
    );
}

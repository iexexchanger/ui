import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { UiButtonComponent } from '../button';
import { carouselControlClass } from './carousel-control';
import { UiCarouselComponent } from './carousel.component';

/**
 * Advances one position. The native button disables at the end unless looping is enabled.
 */
@Component({
    selector: 'ui-carousel-next',
    imports: [UiButtonComponent],
    template: `
        <button
            uiButton
            type="button"
            variant="outline"
            size="icon"
            [class]="buttonClass()"
            [disabled]="!carousel.canScrollNext()"
            [attr.aria-label]="localizedAriaLabel()"
            (click)="carousel.scrollNext()"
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
                <path d="M5 12h14m-6-6 6 6-6 6" />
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
        'data-slot': 'carousel-next',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCarouselNextComponent {
    protected readonly carousel = inject(UiCarouselComponent);

    /** Accessible button name. Callers can override the translation for this instance. */
    readonly ariaLabel = input($localize`:@@components.carousel.next.text.001:Следующий слайд`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'components.carousel.next.text.001', 'Next slide');
    readonly className = input<string>('', { alias: 'class' });

    protected readonly buttonClass = computed(() =>
        carouselControlClass(
            'next',
            this.carousel.isVertical(),
            this.carousel.direction(),
            this.className(),
        ),
    );
}

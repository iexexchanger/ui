import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Renders a slide on a horizontal or vertical track. Its size accounts for the visible slide count
 * and the parent gap. Explicit `basis-*` classes take precedence for tracks with mixed slide sizes.
 */
@Component({
    selector: 'ui-carousel-item',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'carousel-item',
        '[class]': 'hostClass()',
        role: 'group',
        '[attr.aria-roledescription]': 'localizedAriaRoleDescription()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCarouselItemComponent {
    /** Localized slide role description in the application's current locale. */
    readonly ariaRoleDescription = input($localize`:@@components.carousel.item.text.001:Слайд`);
    protected readonly localizedAriaRoleDescription = uiLabel(this.ariaRoleDescription, 'components.carousel.item.text.001', 'Slide');

    /**
     * Custom classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merged classes for the slide.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'min-h-0 min-w-0 shrink-0 grow-0 basis-[var(--ui-carousel-slide-size,100%)]',
            this.className(),
        );
    });
}

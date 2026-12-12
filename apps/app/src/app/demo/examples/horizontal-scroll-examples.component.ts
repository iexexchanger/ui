import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiHorizontalScrollComponent } from '@ui/components/horizontal-scroll';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Horizontal Scroll examples and their local state. The component page loads this
 * module independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-horizontal-scroll-detailed-examples',
    imports: [ExampleCardComponent, UiHorizontalScrollComponent, UiButtonComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Horizontal Scroll"
            description="Move through a row of buttons with the keyboard or page through it with the arrows."
            packageName="@ui/components/horizontal-scroll"
        >
            <ui-horizontal-scroll trackClass="example-scroll-strip">
                @for (tile of scrollTiles; track tile) {
                    <button
                        uiButton
                        variant="outline"
                        data-ui-horizontal-scroll-item
                        class="h-20 min-w-40"
                    >
                        {{ tile }}
                    </button>
                }
            </ui-horizontal-scroll>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HorizontalScrollDetailedExamplesComponent {
    protected readonly scrollTiles: readonly string[] = [
        'Button',
        'Select',
        'Dialog',
        'Calendar',
        'Toast',
        'Stepper',
        'Toolbar',
    ];
}

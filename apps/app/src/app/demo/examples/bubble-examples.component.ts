import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiBubbleComponent,
    UiBubbleContentComponent,
    type UiBubbleVariant,
} from '@ui/components/bubble';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Bubble examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-bubble-detailed-examples',
    imports: [ExampleCardComponent, UiBubbleComponent, UiBubbleContentComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="bubble-examples"
            class="example-card-host--wide"
            title="Bubble"
            description="Compare seven message styles and see how bubbles align in right-to-left text."
            packageName="@ui/components/bubble"
        >
            <div class="grid gap-4 sm:grid-cols-2">
                @for (variant of bubbleVariants; track variant) {
                    <section class="grid gap-2">
                        <h3 class="text-sm font-medium">{{ variant }}</h3>
                        <ui-bubble [variant]="variant">
                            <ui-bubble-content>
                                Make every message part of your interface.
                            </ui-bubble-content>
                        </ui-bubble>
                    </section>
                }
                <section class="grid gap-2" dir="rtl">
                    <h3 class="text-sm font-medium">Right-to-left alignment</h3>
                    <ui-bubble variant="secondary" align="end">
                        <ui-bubble-content>
                            Logical alignment follows the text direction.
                        </ui-bubble-content>
                    </ui-bubble>
                </section>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BubbleDetailedExamplesComponent {
    protected readonly bubbleVariants: readonly UiBubbleVariant[] = [
        'default',
        'secondary',
        'muted',
        'tinted',
        'outline',
        'ghost',
        'destructive',
    ];
}

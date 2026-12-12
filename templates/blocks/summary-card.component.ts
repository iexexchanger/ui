import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UiBadgeComponent } from '@ui/components/badge';
import {
    UiCardComponent,
    UiCardContentComponent,
    UiCardHeaderComponent,
    UiCardTitleComponent,
} from '@ui/components/card';

/**
 * Displays one value and an optional note. The application supplies the formatted number, units,
 * and reporting period.
 */
@Component({
    selector: 'iex-summary-card',
    imports: [
        UiBadgeComponent,
        UiCardComponent,
        UiCardHeaderComponent,
        UiCardTitleComponent,
        UiCardContentComponent,
    ],
    template: `
        <ui-card>
            <ui-card-header>
                <h3 uiCardTitle>{{ heading() }}</h3>
            </ui-card-header>
            <ui-card-content>
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="min-w-0 break-words text-2xl font-semibold tabular-nums">
                        {{ value() }}
                    </span>
                    @if (note()) {
                        <ui-badge variant="secondary">{{ note() }}</ui-badge>
                    }
                </div>
            </ui-card-content>
        </ui-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SummaryCardComponent {
    readonly heading = input.required<string>();
    readonly value = input.required<string | number>();
    readonly note = input<string>('');
}

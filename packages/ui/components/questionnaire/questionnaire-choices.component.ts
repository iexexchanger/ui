import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Arranges choice cards in an evenly spaced grid. Nested options retain the context of their
 * own fieldset.
 */
@Component({
    selector: 'ui-questionnaire-choices',
    template: `
        <ng-content />
    `,
    host: { 'data-slot': 'questionnaire-choices', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnaireChoicesComponent {
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() => cn('grid min-w-0 gap-2', this.className()));
}

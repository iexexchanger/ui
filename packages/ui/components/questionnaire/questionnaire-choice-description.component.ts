import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Supplementary text inside a choice card. Together with the main text, it forms the native
 * option's accessible name.
 */
@Component({
    selector: 'ui-questionnaire-choice-description',
    template: `
        <ng-content />
    `,
    host: { 'data-slot': 'questionnaire-choice-description', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnaireChoiceDescriptionComponent {
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() => cn('block text-muted-foreground', this.className()));
}

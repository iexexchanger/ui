import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Places navigation actions in fixed columns to prevent layout shifts when buttons disappear.
 * On very narrow screens, actions wrap into two columns.
 */
@Component({
    selector: 'ui-questionnaire-actions',
    template: `
        <ng-content />
    `,
    host: { 'data-slot': 'questionnaire-actions', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnaireActionsComponent {
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'grid min-w-0 grid-cols-[1fr_auto_auto] items-center gap-2 max-[380px]:grid-cols-2 [&_[data-slot=questionnaire-previous]]:col-start-1 [&_[data-slot=questionnaire-skip]]:col-start-2 [&_[data-slot=questionnaire-next]]:col-start-3 [&_[data-slot=questionnaire-submit]]:col-start-3 max-[380px]:[&_[data-slot=questionnaire-next]]:col-start-2 max-[380px]:[&_[data-slot=questionnaire-submit]]:col-start-2',
            this.className(),
        ),
    );
}

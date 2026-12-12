import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { UI_QUESTIONNAIRE } from './questionnaire.tokens';
import { cn } from '../../utils';

/**
 * Shows the current position among available questions, including conditional steps. Project
 * custom content to display a counter or progress bar.
 */
@Component({
    selector: 'ui-questionnaire-progress',
    template: `
        <ng-content>{{ progressLabel() }}</ng-content>
    `,
    host: {
        'data-slot': 'questionnaire-progress',
        '[class]': 'hostClass()',
        role: 'progressbar',
        'aria-valuemin': '0',
        '[attr.aria-valuenow]': 'root.current()',
        '[attr.aria-valuemax]': 'root.total()',
        '[attr.aria-label]': 'ariaLabel()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnaireProgressComponent {
    protected readonly root = inject(UI_QUESTIONNAIRE);
    protected readonly progressLabel = computed(() => $localize`:@@ui.questionnaire.progressText:${this.root.current()} из ${this.root.total()}`);
    readonly ariaLabel = input($localize`:@@ui.questionnaire.progress:Прогресс анкеты`, { alias: 'aria-label' });
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'block min-h-[1lh] w-fit min-w-[14ch] text-xs font-medium text-muted-foreground tabular-nums',
            this.className(),
        ),
    );
}

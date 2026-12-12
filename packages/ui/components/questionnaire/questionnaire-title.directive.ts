import { Directive, computed, inject, input } from '@angular/core';
import { UI_QUESTIONNAIRE_ITEM } from './questionnaire.tokens';
import { cn } from '../../utils';

/**
 * Native fieldset label. The `legend` announces the question to assistive technologies without
 * additional roles or manual `aria-labelledby` management.
 */
@Directive({
    selector: 'legend[uiQuestionnaireTitle]',
    host: { 'data-slot': 'questionnaire-title', '[id]': 'item.titleId', '[class]': 'hostClass()' },
})
export class UiQuestionnaireTitleDirective {
    protected readonly item = inject(UI_QUESTIONNAIRE_ITEM);
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('float-none mb-4 w-full text-base font-medium leading-snug text-pretty', this.className()),
    );
}

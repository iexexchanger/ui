import { injectUiText } from '../../utils/locale';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    inject,
    input,
} from '@angular/core';
import { UI_QUESTIONNAIRE, UI_QUESTIONNAIRE_ITEM } from './questionnaire.tokens';
import { cn } from '../../utils';

/**
 * Displays a question error after an attempt to continue or after external validation. Custom
 * text replaces the default message while preserving the accessible association.
 */
@Component({
    selector: 'ui-questionnaire-error',
    template: `
        <ng-content>{{ root.error(item.name()) ?? defaultError() }}</ng-content>
    `,
    host: {
        'data-slot': 'questionnaire-error',
        '[id]': 'id',
        '[class]': 'hostClass()',
        '[hidden]': '!item.isInvalid()',
        '[attr.role]': 'item.isInvalid() ? "alert" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnaireErrorComponent {
    private readonly translateUi = injectUiText();
    protected readonly defaultError = computed(() => this.translateUi('ui.questionnaire.invalid', $localize`:@@ui.questionnaire.invalid:Проверьте ответ на этот вопрос`, 'Check your answer'));
    protected readonly item = inject(UI_QUESTIONNAIRE_ITEM);
    protected readonly root = inject(UI_QUESTIONNAIRE);
    protected readonly id = inject(UiIdGenerator).getId('ui-questionnaire-error-');
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('block text-sm text-destructive [&[hidden]]:hidden', this.className()),
    );

    /**
     * Links the error to the question and releases its ID on destruction.
     */
    constructor() {
        this.item.setError(this.id);
        inject(DestroyRef).onDestroy(() => this.item.setError(null));
    }
}

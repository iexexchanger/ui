import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    inject,
    input,
} from '@angular/core';
import { UI_QUESTIONNAIRE_ITEM } from './questionnaire.tokens';
import { cn } from '../../utils';

/**
 * Description of the current question, linked to the fieldset by `aria-describedby`. The ID
 * remains stable for the lifetime of the description component.
 */
@Component({
    selector: 'ui-questionnaire-description',
    template: `
        <ng-content />
    `,
    host: { 'data-slot': 'questionnaire-description', '[id]': 'id', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnaireDescriptionComponent {
    private readonly item = inject(UI_QUESTIONNAIRE_ITEM);
    protected readonly id = inject(UiIdGenerator).getId('ui-questionnaire-description-');
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('block text-sm text-pretty text-muted-foreground', this.className()),
    );

    /**
     * Registers the accessible description and removes the association when the template is
     * removed.
     */
    constructor() {
        this.item.setDescription(this.id);
        inject(DestroyRef).onDestroy(() => this.item.setDescription(null));
    }
}

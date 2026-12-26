import { injectUiText } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { UI_QUESTIONNAIRE } from './questionnaire.tokens';
import { buttonVariants } from '../button/button.variants';
import type { UiButtonSize, UiButtonVariant } from '../button';

/**
 * Submit action for the current questionnaire step. A hidden action keeps its space in the
 * layout but leaves the tab order and accessibility tree. Sizing follows the shared Button
 * scale.
 */
@Component({
    selector: 'button[uiQuestionnaireSubmit]',
    template: `
        <ng-content>{{ defaultLabel() }}</ng-content>
    `,
    host: {
        'data-slot': 'questionnaire-submit',
        type: 'submit',
        '[class]': 'hostClass()',
        '[disabled]': 'disabled() || root.disabled()',
        '[hidden]': '!visible()',
        '[attr.inert]': 'visible() ? null : ""',
        '[attr.data-visible]': 'visible() ? "" : null',
        '[attr.data-hidden]': 'visible() ? null : ""',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnaireSubmitComponent {
    private readonly translateUi = injectUiText();
    protected readonly defaultLabel = computed(() => this.translateUi('ui.questionnaire.submit', $localize`:@@ui.questionnaire.submit:Отправить`, 'Submit'));
    protected readonly root = inject(UI_QUESTIONNAIRE);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly size = input<UiButtonSize>('default');
    readonly variant = input<UiButtonVariant>('default');
    readonly className = input('', { alias: 'class' });
    protected readonly visible = computed(() => this.root.total() > 0 && this.root.last());
    protected readonly hostClass = computed(() =>
        buttonVariants({
            size: this.size(),
            variant: this.variant(),
            className: 'max-sm:min-h-11 [&[hidden]]:hidden ' + this.className(),
        }),
    );
}

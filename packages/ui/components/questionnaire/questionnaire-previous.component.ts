import { injectUiText } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { UI_QUESTIONNAIRE } from './questionnaire.tokens';
import { buttonVariants } from '../button/button.variants';
import type { UiButtonSize, UiButtonVariant } from '../button';

/**
 * Back action for the current questionnaire step. A hidden action keeps its space in the layout
 * but leaves the tab order and accessibility tree. Sizing follows the shared Button scale.
 */
@Component({
    selector: 'button[uiQuestionnairePrevious]',
    template: `
        <ng-content>{{ defaultLabel() }}</ng-content>
    `,
    host: {
        'data-slot': 'questionnaire-previous',
        type: 'button',
        '[class]': 'hostClass()',
        '[disabled]': 'disabled() || root.disabled()',
        '[hidden]': '!visible()',
        '[attr.inert]': 'visible() ? null : ""',
        '[attr.data-visible]': 'visible() ? "" : null',
        '[attr.data-hidden]': 'visible() ? null : ""',
        '(click)': 'activate($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiQuestionnairePreviousComponent {
    private readonly translateUi = injectUiText();
    protected readonly defaultLabel = computed(() => this.translateUi('ui.questionnaire.previous', $localize`:@@ui.questionnaire.previous:Назад`, 'Previous'));
    protected readonly root = inject(UI_QUESTIONNAIRE);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly size = input<UiButtonSize>('default');
    readonly variant = input<UiButtonVariant>('outline');
    readonly className = input('', { alias: 'class' });
    protected readonly visible = computed(() => this.root.total() > 1 && !this.root.first());
    protected readonly hostClass = computed(() =>
        buttonVariants({
            size: this.size(),
            variant: this.variant(),
            className: 'max-sm:min-h-11 [&[hidden]]:hidden ' + this.className(),
        }),
    );

    /**
     * Forwards the action to the root after checking the disabled state and event cancellation.
     * All navigation paths share answer validation and focus management.
     */
    protected activate(event: MouseEvent): void {
        if (!event.defaultPrevented && !this.disabled() && !this.root.disabled()) {
            this.root.previous();
        }
    }
}

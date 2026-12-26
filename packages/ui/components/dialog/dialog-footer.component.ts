import { injectUiText } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    ViewEncapsulation,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import { UiButtonComponent } from '../button/button.component';
import { UiDialogCloseDirective } from './dialog-close.directive';

/**
 * Groups actions in a neutral, full-width bar at the bottom of a dialog. Place the primary action
 * last so it appears at the inline end on desktop and above secondary actions on phones.
 */
@Component({
    selector: 'ui-dialog-footer',
    imports: [UiButtonComponent, UiDialogCloseDirective],
    template: `
        <ng-content />
        @if (showCloseButton()) {
            <button
                uiButton
                uiDialogClose
                type="button"
                variant="outline"
            >
                @if (uiFooterCloseText(); as label) {
                    {{ label }}
                } @else {
                    <ng-container i18n="@@ui.dialog.footerClose">Закрыть</ng-container>
                }
            </button>
        }
    `,
    styleUrl: './dialog-footer.component.scss',
    encapsulation: ViewEncapsulation.None,
    host: {
        'data-slot': 'dialog-footer',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogFooterComponent {
    private readonly translateUi = injectUiText();
    protected readonly uiFooterCloseText = computed(() => this.translateUi('ui.dialog.footerClose', '', 'Close', 'Закрыть'));
    /**
     * Appends an outline Close button after projected actions. Defaults to false and works
     * independently of the corner button on `ui-dialog-content`. It never submits a form.
     */
    readonly showCloseButton = input(false, { transform: booleanAttribute });

    /**
     * Overrides the bar layout, for example with `sm:justify-start` for a single action.
     * Set `--ui-dialog-footer-background` and `--ui-dialog-footer-border` to customize
     * the neutral surface and divider without changing the button colors.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Extends the background through the panel padding while keeping the actions aligned
     * with the form fields. Wrap an oversized action label before it can widen a grid form.
     * If a desktop row needs two lines, keep the primary action above the secondary one.
     */
    protected readonly hostClass = computed<string>(() =>
        cn(
            'flex min-w-0 shrink-0 flex-col-reverse gap-2 rounded-b-xl border-t',
            '-mx-[var(--ui-dialog-inset,1rem)] p-[var(--ui-dialog-inset,1rem)]',
            'sm:flex-row sm:flex-wrap-reverse sm:justify-end',
            '*:min-w-0 *:max-w-full *:whitespace-normal *:wrap-anywhere',
            this.className(),
        ),
    );
}

import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { cn } from '../../utils';
import { uiLabel } from '../../utils/locale';
import { UiCommandComponent } from './command.component';

/**
 * Announces an empty search through a polite live region. Angular projects the caller's
 * message on both the server and the client and supplies the localized fallback only
 * when the slot is empty. Matching commands hide the entire status from assistive technology.
 */
@Component({
    selector: 'ui-command-empty',
    template: `
        <ng-content>
            <span data-ui-command-empty-fallback>{{ localizedText() }}</span>
        </ng-content>
    `,
    styles: `
        :host {
            display: block;
        }
    `,
    host: {
        'data-slot': 'command-empty',
        role: 'status',
        '[style.display]': 'command.hasVisibleItems() ? "none" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCommandEmptyComponent {
    /**
     * The parent owns filtering for both projected commands and virtual rows.
     */
    protected readonly command = inject(UiCommandComponent);

    /**
     * Message to show when no child content is supplied. Defaults to the localized
     * empty search message and follows the surrounding locale.
     */
    readonly text = input<string>($localize`:@@uiCommand.empty:Ничего не найдено`);

    /**
     * Optional host classes that override the default spacing and typography.
     */
    readonly className = input<string>('', { alias: 'class' });

    protected readonly localizedText = uiLabel(this.text, 'uiCommand.empty', 'No results');
    protected readonly hostClass = computed(() =>
        cn('py-6 text-center text-sm text-muted-foreground', this.className()),
    );
}

import { ChangeDetectionStrategy, Component, computed, input, contentChild } from '@angular/core';
import { UiMessageHeaderComponent } from './message-header.component';
import { UiMessageFooterComponent } from './message-footer.component';
import { cn } from '../../utils';

/**
 * Places the header, body, and actions in the parent Message's shared rows.
 *
 * Named projection slots preserve DOM reading order. Headers and actions add spacing only when
 * supplied. All remaining elements form the message body.
 */
@Component({
    selector: 'ui-message-content, [uiMessageContent]',
    template: `
        <div
            class="ui-message-header-row flex group-data-[align=end]/message:justify-end"
            [hidden]="!header()"
        >
            <ng-content select="ui-message-header, [uiMessageHeader]" />
        </div>
        <div class="ui-message-body group-data-[align=end]/message:*:data-slot:self-end">
            <ng-content />
        </div>
        <div
            class="ui-message-footer-row flex group-data-[align=end]/message:justify-end"
            [hidden]="!footer()"
        >
            <ng-content select="ui-message-footer, [uiMessageFooter]" />
        </div>
    `,
    styles: [
        `
            :host {
                grid-column: var(--ui-message-content-column, 1);
                grid-row: 1 / span 3;
                grid-template-rows: subgrid;
                grid-template-columns: minmax(0, 1fr);
            }
            .ui-message-header-row {
                grid-row: 1;
                padding-bottom: 0.625rem;
            }
            .ui-message-body {
                grid-row: 2;
                display: flex;
                min-width: 0;
                flex-direction: column;
                gap: 0.625rem;
            }
            .ui-message-footer-row {
                grid-row: 3;
                padding-top: 0.625rem;
            }
        `,
    ],
    host: {
        'data-slot': 'message-content',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageContentComponent {
    /**
     * Additional styles follow the base classes so individual instances can override spacing and
     * size.
     */
    readonly className = input<string>('', { alias: 'class' });
    /**
     * Content queries track conditional slots without DOM observers. Only direct children in the
     * matching slots count, so a nested component's header cannot create an empty parent row. The
     * wrapper takes no space when its slot is empty.
     */
    protected readonly header = contentChild(UiMessageHeaderComponent, { descendants: false });
    protected readonly footer = contentChild(UiMessageFooterComponent, { descendants: false });
    /**
     * Recomputes classes when inputs change and resolves utility conflicts in favor of explicit
     * application styles.
     */
    protected readonly hostClasses = computed(() => {
        return cn('grid w-full min-w-0 [overflow-wrap:anywhere]', this.className());
    });
}

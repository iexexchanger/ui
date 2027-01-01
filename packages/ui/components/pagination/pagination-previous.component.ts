import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import { ChevronLeft } from '@lucide/icons';
import type { UiButtonSize } from '../button/button.types';
import { UiPaginationComponent } from './pagination.component';
import { UiPaginationLinkComponent } from './pagination-link.component';
import { buildPaginationAriaLabel } from './pagination.utils';

/**
 * Previous-page control styled to match the page numbers.
 *
 * With `href`, it acts as a link. Otherwise it updates the root page state. On small screens
 * and in narrow pagination regions the arrow retains its accessible name and button height
 * when there is no room for the visible label. The arrow follows the local reading direction.
 */
@Component({
    selector: 'ui-pagination-previous',
    imports: [UiIconComponent, UiPaginationLinkComponent],
    template: `
        <ui-pagination-link
            [href]="href()"
            [disabled]="isDisabled()"
            [ariaLabel]="resolvedAriaLabel()"
            [size]="size()"
            [class]="className()"
            (click)="onClick($event)"
        >
            <ui-icon [icon]="icon" aria-hidden="true" class="[&:dir(rtl)]:rotate-180" />
            <span class="hidden sm:block sm:@max-sm/ui-pagination:hidden">{{ localizedText() }}</span>
        </ui-pagination-link>
    `,
    styles: [
        `
            :host {
                display: inline-flex;
            }
        `,
    ],
    host: { 'data-slot': 'pagination-previous' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPaginationPreviousComponent {
    private readonly pagination = inject(UiPaginationComponent, { optional: true });
    protected readonly icon = ChevronLeft;

    /**
     * Localized navigation text. Use an empty string for an icon-only control.
     */
    readonly text = input<string>($localize`:@@ui.pagination.previous.label:Назад`);
    protected readonly localizedText = uiLabel(this.text, 'ui.pagination.previous.label', 'Previous');
    readonly ariaLabel = input<string>($localize`:@@ui.pagination.previous.aria:Перейти на предыдущую страницу`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.pagination.previous.aria', 'Go to the previous page');

    /**
     * URL for server navigation. Omit it to use the local pagination state.
     */
    readonly href = input<string | null>(null);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly size = input<UiButtonSize>('default');
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Includes the visible label in the accessible name so voice commands match the button text
     * even when narrow layouts hide it.
     */
    protected readonly resolvedAriaLabel = computed<string>(() =>
        buildPaginationAriaLabel(this.localizedText(), this.localizedAriaLabel()),
    );
    protected readonly isDisabled = computed(() => {
        return (
            this.disabled() ||
            this.pagination?.disabled() === true ||
            (this.href() === null && this.pagination !== null && !this.pagination.canGoPrevious())
        );
    });

    /**
     * Changes pages in local state mode only. Leaves native links and events canceled by the
     * caller alone.
     */
    protected onClick(event: MouseEvent): void {
        if (!event.defaultPrevented && !this.isDisabled() && this.href() === null) {
            this.pagination?.goToPrevious();
        }
    }
}

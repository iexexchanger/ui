import { NgTemplateOutlet } from '@angular/common';
import { buttonVariants } from '../button/button.variants';
import type { UiButtonSize } from '../button/button.types';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';

import { UiPaginationComponent } from './pagination.component';

/**
 * Button or native link for navigating to a page.
 *
 * Supply `page` to switch pages through `ui-pagination`. An `href` without `page` uses normal link
 * navigation.
 */
@Component({
    selector: 'ui-pagination-link',
    imports: [NgTemplateOutlet],
    template: `
        <ng-template #content><ng-content /></ng-template>
        @if (href() !== null) {
            <a
                [attr.href]="isDisabled() ? null : href()"
                [attr.target]="target()"
                [attr.rel]="rel()"
                [attr.tabindex]="isDisabled() ? -1 : null"
                (auxclick)="onAuxClick($event)"
                data-slot="pagination-link"
                [attr.data-active]="isCurrent() ? 'true' : null"
                [attr.aria-current]="isCurrent() ? 'page' : null"
                [attr.aria-label]="ariaLabel()"
                [attr.aria-disabled]="isDisabled() ? 'true' : null"
                [class]="linkClass()"
                (click)="onAnchorClick($event)"
            >
                <ng-container [ngTemplateOutlet]="content" />
            </a>
        } @else {
            <button
                type="button"
                [disabled]="isDisabled()"
                data-slot="pagination-link"
                [attr.data-active]="isCurrent() ? 'true' : null"
                [attr.aria-current]="isCurrent() ? 'page' : null"
                [attr.aria-label]="ariaLabel()"
                [class]="linkClass()"
                (click)="onButtonClick()"
            >
                <ng-container [ngTemplateOutlet]="content" />
            </button>
        }
    `,
    styles: [
        `
            :host {
                display: inline-flex;
            }
        `,
    ],
    host: {
        'data-slot': 'pagination-link',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPaginationLinkComponent {
    /**
     * The root pagination component.
     */
    private readonly pagination = inject(UiPaginationComponent, {
        optional: true,
    });

    /**
     * Page number targeted by this control.
     */
    readonly page = input<number | null>(null);

    /**
     * Explicitly marks the current page in a custom layout.
     */
    readonly isActive = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Prevents button or link activation.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Optional destination for native link navigation.
     */
    readonly href = input<string | null>(null);

    /**
     * Uses the shared Button size scale and defaults to a square.
     */
    readonly size = input<UiButtonSize>('icon');

    /**
     * Forwards the target window and link relationship to the native anchor.
     */
    readonly target = input<string | null>(null);
    readonly rel = input<string | null>(null);

    /**
     * Accessible name of the link or button.
     */
    readonly ariaLabel = input<string | null>(null);

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Whether this control represents the current page.
     */
    protected readonly isCurrent = computed<boolean>(() => {
        if (this.isActive()) {
            return true;
        }

        if (this.page() === null || !this.pagination) {
            return false;
        }

        return this.pagination.currentPage() === this.page();
    });

    /**
     * Combines the local disabled state with that of the pagination group.
     */
    protected readonly isDisabled = computed<boolean>(() => {
        return this.disabled() || this.pagination?.disabled() === true;
    });

    /**
     * CSS classes for the button or link.
     */
    protected readonly linkClass = computed<string>(() => {
        return buttonVariants({
            variant: this.isCurrent() ? 'outline' : 'ghost',
            size: this.size(),
            disabled: this.isDisabled(),
            className: this.className(),
        });
    });

    /**
     * Handles a click on the page button.
     */
    protected onButtonClick(): void {
        const page = this.page();

        if (page === null || !this.pagination || this.isDisabled()) {
            return;
        }

        this.pagination.setPage(page);
    }

    /**
     * Blocks middle-click navigation for disabled links. Enabled links retain native browser
     * behavior.
     */
    protected onAuxClick(event: MouseEvent): void {
        if (this.isDisabled()) {
            event.preventDefault();
        }
    }

    /**
     * Handles clicks on a page link.
     *
     * @param event Native mouse event.
     */
    protected onAnchorClick(event: MouseEvent): void {
        if (this.isDisabled()) {
            event.preventDefault();
            return;
        }

        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.altKey ||
            (this.target() && this.target() !== '_self')
        ) {
            return;
        }
        const page = this.page();

        if (page === null || !this.pagination) {
            return;
        }

        event.preventDefault();
        this.pagination.setPage(page);
    }
}

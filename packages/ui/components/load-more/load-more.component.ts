import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
    output,
} from '@angular/core';

import {UiButtonComponent} from '../button';
import type {
    UiButtonSize,
    UiButtonVariant,
} from '../button/button.types';
import {UiSpinnerComponent} from '../spinner';
import {cn} from '../../utils';

/**
 * Reusable button for loading more list entries. `visible` controls visibility. While `loading`, it
 * suppresses repeat clicks and shows a spinner without changing width. Emits one `loadMore` request
 * and leaves data loading to the caller.
 */
@Component({
    selector: 'ui-load-more',
    imports: [
        UiButtonComponent,
        UiSpinnerComponent,
    ],
    template: `
        @if (visible()) {
            <div [class]="containerClass()">
                <button
                    uiButton
                    type="button"
                    [variant]="variant()"
                    [size]="size()"
                    [class]="buttonClass()"
                    [attr.aria-label]="resolvedAriaLabel()"
                    [attr.aria-busy]="loading() ? 'true' : null"
                    [disabled]="isDisabled()"
                    (click)="onLoadMoreClicked()"
                >
                    @if (loading()) {
                        <ui-spinner
                            size="sm"
                            tone="current"
                            [label]="localizedLoadingLabel()"
                        />
                        <span>{{ localizedLoadingLabel() }}</span>
                    } @else {
                        <span>{{ localizedLabel() }}</span>
                    }
                </button>
            </div>
        }
    `,
    host: {
        'data-slot': 'load-more',
        '[attr.data-visible]': 'visible() ? "true" : "false"',
        '[attr.data-loading]': 'loading() ? "true" : "false"',
        '[attr.data-disabled]': 'disabled() ? "true" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiLoadMoreComponent {
    /**
     * Whether to show the control.
     */
    readonly visible = input(false, { transform: booleanAttribute });

    /**
     * Whether the next page is loading.
     */
    readonly loading = input(false, { transform: booleanAttribute });

    /**
     * External disabled state.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Button text while idle.
     */
    readonly label = input($localize`:@@ui.loadMore.label:Показать еще`);
    protected readonly localizedLabel = uiLabel(this.label, 'ui.loadMore.label', 'Load more');

    /**
     * Text beside the spinner.
     */
    readonly loadingLabel = input($localize`:@@ui.loadMore.loadingLabel:Загрузка`);
    protected readonly localizedLoadingLabel = uiLabel(this.loadingLabel, 'ui.loadMore.loadingLabel', 'Loading');

    /**
     * Accessible name. Defaults to `loadingLabel` or `label` for the current state.
     */
    readonly ariaLabel = input<string | null>(null);

    /**
     * Variant passed to `uiButton`.
     */
    readonly variant = input<UiButtonVariant>('outline');

    /**
     * Size passed to `uiButton`.
     */
    readonly size = input<UiButtonSize>('default');

    /**
     * Classes for the outer wrapper.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes applied directly to the button.
     */
    readonly buttonClassName = input<string>('min-w-[min(100%,10rem)] rounded-xl');

    /**
     * Requests the next page.
     */
    readonly loadMore = output<void>();

    /**
     * Shared disabled state for the template and click guard.
     */
    protected readonly isDisabled = computed<boolean>(() => {
        return this.disabled() || this.loading();
    });

    /**
     * Resolved wrapper classes.
     */
    protected readonly containerClass = computed<string>(() => {
        return cn(
            'flex justify-center pt-1',
            this.className(),
        );
    });

    /**
     * Resolved button classes.
     */
    protected readonly buttonClass = computed<string>(() => {
        return cn(
            'gap-2',
            this.buttonClassName(),
        );
    });

    /**
     * Keeps the accessible name in sync with the visible state.
     */
    protected readonly resolvedAriaLabel = computed<string>(() => {
        if (this.ariaLabel()) {
            return this.ariaLabel() ?? '';
        }

        return this.loading() ? this.localizedLoadingLabel() : this.localizedLabel();
    });

    protected onLoadMoreClicked(): void {
        if (this.isDisabled()) {
            return;
        }

        this.loadMore.emit();
    }
}

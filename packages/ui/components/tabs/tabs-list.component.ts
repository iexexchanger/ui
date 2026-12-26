import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import { cn } from '../../utils';
import { UiTabsComponent } from './tabs.component';
import { tabsListVariants } from './tabs.variants';
import type { UiTabsListJustify, UiTabsListVariant } from './tabs.types';

/**
 * Groups tabs and configures their appearance and activation behavior.
 *
 * Arrow keys move focus by default. Enter and Space confirm the selection. Set
 * `activateOnFocus` to select on focus and `loopFocus` to control wrapping. iEX UI also
 * supports `fullWidth` and `justify`.
 */
@Component({
    selector: 'ui-tabs-list, [uiTabsList]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'tabs-list',
        role: 'tablist',
        '[style.display]': 'tabs.compact() ? "none" : null',
        '[attr.aria-orientation]': 'tabs.orientation()',
        '[attr.aria-disabled]': 'tabs.isDisabled() ? "true" : null',
        '[attr.data-orientation]': 'tabs.orientation()',
        '[attr.data-variant]': 'variant()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTabsListComponent {
    readonly tabs = inject(UiTabsComponent);
    readonly variant = input<UiTabsListVariant>('default');
    readonly activateOnFocus = input(false, { transform: booleanAttribute });
    readonly loopFocus = input(true, { transform: booleanAttribute });
    readonly fullWidth = input(false, { transform: booleanAttribute });
    readonly justify = input<UiTabsListJustify>('center');
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Sizes the list for the nearest root's orientation. Custom classes can override the
     * defaults because the SCSS leaves `display` unset.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            tabsListVariants({ variant: this.variant() }),
            this.tabs.isVertical() ? 'h-fit flex-col' : 'h-8 overflow-x-auto justify-center-safe',
            this.fullWidth() && 'w-full',
            this.justify() === 'start' || this.justify() === 'stretch' ? 'justify-start' : '',
            this.justify() === 'end' && 'justify-end',
            this.className(),
        );
    });

    /**
     * Preserves the public API for checking whether the list stretches to fill the available
     * width.
     */
    isFullWidth(): boolean {
        return this.fullWidth();
    }

    /**
     * Returns the selected list alignment without reading the DOM.
     */
    getJustify(): UiTabsListJustify {
        return this.justify();
    }
}

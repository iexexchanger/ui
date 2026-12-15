import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Injector,
    afterNextRender,
    booleanAttribute,
    computed,
    inject,
    input,
    type OnChanges,
} from '@angular/core';

import { cn } from '../../utils';
import { getUiTabStops } from '../../utils/focus';

/**
 * Folds the utility row to its natural height without measuring the DOM.
 * Collapsing the row immediately removes its links from keyboard navigation
 * and moves any focus inside it to the primary row after rendering.
 */
@Component({
    selector: 'ui-toolbar-topbar',
    template: `
        <div class="ui-toolbar-topbar-clip">
            <div class="ui-toolbar-topbar-content"><ng-content /></div>
        </div>
    `,
    styles: [
        `
            :host {
                display: grid;
                width: 100%;
                grid-template-rows: 1fr;
                opacity: 1;
                transition:
                    grid-template-rows var(--ui-toolbar-motion, 300ms ease),
                    opacity var(--ui-toolbar-topbar-fade, 430ms cubic-bezier(0.64, 0, 0.36, 1));
            }

            :host([data-collapsed='true']) {
                grid-template-rows: 0fr;
                opacity: 0;
                --ui-toolbar-topbar-fade: 140ms ease-out;
            }

            .ui-toolbar-topbar-clip {
                min-height: 0;
                overflow: hidden;
            }

            .ui-toolbar-topbar-content {
                display: flex;
                align-items: center;
                padding-block: 0.5rem;
                padding-inline: clamp(0.625rem, 3%, 1.25rem);
                transition: transform var(--ui-toolbar-motion, 300ms ease);
            }

            :host([data-collapsed='true']) .ui-toolbar-topbar-content {
                transform: translateY(-36%);
            }

            @media (prefers-reduced-motion: reduce) {
                :host,
                .ui-toolbar-topbar-content {
                    transition: none;
                }
            }
        `,
    ],
    host: {
        'data-slot': 'toolbar-topbar',
        '[attr.data-collapsed]': 'collapsed()',
        '[attr.inert]': 'collapsed() ? "" : null',
        '[attr.aria-hidden]': 'collapsed() ? "true" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToolbarTopbarComponent implements OnChanges {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly injector = inject(Injector);

    /**
     * Collapses the bar and disables interaction with its contents.
     */
    readonly collapsed = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Shows the bar at widths of 1,024 pixels and above.
     */
    readonly desktopOnly = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Adds responsive visibility and spacing while preserving custom classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            this.desktopOnly() ? '!hidden lg:!grid' : 'grid',
            'w-full overflow-hidden',
            this.className(),
        );
    });

    /**
     * Records focus before setting `inert` and looks for an enabled button once Angular renders
     * the main row's conditional content. The browser may already have moved focus to `body`.
     * An explicit move to another button takes precedence. Angular cancels the handler on
     * destruction.
     */
    ngOnChanges(): void {
        const active = this.element.ownerDocument.activeElement;
        if (!this.collapsed() || !active || !this.element.contains(active)) {
            return;
        }
        afterNextRender(
            () => {
                const { activeElement, body } = this.element.ownerDocument;
                if (
                    !this.collapsed() ||
                    (activeElement && activeElement !== active && activeElement !== body)
                ) {
                    return;
                }
                const shell = this.element.closest('ui-toolbar-shell, ui-toolbar');
                const main = shell?.querySelector<HTMLElement>('ui-toolbar-main');
                if (main) {
                    getUiTabStops(main)[0]?.focus({ preventScroll: true });
                }
            },
            { injector: this.injector },
        );
    }
}

import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    inject,
    input,
    model,
    output,
} from '@angular/core';
import { UI_LAYOUT, uiContentWidth } from '../../core/behavior/layout';
import { UiToolbarOverflowComponent } from '../toolbar';
import type { UiToolbarAction } from '../toolbar';

/**
 * A destination has a stable key and a full accessible label. An href keeps native link
 * behavior, including opening in a separate tab. Without it the destination is a local view.
 */
export interface UiDestination {
    readonly id: string;
    readonly label: string;
    readonly shortLabel?: string;
    readonly href?: string;
}

/**
 * Navigation shared by the bottom bar, tablet rail and full sidebar. A single DOM tree
 * preserves the current destination and keyboard focus during layout changes.
 */
@Component({
    selector: 'ui-bottom-navigation,ui-navigation-rail,ui-shell-navigation',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { '[attr.data-position]': 'position()' },
    template: `
        <nav [attr.aria-label]="localizedLabel()">
            @for (item of items(); track item.id) {
                @if (item.href; as href) {
                    <a
                        [href]="href"
                        [attr.aria-label]="item.label"
                        [attr.aria-current]="active() === item.id ? 'page' : null"
                    >
                        {{ name(item) }}
                    </a>
                } @else {
                    <button
                        type="button"
                        [attr.aria-label]="item.label"
                        [attr.aria-current]="active() === item.id ? 'page' : null"
                        (click)="active.set(item.id)"
                    >
                        {{ name(item) }}
                    </button>
                }
            }
        </nav>
    `,
    styles: `
        :host {
            display: block;
            min-inline-size: 0;
            background: var(--background);
        }
        nav {
            display: flex;
            gap: 0.25rem;
            flex-direction: column;
            padding: 0.375rem;
            overflow: auto;
        }
        button,
        a {
            color: inherit;
            display: flex;
            align-items: center;
            justify-content: start;
            min-block-size: 44px;
            padding: 0.5rem 0.75rem;
            text-decoration: none;
            border-radius: var(--radius);
            overflow-wrap: anywhere;
        }
        [aria-current] {
            background: var(--muted);
            font-weight: 500;
        }
        :host([data-position='bottom']) nav {
            flex-direction: row;
            scroll-snap-type: x proximity;
            padding-block-end: max(0.375rem, env(safe-area-inset-bottom, 0px));
        }
        :host(:not([data-position='side'])) :is(a, button) {
            justify-content: center;
            flex: 1 0 auto;
            font-size: 0.875rem;
            scroll-snap-align: start;
        }
        :host([data-position='rail']) :is(a, button) {
            flex: 0 1 auto;
        }
        :is(a, button):focus-visible {
            outline: 2px solid var(--ring);
            outline-offset: -2px;
        }
    `,
})
export class UiShellNavigationComponent {
    /** Ordered, uniquely keyed destinations. */
    readonly items = input.required<readonly UiDestination[]>();
    /** Current local view. Links defer navigation and current state to the host router. */
    readonly active = model<string | null>(null);
    /** Accessible landmark name. */
    readonly label = input('Navigation');
    protected readonly localizedLabel = uiLabel(
        this.label, 'ui.shellNavigation.label', 'Navigation', 'Навигация',
    );
    /** Use a horizontal row, a compact rail or full labels. */
    readonly position = input<'bottom' | 'rail' | 'side'>(
        inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.localName === 'ui-navigation-rail'
            ? 'rail'
            : 'bottom',
    );
    /**
     * Retain full accessible labels when a narrow rail uses an abbreviation.
     */
    protected name(item: UiDestination): string {
        return this.position() === 'rail' ? (item.shortLabel ?? item.label) : item.label;
    }
}

/**
 * Switches between a sidebar, rail and lower navigation bar at local content boundaries.
 * Project native links, headings and actions into the header and keep route ownership outside.
 */
@Component({
    selector: 'ui-app-shell',
    imports: [UiShellNavigationComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { '[attr.data-navigation]': 'mode()' },
    template: `
        <div class="surface">
            <ng-content select="ui-mobile-header" />
            <ng-content />
        </div>
        <ui-shell-navigation
            [items]="items()"
            [position]="mode()"
            [label]="localizedNavigationLabel()"
            [(active)]="active"
        />
    `,
    styles: `
        :host {
            display: grid;
            min-inline-size: 0;
            grid-template-columns: minmax(0, 1fr);
            isolation: isolate;
            align-items: start;
        }
        .surface {
            min-inline-size: 0;
        }
        ui-shell-navigation {
            position: sticky;
            inset-block-end: 0;
            z-index: 2;
            border-block-start: 1px solid var(--border);
        }
        :host([data-navigation='side']) {
            grid-template-columns: minmax(10rem, 16rem) minmax(0, 1fr);
        }
        :host([data-navigation='rail']) {
            grid-template-columns: 5.75rem minmax(0, 1fr);
        }
        :host(:not([data-navigation='bottom'])) .surface {
            grid-column: 2;
            grid-row: 1;
        }
        :host(:not([data-navigation='bottom'])) ui-shell-navigation {
            grid-column: 1;
            grid-row: 1;
            inset-block-start: 0;
            max-block-size: 100dvh;
            overflow: auto;
            border-inline-end: 1px solid var(--border);
            border-block-start: 0;
        }
    `,
})
export class UiAppShellComponent {
    private readonly layout = inject(UI_LAYOUT);
    private readonly width = uiContentWidth();
    /** The same set of destinations is mounted in every position. */
    readonly items = input.required<readonly UiDestination[]>();
    /** Preserve this key in the router or in a parent signal. */
    readonly active = model<string | null>(null);
    /** Name of the primary navigation landmark. */
    readonly navigationLabel = input('Navigation');
    protected readonly localizedNavigationLabel = uiLabel(
        this.navigationLabel, 'ui.appShell.navigationLabel', 'Navigation', 'Навигация',
    );
    /** Override adaptive placement for this shell. */
    readonly navigation = input(this.layout.navigation ?? 'auto');
    protected readonly mode = computed(() => {
        const explicit = this.navigation();
        if (explicit !== 'auto') return explicit;
        const width = this.width();
        if (width === null || width < (this.layout.mobile ?? 640)) return 'bottom';
        if (width < (this.layout.desktop ?? 1024)) return 'rail';
        return 'side';
    });
}

/**
 * Sticky page heading that leaves navigation semantics to projected links and buttons.
 */
@Component({
    selector: 'ui-mobile-header',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content/>',
    styles: `
        :host {
            position: sticky;
            inset-block-start: 0;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.75rem;
            padding: 0.75rem;
            padding-block-start: max(0.75rem, env(safe-area-inset-top, 0px));
            background: var(--background);
            border-block-end: 1px solid var(--border);
            z-index: 1;
            overflow-wrap: anywhere;
        }
    `,
})
export class UiMobileHeaderComponent {}

/**
 * Keeps priority actions on screen while delegating overflow measurement, focus and menu
 * actions to Toolbar. The sticky variant uses the host's keyboard and safe area insets.
 */
@Component({
    selector: 'ui-action-bar,ui-sticky-actions',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiToolbarOverflowComponent],
    template: `
        <ui-toolbar-overflow
            [actions]="actions()"
            [moreLabel]="localizedMoreLabel()"
            (invoked)="invoked.emit($event)"
        />
        <ng-content />
    `,
    styles: `
        :host {
            display: block;
            min-inline-size: 0;
            padding: 0.375rem;
            background: var(--background);
        }
        :host(ui-sticky-actions) {
            position: sticky;
            inset-block-end: var(--ui-keyboard, 0px);
            padding-block-end: max(0.375rem, env(safe-area-inset-bottom, 0px));
            z-index: 1;
        }
    `,
})
export class UiActionBarComponent {
    /** Higher priorities stay visible longer. */
    readonly actions = input<readonly UiToolbarAction[]>([]);
    /** Accessible overflow trigger label. */
    readonly moreLabel = input('More actions');
    protected readonly localizedMoreLabel = uiLabel(
        this.moreLabel, 'ui.actionBar.moreLabel', 'More actions', 'Ещё действия',
    );
    /** The selected action id, emitted at most once per activation. */
    readonly invoked = output<string>();
}

/**
 * A floating action remains a native button. Place it inside a positioned section.
 */
@Component({
    selector: 'button[uiFloatingActionButton]',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content/>',
    styles: `
        :host {
            position: absolute;
            inset-inline-end: 1rem;
            inset-block-end: calc(1rem + env(safe-area-inset-bottom, 0px));
            min-block-size: 3rem;
            min-inline-size: 3rem;
            border-radius: 999px;
            background: var(--primary);
            color: var(--primary-foreground);
            padding: 0.75rem;
            box-shadow: 0 0.25rem 0.875rem #0002;
        }
    `,
})
export class UiFloatingActionButtonComponent {}

export {
    UiShellNavigationComponent as UiBottomNavigationComponent,
    UiShellNavigationComponent as UiNavigationRailComponent,
    UiActionBarComponent as UiStickyActionsComponent,
};

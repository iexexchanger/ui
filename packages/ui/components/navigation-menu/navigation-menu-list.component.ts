import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    ViewChild,
    computed,
    inject,
    input,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';

import { cn } from '../../utils';
import { UiNavigationMenuComponent } from './navigation-menu.component';

/**
 * Lays out the menubar and registers its list with the menu for keyboard navigation
 * and panel positioning. A horizontal list can inherit spacing from a toolbar.
 */
@Component({
    selector: 'ui-navigation-menu-list',
    template: `
        <ul
            #list
            [class]="listClass()"
            [attr.data-orientation]="root.orientation()"
            role="menubar"
            [attr.aria-orientation]="root.orientation()"
            [attr.aria-label]="root.ariaLabel()"
        >
            <ng-content />
        </ul>
    `,
    styles: [
        `
            :host {
                display: block;
                position: relative;
            }
        `,
    ],
    host: {
        'data-slot': 'navigation-menu-list',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiNavigationMenuListComponent implements AfterViewInit, OnDestroy {
    /**
     * The parent navigation menu.
     */
    protected readonly root = inject(UiNavigationMenuComponent);

    /**
     * Native list whose dimensions the menu observes.
     */
    @ViewChild('list', { static: true })
    private readonly listRef!: ElementRef<HTMLUListElement>;

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Keeps standalone menus compact while allowing a toolbar to set the horizontal gap.
     * Classes supplied by the caller take precedence in either orientation.
     */
    protected readonly listClass = computed<string>(() => {
        return cn(
            this.root.orientation() === 'horizontal'
                ? 'group flex flex-wrap min-w-0 list-none items-center justify-center gap-[var(--ui-navigation-menu-item-gap,0.125rem)]'
                : 'group grid w-40 max-w-full min-w-0 grid-cols-1 list-none gap-1',
            this.className(),
        );
    });

    /** Registers the list once its DOM is ready. */
    public ngAfterViewInit(): void {
        this.root.registerListElement(this.listRef.nativeElement);
    }

    /** Unregisters the list on destruction. */
    public ngOnDestroy(): void {
        this.root.unregisterListElement(this.listRef.nativeElement);
    }
}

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
 * Arranges items in a single row or evenly sized side navigation rows. The top level retains
 * `menubar` semantics in both orientations.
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
     * Computes the horizontal or vertical list layout.
     */
    protected readonly listClass = computed<string>(() => {
        return cn(
            this.root.orientation() === 'horizontal'
                ? 'group flex min-w-0 list-none items-center justify-center gap-0.5'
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

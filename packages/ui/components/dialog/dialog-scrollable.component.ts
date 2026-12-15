import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    ViewEncapsulation,
    computed,
    inject,
    input,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';

import { cn } from '../../utils';
import { UiDialogContentComponent } from './dialog-content.component';

/**
 * Marks the scroll region in a declarative or service-created dialog. With
 * `scrollMode="content"`, siblings stay in view while this section scrolls. A viewport
 * shorter than 16 rem scrolls the entire panel to keep the content reachable.
 */
@Component({
    selector: 'ui-dialog-scrollable',
    template: `
        <ng-content />
    `,
    styleUrl: './dialog-scrollable.component.scss',
    encapsulation: ViewEncapsulation.None,
    host: {
        'data-slot': 'dialog-scrollable',
        '[class]': 'hostClass()',
    },
    exportAs: 'uiDialogScrollable',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogScrollableComponent implements OnInit, OnDestroy {
    /**
     * Parent dialog content.
     */
    private readonly dialogContent = inject(UiDialogContentComponent, {
        optional: true,
    });

    /**
     * Host element for the scrollable dialog region.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Keeps the keyboard focus outline inside the scroll port, even when the scroll port
     * reaches the outer edge of the panel.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'block min-w-0 no-scrollbar overflow-y-auto focus-visible:-outline-offset-2',
            this.className(),
        );
    });

    /**
     * Enables content scrolling once the declarative dialog has a region to constrain.
     */
    public ngOnInit(): void {
        this.dialogContent?.registerScrollable(this);
    }

    /**
     * Restores viewport scrolling if the caller removes the region while the dialog is open.
     */
    public ngOnDestroy(): void {
        this.dialogContent?.unregisterScrollable(this);
    }

    /**
     * Scrolls this region back to the top.
     */
    public scrollToTop(): void {
        this.hostElement.scrollTo({ top: 0, left: 0 });
    }
}

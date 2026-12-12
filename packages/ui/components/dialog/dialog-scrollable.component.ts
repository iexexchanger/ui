import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    inject,
    input,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';

import { cn } from '../../utils';
import { UiDialogContentComponent } from './dialog-content.component';

/**
 * Marks the scrollable section inside `ui-dialog-content`. In `scrollMode="content"` only this
 * section scrolls. If it is absent, the dialog falls back to scrolling the entire viewport.
 */
@Component({
    selector: 'ui-dialog-scrollable',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
            min-width: 0;
        }
    `],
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
     * Classes for the scrollable region.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'block min-w-0 no-scrollbar overflow-y-auto',
            this.className(),
        );
    });

    public ngOnInit(): void {
        this.dialogContent?.registerScrollable(this);
    }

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

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiPaginationComponent,
    UiPaginationLinkComponent,
    UiPaginationPreviousComponent,
    UiPaginationNextComponent,
} from '@ui/components/pagination';

/**
 * Compare a manually configured link with navigation driven by the root component's signals.
 */
@Component({
    imports: [
        UiPaginationComponent,
        UiPaginationLinkComponent,
        UiPaginationPreviousComponent,
        UiPaginationNextComponent,
    ],
    template: `
        <ui-pagination
            [total]="total()"
            [defaultPage]="6"
            [siblingCount]="0"
            (pageChange)="lastChange.set($event)"
            [disabled]="disabled()"
        >
            <ui-pagination-previous />
            <ui-pagination-link [page]="2" href="/data?page=2" [disabled]="disabled()">
                Вторая
            </ui-pagination-link>
            <ui-pagination-next />
        </ui-pagination>
    `,
})
class PaginationHost {
    readonly total = signal(100);
    readonly disabled = signal(false);
    readonly lastChange = signal<number | null>(null);
}

/**
 * Return the mounted root and its navigation controls.
 */
async function mountPagination() {
    const fixture = TestBed.createComponent(PaginationHost);
    await fixture.whenStable();
    const pagination = fixture.debugElement
        .query(By.directive(UiPaginationComponent))
        .injector.get(UiPaginationComponent);
    return { fixture, pagination };
}

afterEach(() => {
    TestBed.resetTestingModule();
});

describe('Pagination links and state normalization', () => {
    it('applies defaultPage once and accepts siblingCount=0', async () => {
        const { pagination } = await mountPagination();
        expect(pagination.currentPage()).toBe(6);
        expect(pagination.items()).toEqual([{ type: 'page', value: 6 }]);
    });

    it('reports page changes in standalone mode', async () => {
        const { fixture, pagination } = await mountPagination();
        pagination.goToNext();
        await fixture.whenStable();
        expect(pagination.currentPage()).toBe(7);
        expect(fixture.componentInstance.lastChange()).toBe(7);
    });

    it('clamps the page when the total falls and keeps the new page when the total rises', async () => {
        const { fixture, pagination } = await mountPagination();
        fixture.componentInstance.total.set(20);
        await fixture.whenStable();
        expect(pagination.currentPage()).toBe(2);
        fixture.componentInstance.total.set(100);
        await fixture.whenStable();
        expect(pagination.currentPage()).toBe(2);
    });

    it('handles nonnumeric inputs without producing NaN or invalid arrays', async () => {
        const fixture = TestBed.createComponent(UiPaginationComponent);
        fixture.componentRef.setInput('total', Number.NaN);
        fixture.componentRef.setInput('page', Number.POSITIVE_INFINITY);
        fixture.componentRef.setInput('itemsPerPage', 0);
        fixture.componentRef.setInput('siblingCount', Number.NaN);
        await fixture.whenStable();
        expect(fixture.componentInstance.currentPage()).toBe(1);
        expect(fixture.componentInstance.pageCount()).toBe(1);
        expect(fixture.componentInstance.items()).toEqual([{ type: 'page', value: 1 }]);
    });

    it('updates the page on a regular click and preserves native link behavior on modified clicks', async () => {
        const { fixture, pagination } = await mountPagination();
        const root: HTMLElement = fixture.nativeElement;
        const anchor = root.querySelector('a');
        if (!anchor) throw new Error('Missing link in the pagination fixture.');

        const preventedBeforeNavigation: boolean[] = [];
        /**
         * Capture the component's decision at the app boundary, then cancel navigation because
         * jsdom cannot perform it.
         *
         * @param event Event received by the parent after the link handles it.
         */
        function captureNavigation(event: MouseEvent): void {
            preventedBeforeNavigation.push(event.defaultPrevented);
            event.preventDefault();
        }
        const modified = new MouseEvent('click', {
            ctrlKey: true,
            cancelable: true,
            bubbles: true,
        });
        root.addEventListener('click', captureNavigation);
        try {
            anchor.dispatchEvent(modified);
            await fixture.whenStable();
        } finally {
            root.removeEventListener('click', captureNavigation);
        }
        expect(preventedBeforeNavigation).toEqual([false]);
        expect(anchor.getAttribute('href')).toBe('/data?page=2');
        expect(pagination.currentPage()).toBe(6);
        const click = new MouseEvent('click', { cancelable: true, bubbles: true });
        anchor.dispatchEvent(click);
        await fixture.whenStable();
        expect(click.defaultPrevented).toBe(true);
        expect(pagination.currentPage()).toBe(2);
        expect(anchor.textContent?.trim()).toBe('Вторая');
        expect(anchor.getAttribute('aria-current')).toBe('page');
    });

    it('keeps disabled links out of the tab order with no active destination', async () => {
        const { fixture, pagination } = await mountPagination();
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const anchor = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
        expect(anchor.hasAttribute('href')).toBe(false);
        expect(anchor.tabIndex).toBe(-1);
        const middle = new MouseEvent('auxclick', { button: 1, cancelable: true });
        anchor.dispatchEvent(middle);
        expect(middle.defaultPrevented).toBe(true);
        pagination.setPage(3);
        expect(pagination.currentPage()).toBe(6);
    });

    it('keeps manual Previous and Next controls as links without a numeric model', async () => {
        const fixture = TestBed.createComponent(UiPaginationPreviousComponent);
        fixture.componentRef.setInput('href', '/page/1');
        fixture.componentRef.setInput('text', 'Предыдущая');
        await fixture.whenStable();
        const anchor = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
        expect(anchor.getAttribute('href')).toBe('/page/1');
        expect(anchor.textContent).toContain('Предыдущая');
        expect(anchor.getAttribute('aria-disabled')).toBeNull();
    });
});

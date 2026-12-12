import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiPaginationComponent,
    UiPaginationContentComponent,
    UiPaginationFirstComponent,
    UiPaginationItemComponent,
    UiPaginationLastComponent,
    UiPaginationLinkComponent,
    UiPaginationNextComponent,
    UiPaginationPreviousComponent,
} from '@ui/components/pagination';

/**
 * Mount the public API with Angular host elements between the list and links. Component selectors
 * must preserve the accessible hierarchy.
 */
@Component({
    imports: [
        UiPaginationComponent,
        UiPaginationContentComponent,
        UiPaginationItemComponent,
        UiPaginationLinkComponent,
    ],
    template: `
        <ui-pagination>
            <ui-pagination-content>
                <ui-pagination-item>
                    <ui-pagination-link href="?page=1">1</ui-pagination-link>
                </ui-pagination-item>
                <ui-pagination-item>
                    <ui-pagination-link href="?page=2">2</ui-pagination-link>
                </ui-pagination-item>
            </ui-pagination-content>
        </ui-pagination>
    `,
})
class PaginationAccessibilityHost {}

describe('Pagination accessible structure and names', () => {
    it('exposes each component item as a direct listitem child of the list', async () => {
        const fixture = TestBed.createComponent(PaginationAccessibilityHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const list = root.querySelector<HTMLElement>('ul, [role="list"]');
        if (!list) {
            throw new Error('Missing page list.');
        }

        const items = [...list.children];
        expect(items).toHaveLength(2);
        expect(
            items.every(
                (item) => item.localName === 'li' || item.getAttribute('role') === 'listitem',
            ),
        ).toBe(true);
        expect(list.querySelectorAll('a')).toHaveLength(2);
    });

    it.each([
        { name: 'first page', component: UiPaginationFirstComponent },
        { name: 'previous page', component: UiPaginationPreviousComponent },
        { name: 'next page', component: UiPaginationNextComponent },
        { name: 'last page', component: UiPaginationLastComponent },
    ])(
        'includes the visible label and action context in the accessible name for the $name button',
        async ({ component }) => {
            const fixture = TestBed.createComponent<unknown>(component);
            fixture.componentRef.setInput('text', 'Visible action');
            fixture.componentRef.setInput('ariaLabel', 'Context for screen readers');
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const control = root.querySelector<HTMLButtonElement>('button');
            if (!control) {
                throw new Error('Missing page navigation button.');
            }

            expect(control.getAttribute('aria-label')).toContain('Visible action');
            expect(control.getAttribute('aria-label')).toContain('Context for screen readers');
        },
    );
});

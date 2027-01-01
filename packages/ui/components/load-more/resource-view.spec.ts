import { TestBed } from '@angular/core/testing';
import { injectUiResource, type UiOptionPage, type UiOptionRequest } from '@ui/core/behavior';
import { UiResourceViewComponent } from '@ui/components/load-more';
import { deferred } from '../../../../tests/helpers/deferred';

describe('Resource view pagination', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('offers the next page after an empty page with a valid cursor', async () => {
        const source = TestBed.runInInjectionContext(() =>
            injectUiResource<string>({
                key: 'cities',
                loader: async ({ cursor }) =>
                    cursor === null ? { items: [], next: '' } : { items: ['Lagos'] },
            }),
        );
        const fixture = TestBed.createComponent(UiResourceViewComponent);
        const view: HTMLElement = fixture.nativeElement;
        fixture.componentRef.setInput('resource', source);
        await source.search('la');
        await fixture.whenStable();
        expect(source.hasMore()).toBe(true);
        const button = view.querySelector('button');
        expect(button).toBeTruthy();
        expect(view.querySelector('[role="status"]')).toBeNull();
        button?.click();
        await fixture.whenStable();
        expect(source.items()).toEqual(['Lagos']);
        expect(view.querySelector('button')).toBeNull();
    });

    it('moves keyboard focus to Retry and back to the results after the last page', async () => {
        const loader = vi
            .fn<(request: UiOptionRequest) => Promise<UiOptionPage<string>>>()
            .mockResolvedValueOnce({ items: ['Lagos'], next: 'last' })
            .mockRejectedValueOnce(new Error('Offline'))
            .mockResolvedValueOnce({ items: ['Accra'] });
        const source = TestBed.runInInjectionContext(() =>
            injectUiResource({ key: 'cities', loader }),
        );
        const fixture = TestBed.createComponent(UiResourceViewComponent);
        const view: HTMLElement = fixture.nativeElement;
        fixture.componentRef.setInput('resource', source);
        await source.search('');
        await fixture.whenStable();
        const more = view.querySelector('button');
        more?.focus();
        more?.click();
        await vi.waitFor(() => expect(source.status()).toBe('error'));
        await fixture.whenStable();
        const retry = view.querySelector('button');
        expect(retry?.textContent).toContain('Retry');
        expect(document.activeElement).toBe(retry);

        retry?.click();
        await vi.waitFor(() => expect(source.loading()).toBe(false));
        await fixture.whenStable();
        expect(source.items()).toEqual(['Lagos', 'Accra']);
        expect(view.querySelector('button')).toBeNull();
        expect(view.contains(document.activeElement)).toBe(true);
    });

    it.each([
        { visit: 'none', target: 'the next page action' },
        { visit: 'field', target: 'a field visited during loading' },
        { visit: 'back', target: 'the results after the user returns' },
        { visit: 'replace', target: 'the view after a resource change' },
    ])('keeps focus on $target when a pending page arrives', async ({ visit }) => {
        const page = deferred<UiOptionPage<string>>();
        const source = TestBed.runInInjectionContext(() =>
            injectUiResource<string>({
                key: 'cities',
                loader: async ({ cursor }) =>
                    cursor === null ? { items: ['Lagos'], next: 'second' } : page.promise,
            }),
        );
        const fixture = TestBed.createComponent(UiResourceViewComponent);
        const view: HTMLElement = fixture.nativeElement;
        fixture.componentRef.setInput('resource', source);
        await source.search('');
        await fixture.whenStable();
        const more = view.querySelector('button');
        const field = document.createElement('input');
        view.after(field);
        try {
            more?.focus();
            more?.click();
            await fixture.whenStable();
            expect(view.querySelector('[role="status"]')).toBeTruthy();
            expect(document.activeElement).toBe(view);
            if (visit === 'field' || visit === 'back') {
                field.focus();
                expect(document.activeElement).toBe(field);
            }
            if (visit === 'back') {
                view.focus();
                expect(document.activeElement).toBe(view);
            }
            if (visit === 'replace') {
                const replacement = TestBed.runInInjectionContext(() =>
                    injectUiResource<string>({
                        key: 'towns',
                        loader: async () => ({ items: ['Nice'], next: 'page' }),
                    }),
                );
                await replacement.search('');
                fixture.componentRef.setInput('resource', replacement);
                await fixture.whenStable();
                expect(document.activeElement).toBe(view);
            }
            const userSelection = document.activeElement;

            page.resolve({ items: ['Accra'], next: 'third' });
            await vi.waitFor(() => expect(source.loading()).toBe(false));
            await fixture.whenStable();
            expect(source.items()).toEqual(['Lagos', 'Accra']);
            const target = visit === 'none' ? view.querySelector('button') : userSelection;
            expect(document.activeElement).toBe(target);
        } finally {
            field.remove();
        }
    });

    it('announces the empty state only when the server has no further cursor', async () => {
        const source = TestBed.runInInjectionContext(() =>
            injectUiResource({ key: 'cities', loader: async () => ({ items: [] }) }),
        );
        const fixture = TestBed.createComponent(UiResourceViewComponent);
        const view: HTMLElement = fixture.nativeElement;
        fixture.componentRef.setInput('resource', source);
        fixture.componentRef.setInput('emptyText', 'No cities');
        await source.search('la');
        await fixture.whenStable();
        expect(view.querySelector('[role="status"]')?.textContent).toContain('No cities');
        expect(view.querySelector('button')).toBeNull();
    });
});

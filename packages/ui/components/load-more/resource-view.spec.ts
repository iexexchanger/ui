import { TestBed } from '@angular/core/testing';
import { injectUiResource } from '@ui/core/behavior';
import { UiResourceViewComponent } from '@ui/components/load-more';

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

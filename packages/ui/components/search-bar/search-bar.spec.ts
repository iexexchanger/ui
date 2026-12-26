import { TestBed } from '@angular/core/testing';
import { UiSearchBarComponent } from '@ui/components/search-bar';

describe('Search Bar privacy', () => {
    it('forgets discarded entries when history shrinks or is turned off', async () => {
        const fixture = TestBed.createComponent(UiSearchBarComponent);
        fixture.componentRef.setInput('historyLimit', 3);
        fixture.componentRef.setInput('suggestions', ['Public']);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const editor = root.querySelector('input');
        if (!editor) throw new Error('Missing search input.');
        for (const term of ['First', 'Second', 'Third']) {
            editor.value = term;
            editor.dispatchEvent(new Event('input'));
            editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
            await fixture.whenStable();
        }
        /**
         * Read only the options visible to a native search field.
         */
        const options = (): string[] =>
            Array.from(root.querySelectorAll('option'), (option) => option.value);
        expect(options()).toEqual(['Third', 'Second', 'First', 'Public']);
        fixture.componentRef.setInput('historyLimit', 1);
        await fixture.whenStable();
        fixture.componentRef.setInput('historyLimit', 3);
        await fixture.whenStable();
        expect(options()).toEqual(['Third', 'Public']);
        fixture.componentRef.setInput('historyLimit', 0);
        await fixture.whenStable();
        expect(root.querySelectorAll('button')).toHaveLength(1);
        fixture.componentRef.setInput('historyLimit', 3);
        await fixture.whenStable();
        expect(options()).toEqual(['Public']);
    });
});

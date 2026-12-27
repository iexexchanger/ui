import { TestBed } from '@angular/core/testing';
import { UiSelectComponent } from '@ui/components/select';

/**
 * Limit normalization of full metadata without mocking the virtual DOM. Search results and keyboard
 * navigation should agree on every query.
 */
describe('Select label cache and shared virtual search results', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('skips disabled virtual options without rescanning the list on each arrow', async () => {
        const options = Array.from({ length: 2_000 }, (_, index) => ({
            value: String(index),
            label: `Row ${index}`,
            disabled: index % 2 === 1,
        }));
        const fixture = TestBed.createComponent(UiSelectComponent);
        fixture.componentRef.setInput('virtualScroll', true);
        fixture.componentRef.setInput('items', options);
        await fixture.whenStable();
        const select = fixture.componentInstance;
        select.openMenu();
        await fixture.whenStable();
        select.onContentKeydown(new KeyboardEvent('keydown', { key: 'End' }));
        await fixture.whenStable();
        expect(select.getHighlightedItemId()).toBe(select.getVirtualOptions()[1_998]?.id);

        // Only count scans of the enabled rows during navigation. DOM and framework lists
        // may also use findIndex while the control is rendering.
        const scans = vi.spyOn(Array.prototype, 'findIndex');
        select.onContentKeydown(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
        const fullScans = scans.mock.contexts.filter(
            (rows: unknown) => Array.isArray(rows) && rows.length === options.length / 2,
        );
        scans.mockRestore();
        await fixture.whenStable();
        expect(select.getHighlightedItemId()).toBe(select.getVirtualOptions()[1_996]?.id);
        expect(fullScans.length).toBe(0);
    });

    it('normalizes labels once per data change and reuses them across queries', async () => {
        const count = 1000;
        const options = Array.from({ length: count }, (_, index) => ({
            value: String(index),
            label: `AUDIT label ${index}`,
        }));
        const fixture = TestBed.createComponent(UiSelectComponent);
        fixture.componentRef.setInput('virtualScroll', true);
        fixture.componentRef.setInput('items', options);
        await fixture.whenStable();
        const select = fixture.componentInstance;
        select.openMenu();
        const original = String.prototype.toLocaleLowerCase;
        let normalizations = 0;
        vi.spyOn(String.prototype, 'toLocaleLowerCase').mockImplementation(function (
            this: string,
            ...args: Parameters<typeof original>
        ): string {
            if (String(this).startsWith('AUDIT label ')) normalizations++;
            return original.apply(this, args);
        });
        select.setSearchQuery('999');
        expect(select.getVirtualOptions().map((option) => option.value)).toEqual(['999']);
        expect(select.hasVisibleItems()).toBe(true);
        expect(select.getHighlightedItemId()).toBe(select.getVirtualOptions()[0]?.id);
        await fixture.whenStable();
        expect(normalizations).toBeLessThanOrEqual(count);
        normalizations = 0;
        select.setSearchQuery('998');
        expect(select.getVirtualOptions().map((option) => option.value)).toEqual(['998']);
        expect(select.hasVisibleItems()).toBe(true);
        await fixture.whenStable();
        expect(normalizations).toBe(0);
        fixture.componentRef.setInput(
            'items',
            options.map((option) =>
                option.value === '998' ? { ...option, label: 'Обновлённая подпись' } : option,
            ),
        );
        await fixture.whenStable();
        select.setSearchQuery('Обновлённая');
        expect(select.getVirtualOptions().map((option) => option.value)).toEqual(['998']);
        expect(select.hasVisibleItems()).toBe(true);
        expect(normalizations).toBeLessThanOrEqual(count);
    });
});

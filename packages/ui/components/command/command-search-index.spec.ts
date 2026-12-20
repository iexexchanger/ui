import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiCommandComponent, UiCommandInputComponent, UiCommandItemComponent, UiCommandListComponent } from '@ui/components/command';
import { UiComboboxComponent, UiComboboxContentComponent, UiComboboxInputComponent, UiComboboxItemComponent, UiComboboxListComponent } from '@ui/components/combobox';

/**
 * Measure search cost through public registrations. Editing a keyword must invalidate the index,
 * but changing the query should reuse it.
 */
describe('Built-in search index', () => {
    for (const family of ['command', 'combobox'] as const) {
        it(family + ' reads keywords only once across queries', async () => {
            const fixture = family === 'command'
                ? TestBed.createComponent(UiCommandComponent)
                : TestBed.createComponent(UiComboboxComponent);
            await fixture.whenStable();
            const root = fixture.componentInstance;
            const alias = signal('Милан');
            const keywords = vi.fn(() => [alias()]);
            const item = {
                id: 'italy',
                element: document.createElement('div'),
                value: () => 'IT',
                label: () => 'Италия',
                disabled: () => false,
                groupId: null,
                getGroupId: () => null,
                scrollIntoView: vi.fn(),
                focus: vi.fn(),
                select: vi.fn(),
                keywords,
            };
            root.registerItem(item);
            root.setSearchValue('ми');
            await fixture.whenStable();
            expect(root.isItemVisible(item.id)).toBe(true);
            keywords.mockClear();
            for (const query of ['МИЛ', 'МиЛа', '  МИЛАН  ']) {
                root.setSearchValue(query);
                await fixture.whenStable();
                expect(root.isItemVisible(item.id)).toBe(true);
            }
            expect(keywords).not.toHaveBeenCalled();
            alias.set('Рим');
            await fixture.whenStable();
            expect(root.isItemVisible(item.id)).toBe(false);
            root.setSearchValue('рим');
            await fixture.whenStable();
            expect(root.isItemVisible(item.id)).toBe(true);
        });
    }
});

/**
 * Send native key events and reorder the DOM in the same JavaScript turn. Items register in A, B, C
 * order and end up in B, A, C order.
 */
@Component({
    imports: [
        UiCommandComponent, UiCommandInputComponent, UiCommandItemComponent, UiCommandListComponent,
        UiComboboxComponent, UiComboboxContentComponent, UiComboboxInputComponent, UiComboboxItemComponent, UiComboboxListComponent,
    ],
    template: `
        @if (family() === 'command') {
            <ui-command>
                <ui-command-input />
                <ui-command-list>
                    @for (value of options; track value) {
                        <ui-command-item [value]="value">{{ value }}</ui-command-item>
                    }
                </ui-command-list>
            </ui-command>
        } @else {
            <ui-combobox autoHighlight>
                <ui-combobox-input />
                <ui-combobox-content>
                    <ui-combobox-list>
                        @for (value of options; track value) {
                            <ui-combobox-item [value]="value" [label]="value">{{ value }}</ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        }
    `,
})
class SearchOrderHost {
    readonly family = signal<'command' | 'combobox'>('command');
    readonly options = ['A', 'B', 'C'];
}

describe('Navigation order in a stable tree', () => {
    it.each(['command', 'combobox'] as const)('%s traverses the list once for 30 arrow key presses and detects a synchronous reorder', async (family) => {
        const fixture = TestBed.createComponent(SearchOrderHost);
        fixture.componentInstance.family.set(family);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const input = host.querySelector('input');
        if (!input) throw new Error('Missing search field.');
        input.focus();
        await fixture.whenStable();
        const list = document.getElementById(input.getAttribute('aria-controls') ?? '');
        const second = list?.children.item(1);
        if (!list || !second) throw new Error('Missing option list.');
        const query = vi.spyOn(list, 'querySelectorAll');
        try {
            for (let step = 0; step < 30; step++) {
                input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
            }
            await fixture.whenStable();
            expect(query.mock.calls.filter(([selector]) => selector === '*').length).toBeLessThanOrEqual(1);
            expect(document.getElementById(input.getAttribute('aria-activedescendant') ?? '')?.textContent).toContain('A');
            list.prepend(second);
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
            await fixture.whenStable();
            expect(document.getElementById(input.getAttribute('aria-activedescendant') ?? '')?.textContent).toContain('B');
            list.insertBefore(second, list.lastElementChild);
        } finally {
            query.mockRestore();
        }
    });
});

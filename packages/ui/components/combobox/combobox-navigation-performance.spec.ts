import { Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
} from '@ui/components/combobox';

/**
 * Render a large list in a portal and reorder tracked nodes. Metadata follows values while
 * registrations remain stable.
 */
@Component({
    imports: [UiComboboxComponent, UiComboboxContentComponent, UiComboboxInputComponent, UiComboboxItemComponent, UiComboboxListComponent],
    template: `
        <ui-combobox [items]="options()" [autoHighlight]="automatic()">
            <ui-combobox-input aria-label="Навигация" />
            <ui-combobox-content>
                <ui-combobox-list>
                    @for (value of values(); track value) {
                        <ui-combobox-item [value]="value" [label]="value" [disabled]="value === disabled()">{{ value }}</ui-combobox-item>
                    }
                </ui-combobox-list>
            </ui-combobox-content>
        </ui-combobox>
    `,
})
class ComboboxNavigationHost {
    readonly values = signal(Array.from({ length: 1000 }, (_, index) => `Пункт ${index}`));
    readonly disabled = signal<string | null>(null);
    readonly automatic = signal(false);

    readonly options = computed(() => this.values().map((value) => ({ value, label: value })));
}

/**
 * Exercise the public root without a standard panel or list.
 */
@Component({ imports: [UiComboboxComponent], template: '<ui-combobox />' })
class CustomComboboxNavigationHost {}

/**
 * Create a custom registration with an observable highlight ID.
 *
 * @param id Option ID and value.
 * @param element Node in a custom list.
 * @returns Manual registration compatible with the public contract.
 */
function customComboboxItem(id: string, element: HTMLElement): Parameters<UiComboboxComponent['registerItem']>[0] {
    return {
        id,
        element,
        value: () => id,
        label: () => id,
        keywords: () => [],
        disabled: () => false,
        getGroupId: () => null,
        scrollIntoView: () => undefined,
        focus: () => undefined,
    };
}

describe('Linear-time Combobox navigation snapshot', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('releases the list observer between opens and reads the new order on return', async () => {
        const fixture = TestBed.createComponent(ComboboxNavigationHost);
        fixture.componentInstance.values.set(['first', 'second']);
        await fixture.whenStable();
        const combo = fixture.debugElement
            .query(By.directive(UiComboboxComponent))
            .injector.get(UiComboboxComponent);
        const observed = vi.spyOn(MutationObserver.prototype, 'observe');
        const disconnected = vi.spyOn(MutationObserver.prototype, 'disconnect');

        try {
            for (const action of ['dismiss', 'model', 'destroy']) {
                observed.mockClear();
                disconnected.mockClear();
                combo.openCombobox();
                await fixture.whenStable();
                combo.highlightFirstItem();
                await fixture.whenStable();

                const list = document.querySelector('ui-combobox-list');
                const first = list?.querySelector('[role="option"]');
                expect(first?.textContent?.trim()).toBe(action === 'dismiss' ? 'first' : 'second');
                expect(combo.isItemHighlighted(first?.id ?? '')).toBe(true);
                const index = observed.mock.calls.findIndex(([target]) => target === list);
                expect(index).toBeGreaterThanOrEqual(0);
                const observer = observed.mock.contexts[index];
                expect(disconnected.mock.contexts).not.toContain(observer);

                if (action === 'destroy') {
                    fixture.destroy();
                } else {
                    if (action === 'dismiss') {
                        combo.closeCombobox();
                    } else {
                        combo.open.set(false);
                    }
                    await fixture.whenStable();
                }
                expect(disconnected.mock.contexts).toContain(observer);
                if (action === 'dismiss') {
                    fixture.componentInstance.values.set(['second', 'first']);
                    await fixture.whenStable();
                }
            }
        } finally {
            observed.mockRestore();
            disconnected.mockRestore();
        }
    });

    it('automatically highlights the first matching DOM option after reordering tracked items', async () => {
        const fixture = TestBed.createComponent(ComboboxNavigationHost);
        fixture.componentInstance.values.set(['current', 'alpha first', 'alpha last']);
        fixture.componentInstance.automatic.set(true);
        await fixture.whenStable();
        const input: HTMLInputElement | null = fixture.nativeElement.querySelector('input');
        if (!input) {
            throw new Error('Expected an input in Combobox.');
        }
        input.focus();
        await fixture.whenStable();
        fixture.componentInstance.values.set(['alpha last', 'alpha first', 'current']);
        await fixture.whenStable();

        input.value = 'alpha';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();

        const activeId = input.getAttribute('aria-activedescendant');
        expect(document.getElementById(activeId ?? '')?.textContent).toContain('alpha last');
    });

    it('avoids pairwise DOM position comparisons across 1,000 standard items on ArrowDown', async () => {
        const fixture = TestBed.createComponent(ComboboxNavigationHost);
        await fixture.whenStable();
        const combo = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        combo.openCombobox();
        await fixture.whenStable();
        const input: HTMLInputElement | null = fixture.nativeElement.querySelector('input');
        if (!input) {
            throw new Error('Expected an input in Combobox.');
        }
        let comparisons = 0;
        const originalCompare = Node.prototype.compareDocumentPosition;
        /**
         * Count operations without retaining large DOM arguments in the spy.
         */
        Node.prototype.compareDocumentPosition = function (this: Node, other: Node): number {
            comparisons += 1;
            return originalCompare.call(this, other);
        };
        try {
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
            await fixture.whenStable();
            const activeId = input.getAttribute('aria-activedescendant');
            expect(activeId).toBeTruthy();
            expect(document.getElementById(activeId ?? '')?.textContent).toContain('Пункт 0');
            expect(comparisons).toBe(0);
        } finally {
            Node.prototype.compareDocumentPosition = originalCompare;
        }
    });

    it('respects DOM order, disabled state, and active filters after reordering', async () => {
        const fixture = TestBed.createComponent(ComboboxNavigationHost);
        fixture.componentInstance.values.set(['alpha first', 'beta', 'alpha last']);
        await fixture.whenStable();
        const combo = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        combo.openCombobox();
        await fixture.whenStable();
        fixture.componentInstance.values.set(['alpha last', 'beta', 'alpha first']);
        fixture.componentInstance.disabled.set('beta');
        combo.setSearchValue('alpha');
        await fixture.whenStable();
        combo.highlightFirstItem();
        await fixture.whenStable();
        const options = document.querySelectorAll('[role="option"]');
        expect(combo.isItemHighlighted(options[0]?.id ?? '')).toBe(true);
        combo.moveHighlighted(1, { focus: false });
        await fixture.whenStable();
        expect(combo.isItemHighlighted(options[options.length - 1]?.id ?? '')).toBe(true);
    });

    it('enters from the arrow direction and keeps focus in the input', async () => {
        const fixture = TestBed.createComponent(ComboboxNavigationHost);
        fixture.componentInstance.values.set(['first', 'blocked', 'last']);
        fixture.componentInstance.disabled.set('blocked');
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = root.querySelector('input');
        if (!input) {
            throw new Error('Expected a searchable Combobox input.');
        }
        const combo = fixture.debugElement
            .query(By.directive(UiComboboxComponent))
            .injector.get(UiComboboxComponent);
        combo.openCombobox();
        await fixture.whenStable();
        input.focus();
        await fixture.whenStable();
        expect(input.getAttribute('aria-activedescendant')).toBeNull();
        for (const [key, value] of [
            ['ArrowUp', 'last'],
            ['ArrowDown', 'first'],
            ['ArrowDown', 'last'],
            ['ArrowUp', 'first'],
        ]) {
            input.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
            );
            await fixture.whenStable();
            const activeId = input.getAttribute('aria-activedescendant');
            expect(document.getElementById(activeId ?? '')?.textContent?.trim()).toBe(value);
            expect(document.activeElement).toBe(input);
            expect(input.value).toBe('');
        }
    });

    it('changes highlight between visible options without rereading neighboring IDs', async () => {
        const fixture = TestBed.createComponent(UiComboboxComponent);
        await fixture.whenStable();
        const combo = fixture.componentInstance;
        let idReads = 0;
        for (let index = 0; index < 128; index += 1) {
            const id = String(index);
            combo.registerItem({
                ...customComboboxItem(id, document.createElement('button')),
                /**
                 * Count every read of the public registration key.
                 */
                get id(): string {
                    idReads += 1;
                    return id;
                },
            });
        }
        combo.openCombobox();
        await fixture.whenStable();
        expect(combo.isItemVisible('127')).toBe(true);
        idReads = 0;
        for (const id of ['127', '126', '127', '126']) {
            combo.setHighlightedItem(id);
            expect(combo.isItemHighlighted(id)).toBe(true);
        }
        await fixture.whenStable();
        expect(idReads).toBeLessThanOrEqual(4);
    });

    it('preserves DOM order within a shared tree and registration order for disconnected nodes without a list', async () => {
        const fixture = TestBed.createComponent(CustomComboboxNavigationHost);
        await fixture.whenStable();
        const combo = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const detached = document.createElement('div');
        const first = document.createElement('button');
        const second = document.createElement('button');
        detached.append(second, first);
        combo.registerItem(customComboboxItem('first', first));
        combo.registerItem(customComboboxItem('second', second));
        await fixture.whenStable();
        combo.highlightFirstItem();
        await fixture.whenStable();
        expect(combo.isItemHighlighted('second')).toBe(true);
        combo.unregisterItem('first');
        combo.unregisterItem('second');
        combo.registerItem(customComboboxItem('first', document.createElement('button')));
        combo.registerItem(customComboboxItem('second', document.createElement('button')));
        await fixture.whenStable();
        combo.highlightFirstItem();
        await fixture.whenStable();
        expect(combo.isItemHighlighted('first')).toBe(true);
    });
});

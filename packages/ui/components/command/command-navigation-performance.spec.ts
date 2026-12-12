import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandItemComponent,
    UiCommandListComponent,
} from '@ui/components/command';

/**
 * Measure navigation work and item order with stable track keys. An empty query and one disabled
 * item isolate navigation from filtering.
 */
@Component({
    imports: [UiCommandComponent, UiCommandInputComponent, UiCommandItemComponent, UiCommandListComponent],
    template: `
        <ui-command>
            <ui-command-input />
            <ui-command-list>
                @for (value of values(); track value) {
                    <ui-command-item [value]="value" [disabled]="value === disabled()">{{ value }}</ui-command-item>
                }
            </ui-command-list>
        </ui-command>
    `,
})
class CommandNavigationHost {
    readonly values = signal(Array.from({ length: 1000 }, (_, index) => `Пункт ${index}`));
    readonly disabled = signal<string | null>(null);
}

/**
 * Register items through the public API without a standard list. Items in the same detached subtree
 * should follow DOM order.
 */
@Component({ imports: [UiCommandComponent], template: '<ui-command />' })
class CustomCommandNavigationHost {}

/**
 * Create a minimal item for testing the fallback to DOM order.
 *
 * @param id Stable registration ID.
 * @param element Element in the custom list.
 * @returns An item implementing the full public registerItem contract.
 */
function customCommandItem(id: string, element: HTMLElement): Parameters<UiCommandComponent['registerItem']>[0] {
    return { id, element, value: () => id, keywords: () => [], disabled: () => false, groupId: null, select: () => {} };
}

describe('Command linear-time navigation snapshot', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('highlights the first item in DOM order after filtering out the active item, regardless of registration order', async () => {
        const fixture = TestBed.createComponent(CommandNavigationHost);
        fixture.componentInstance.values.set(['current', 'alpha first', 'alpha last']);
        await fixture.whenStable();
        fixture.componentInstance.values.set(['alpha last', 'alpha first', 'current']);
        await fixture.whenStable();
        const input: HTMLInputElement | null = fixture.nativeElement.querySelector('input');
        if (!input) {
            throw new Error('Expected a search field in Command.');
        }

        input.value = 'alpha';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();

        const activeId = input.getAttribute('aria-activedescendant');
        expect(document.getElementById(activeId ?? '')?.textContent).toContain('alpha last');
    });

    it.each(['Home', 'End', 'ArrowDown', 'ArrowUp'])(
        '%s avoids pairwise DOM position comparisons for 1,000 standard items',
        async (key) => {
            const fixture = TestBed.createComponent(CommandNavigationHost);
            await fixture.whenStable();
            const input: HTMLInputElement | null = fixture.nativeElement.querySelector('input');
            if (!input) {
                throw new Error('Expected a search field in Command.');
            }
            let comparisons = 0;
            const originalCompare = Node.prototype.compareDocumentPosition;
            /**
             * Count operations without retaining large DOM arguments in spy history.
             */
            Node.prototype.compareDocumentPosition = function (this: Node, other: Node): number {
                comparisons += 1;
                return originalCompare.call(this, other);
            };
            try {
                input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
                await fixture.whenStable();
                const activeId = input.getAttribute('aria-activedescendant');
                expect(activeId).toBeTruthy();
                expect(document.getElementById(activeId ?? '')?.textContent).toContain(
                    key === 'End' || key === 'ArrowUp' ? 'Пункт 999' : key === 'ArrowDown' ? 'Пункт 1' : 'Пункт 0',
                );
                expect(comparisons).toBe(0);
            } finally {
                Node.prototype.compareDocumentPosition = originalCompare;
            }
        },
    );

    it('respects DOM order, disabled items, and the current filter after reordering', async () => {
        const fixture = TestBed.createComponent(CommandNavigationHost);
        fixture.componentInstance.values.set(['alpha first', 'beta', 'alpha last']);
        await fixture.whenStable();
        fixture.componentInstance.values.set(['alpha last', 'beta', 'alpha first']);
        fixture.componentInstance.disabled.set('beta');
        await fixture.whenStable();
        const command = fixture.debugElement.query(By.directive(UiCommandComponent)).injector.get(UiCommandComponent);
        command.setSearchValue('alpha');
        await fixture.whenStable();
        command.onInputKeydown(new KeyboardEvent('keydown', { key: 'Home', cancelable: true }));
        await fixture.whenStable();
        const firstId = document.querySelector('ui-command-item')?.id ?? '';
        expect(command.isItemHighlighted(firstId)).toBe(true);
        command.onInputKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
        await fixture.whenStable();
        const input: HTMLInputElement | null = fixture.nativeElement.querySelector('input');
        expect(document.getElementById(input?.getAttribute('aria-activedescendant') ?? '')?.textContent).toContain('alpha first');
    });

    it('preserves detached subtree order and registration order across unrelated items without a standard list', async () => {
        const fixture = TestBed.createComponent(CustomCommandNavigationHost);
        await fixture.whenStable();
        const command = fixture.debugElement.query(By.directive(UiCommandComponent)).injector.get(UiCommandComponent);
        const detached = document.createElement('div');
        const first = document.createElement('button');
        const second = document.createElement('button');
        detached.append(second, first);
        command.registerItem(customCommandItem('first', first));
        command.registerItem(customCommandItem('second', second));
        await fixture.whenStable();
        command.onInputKeydown(new KeyboardEvent('keydown', { key: 'Home', cancelable: true }));
        await fixture.whenStable();
        expect(command.isItemHighlighted('second')).toBe(true);
        command.unregisterItem('first');
        command.unregisterItem('second');
        command.registerItem(customCommandItem('first', document.createElement('button')));
        command.registerItem(customCommandItem('second', document.createElement('button')));
        await fixture.whenStable();
        command.onInputKeydown(new KeyboardEvent('keydown', { key: 'Home', cancelable: true }));
        await fixture.whenStable();
        expect(command.isItemHighlighted('first')).toBe(true);
    });
});

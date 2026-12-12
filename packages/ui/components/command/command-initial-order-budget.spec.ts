import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandItemComponent,
    UiCommandListComponent,
} from '@ui/components/command';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
} from '@ui/components/combobox';

/**
 * Mount 1,000 items with automatic initial highlighting. Both fixtures count DOM operations while
 * exercising the Angular lifecycle, deferred registration, and the Combobox portal.
 */
@Component({
    imports: [
        UiCommandComponent,
        UiCommandInputComponent,
        UiCommandItemComponent,
        UiCommandListComponent,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
    ],
    template: `
        @if (kind() === 'command') {
            <ui-command>
                <ui-command-input />
                <ui-command-list>
                    @for (item of items; track item) {
                        <ui-command-item [value]="item">{{ item }}</ui-command-item>
                    }
                </ui-command-list>
            </ui-command>
        } @else {
            <ui-combobox autoHighlight>
                <ui-combobox-input aria-label="Большой список" />
                <ui-combobox-content>
                    <ui-combobox-list>
                        @for (item of items; track item) {
                            <ui-combobox-item [value]="item" [label]="item">
                                {{ item }}
                            </ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        }
    `,
})
class InitialOrderBudgetHost {
    readonly kind = signal<'command' | 'combobox'>('command');
    readonly items = Array.from({ length: 1000 }, (_, index) => `item-${index}`);
}

describe('Initial highlight cost in Command and Combobox', () => {
    it.each(['command', 'combobox'] as const)(
        '%s avoids rescanning the mounted DOM at each of 1,000 item registrations',
        async (kind) => {
            const descriptor = Object.getOwnPropertyDescriptor(
                Element.prototype,
                'querySelectorAll',
            );
            if (!descriptor) {
                throw new Error('Element querySelectorAll is unavailable in this environment.');
            }
            const nativeQuery = Element.prototype.querySelectorAll;
            const nativeCompare = Node.prototype.compareDocumentPosition;
            let snapshotCount = 0;
            let visitedNodes = 0;
            let comparisons = 0;
            Object.defineProperty(Element.prototype, 'querySelectorAll', {
                ...descriptor,
                /**
                 * Count nodes visited in the standard list without recording spy history. Leave
                 * other DOM queries and their results intact.
                 */
                value: function queryWithBudget(
                    this: Element,
                    selector: string,
                ): NodeListOf<Element> {
                    const result = nativeQuery.call(this, selector);
                    const slot = this.getAttribute('data-slot');
                    if (selector === '*' && (slot === 'command-list' || slot === 'combobox-list')) {
                        snapshotCount += 1;
                        visitedNodes += result.length;
                    }
                    return result;
                },
            });
            /**
             * Count order comparisons while the list is temporarily unavailable.
             */
            Node.prototype.compareDocumentPosition = function (this: Node, other: Node): number {
                comparisons += 1;
                return nativeCompare.call(this, other);
            };
            try {
                const fixture = TestBed.createComponent(InitialOrderBudgetHost);
                fixture.componentInstance.kind.set(kind);
                await fixture.whenStable();
                const input: HTMLInputElement | null = fixture.nativeElement.querySelector('input');
                if (!input) {
                    throw new Error('Expected an accessible input in the fixture.');
                }
                if (kind === 'combobox') {
                    input.focus();
                    await fixture.whenStable();
                }

                expect(
                    document.getElementById(input.getAttribute('aria-activedescendant') ?? '')
                        ?.textContent,
                ).toContain('item-0');
                expect(snapshotCount).toBeLessThanOrEqual(8);
                expect(visitedNodes).toBeLessThanOrEqual(1000 * 32);
                expect(comparisons).toBeLessThanOrEqual(1000 * 4 + 32);
            } finally {
                TestBed.resetTestingModule();
                Object.defineProperty(Element.prototype, 'querySelectorAll', descriptor);
                Node.prototype.compareDocumentPosition = nativeCompare;
            }
        },
    );
});

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
} from '@ui/components/select';

/**
 * Check the accessible list name without requiring a user-supplied ID. Render a second Select to
 * catch fallback ID collisions.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
    ],
    template: `
        <ui-select>
            <ui-select-trigger [id]="triggerId()" aria-label="Валюта">USD</ui-select-trigger>
            <ui-select-content><ui-select-item value="usd">USD</ui-select-item></ui-select-content>
        </ui-select>
        <ui-select><ui-select-trigger aria-label="Страна">Страна</ui-select-trigger></ui-select>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class SelectAccessibleNameHost {
    readonly triggerId = signal<string | null>(null);
}

/**
 * Find a required DOM element or report a clear error.
 *
 * @param root Search scope.
 * @param selector Selector for the expected node.
 * @returns The matching HTML element.
 */
function requiredElement<T extends HTMLElement>(root: ParentNode, selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) {
        throw new Error(`No Select element matches ${selector}.`);
    }
    return element;
}

describe('Select accessible list name', () => {
    it('links the list to a button with aria-label through a unique fallback ID', async () => {
        const fixture = TestBed.createComponent(SelectAccessibleNameHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const buttons = host.querySelectorAll<HTMLButtonElement>('ui-select-trigger button');
        const trigger = requiredElement<HTMLButtonElement>(host, 'ui-select-trigger button');
        expect(trigger.id).not.toBe('');
        expect(buttons[1]?.id).not.toBe(trigger.id);

        trigger.click();
        await fixture.whenStable();
        const list = requiredElement<HTMLElement>(document, '[role="listbox"]');
        expect(list.getAttribute('aria-labelledby')).toBe(trigger.id);
        expect(document.getElementById(trigger.id)?.getAttribute('aria-label')).toBe('Валюта');
    });

    it('preserves an explicit ID and updates the ARIA association when it changes or clears', async () => {
        const fixture = TestBed.createComponent(SelectAccessibleNameHost);
        fixture.componentInstance.triggerId.set('currency-picker');
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const trigger = requiredElement<HTMLButtonElement>(host, 'ui-select-trigger button');
        trigger.click();
        await fixture.whenStable();
        const list = requiredElement<HTMLElement>(document, '[role="listbox"]');
        expect(list.getAttribute('aria-labelledby')).toBe('currency-picker');

        fixture.componentInstance.triggerId.set('renamed-currency');
        await fixture.whenStable();
        expect(list.getAttribute('aria-labelledby')).toBe('renamed-currency');

        fixture.componentInstance.triggerId.set(null);
        await fixture.whenStable();
        expect(trigger.id).not.toBe('');
        expect(list.getAttribute('aria-labelledby')).toBe(trigger.id);
    });
});

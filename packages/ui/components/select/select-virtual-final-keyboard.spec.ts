import {
    mockVirtualScrollHeight,
    mockVirtualScrollRects,
    settleVirtualScrollLayout,
} from '../../../../tests/helpers/virtual-scroll-layout';
import { Component, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectOption, UiSelectValue } from '@ui/components/select';

/**
 * Replace data and mount the open Select panel independently. Require explicit search focus so it
 * cannot mask a loss of viewport focus.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <ui-select
            virtualScroll
            searchable
            [items]="options()"
            [(value)]="value"
            (valueChangeDetails)="changes.update(increment)"
        >
            <ui-select-trigger aria-label="Изменяемые данные">Выбрать</ui-select-trigger>
            @if (withContent()) {
                <ui-select-content [alignItemWithTrigger]="false" [searchAutoFocus]="false" />
            }
        </ui-select>
    `,
})
class FinalVirtualKeyboardHost {
    readonly withContent = signal(true);
    readonly options = signal<readonly UiSelectOption[]>(
        Array.from({ length: 5000 }, (_, index) => ({
            value: String(index),
            label: `Вариант ${index}`,
        })),
    );
    readonly value = signal<UiSelectValue>(null);
    readonly changes = signal(0);

    /**
     * Count explicit user requests only, excluding data updates.
     *
     * @param count Number of previous value change requests.
     * @returns The count after the new request.
     */
    increment(count: number): number {
        return count + 1;
    }
}

/**
 * Find a required element in the document, including the portal.
 *
 * @param selector Selector for the public element under test.
 * @returns The mounted HTML element.
 */
function finalElement<T extends HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`No Select element matches ${selector}.`);
    return element;
}

/**
 * Send a key to the stable element that currently owns focus.
 *
 * @param element Listbox or search field.
 * @param key Key to press.
 */
function finalKey(element: HTMLElement, key: string): void {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

/**
 * Wait for the CDK frame, visibility confirmation, and the resulting zoneless render.
 *
 * @param fixture Fixture after the consumer updates Select.
 */
async function finalStable(fixture: ComponentFixture<FinalVirtualKeyboardHost>): Promise<void> {
    await settleVirtualScrollLayout(fixture);
}

/**
 * Verify that the active row exists and the control keeps DOM focus.
 *
 * @param owner Focusable listbox or search input.
 * @param label Expected label of the active option.
 */
function finalActive(owner: HTMLElement, label: string): void {
    const id = owner.getAttribute('aria-activedescendant');
    expect(id).toBeTruthy();
    expect(id ? document.getElementById(id)?.textContent?.trim() : null).toBe(label);
    expect(document.activeElement).toBe(owner);
}

describe('Virtual Select data updates', () => {
    beforeEach(() => {
        mockVirtualScrollHeight();
        mockVirtualScrollRects();
        const height = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')?.get;
        // jsdom has no layout, and the shared setup supplies a no-op scrollTo. Mock only these
        // browser APIs so CDK still calculates the range and creates views.
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
            this: HTMLElement,
        ): number {
            if (this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT') return 320;
            const result: unknown = height?.call(this);
            return typeof result === 'number' ? result : 0;
        });
        vi.spyOn(HTMLElement.prototype, 'scrollTo').mockImplementation(function (
            this: HTMLElement,
            options?: ScrollToOptions | number,
            y?: number,
        ): void {
            const top =
                typeof options === 'number'
                    ? (y ?? this.scrollTop)
                    : (options?.top ?? this.scrollTop);
            if (top !== this.scrollTop) {
                this.scrollTop = top;
                queueMicrotask(() => this.isConnected && this.dispatchEvent(new Event('scroll')));
            }
        });
    });
    afterEach(() => vi.restoreAllMocks());

    it('clears the trigger reference when the open virtual panel is removed', async () => {
        const fixture = TestBed.createComponent(FinalVirtualKeyboardHost);
        const host = fixture.componentInstance;
        host.options.update((options) => options.slice(0, 3));
        await fixture.whenStable();
        const trigger = finalElement('ui-select-trigger button');
        trigger.click();
        await finalStable(fixture);
        const list = finalElement('[role="listbox"]');
        expect(trigger.getAttribute('aria-controls')).toBe(list.id);

        host.withContent.set(false);
        await fixture.whenStable();
        expect(list.isConnected).toBe(false);
        expect(trigger.hasAttribute('aria-controls')).toBe(false);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(host.value()).toBeNull();

        host.withContent.set(true);
        await finalStable(fixture);
        finalKey(trigger, 'ArrowDown');
        await finalStable(fixture);
        expect(trigger.getAttribute('aria-controls')).toBe(finalElement('[role="listbox"]').id);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
    });

    it('rejects late selection of removed, hidden, or disabled options', async () => {
        const fixture = TestBed.createComponent(FinalVirtualKeyboardHost);
        const host = fixture.componentInstance;
        host.options.update((options) => options.slice(0, 4));
        await fixture.whenStable();
        finalElement('ui-select-trigger button').click();
        await fixture.whenStable();
        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        host.options.set([
            { value: '1', label: 'Прочее' },
            { value: '2', label: 'Вариант 2', disabled: true },
            { value: '3', label: 'Вариант 3' },
        ]);
        select.setSearchQuery('Вариант ');
        await fixture.whenStable();
        for (const value of ['0', '1', '2']) {
            select.selectValue(value, new Event('click'));
            await fixture.whenStable();
            expect(host.value()).toBeNull();
            expect(host.changes()).toBe(0);
            expect(select.isOpen()).toBe(true);
        }
        select.selectValue('3', new Event('click'));
        await fixture.whenStable();
        expect(host.value()).toBe('3');
        expect(host.changes()).toBe(1);
    });

    it.each(['remove', 'disable'] as const)(
        'excludes the current distant option after %s without changing the model',
        async (operation) => {
            const fixture = TestBed.createComponent(FinalVirtualKeyboardHost);
            await finalStable(fixture);
            finalElement('ui-select-trigger button').click();
            await finalStable(fixture);
            const list = finalElement('[role="listbox"]');
            finalKey(list, 'End');
            await finalStable(fixture);
            finalActive(list, 'Вариант 4999');

            fixture.componentInstance.options.update((options) =>
                operation === 'remove'
                    ? options.filter((option) => option.value !== '4999')
                    : options.map((option) =>
                          option.value === '4999' ? { ...option, disabled: true } : option,
                      ),
            );
            await finalStable(fixture);

            finalActive(list, 'Вариант 0');
            expect(fixture.componentInstance.value()).toBeNull();
            expect(fixture.componentInstance.changes()).toBe(0);
            finalKey(list, 'End');
            await finalStable(fixture);
            finalActive(list, 'Вариант 4998');
            finalKey(list, 'Enter');
            await finalStable(fixture);
            expect(fixture.componentInstance.value()).toBe('4998');
        },
    );

    it('handles disabling all options and restoring one far down the list', async () => {
        const fixture = TestBed.createComponent(FinalVirtualKeyboardHost);
        await finalStable(fixture);
        finalElement('ui-select-trigger button').click();
        await finalStable(fixture);
        const list = finalElement('[role="listbox"]');
        fixture.componentInstance.options.update((options) =>
            options.map((option) => ({ ...option, disabled: true })),
        );
        await finalStable(fixture);
        expect(document.activeElement).toBe(list);
        expect(list.getAttribute('aria-activedescendant')).toBeNull();
        finalKey(list, 'Enter');
        await finalStable(fixture);
        expect(fixture.componentInstance.changes()).toBe(0);

        fixture.componentInstance.options.update((options) =>
            options.map((option) => ({ ...option, disabled: option.value !== '4999' })),
        );
        await finalStable(fixture);
        finalActive(list, 'Вариант 4999');
        finalKey(list, 'Enter');
        await finalStable(fixture);
        expect(fixture.componentInstance.value()).toBe('4999');
    });

    it.each([
        { name: 'the label', label: '  Alpha   Beta\nGamma  ', query: 'alpha beta gamma' },
        { name: 'the query', label: 'Alpha Beta Gamma', query: ' alpha   beta  gamma ' },
    ])(
        'finds displayed text when $name contains formatting whitespace',
        async ({ label, query }) => {
            const fixture = TestBed.createComponent(FinalVirtualKeyboardHost);
            fixture.componentInstance.options.update((options) =>
                options.map((option) => (option.value === '4999' ? { ...option, label } : option)),
            );
            await finalStable(fixture);
            finalElement('ui-select-trigger button').click();
            await finalStable(fixture);
            const search = finalElement<HTMLInputElement>('[data-ui-select-search-input]');
            search.focus();

            search.value = query;
            search.dispatchEvent(new Event('input', { bubbles: true }));
            await finalStable(fixture);

            expect(document.querySelectorAll('[role="option"]')).toHaveLength(1);
            expect(search.getAttribute('aria-activedescendant')).toBeTruthy();
            expect(document.activeElement).toBe(search);
            finalKey(search, 'Enter');
            await finalStable(fixture);
            expect(fixture.componentInstance.value()).toBe('4999');
        },
    );

    it('matches the start of visible text during closed typeahead despite formatting indentation', async () => {
        const fixture = TestBed.createComponent(FinalVirtualKeyboardHost);
        fixture.componentInstance.options.update((options) =>
            options.map((option) =>
                option.value === '4999' ? { ...option, label: '  Alpha   Beta\nGamma  ' } : option,
            ),
        );
        await finalStable(fixture);
        const trigger = finalElement('ui-select-trigger button');
        trigger.focus();

        finalKey(trigger, 'a');
        await finalStable(fixture);

        expect(fixture.componentInstance.value()).toBe('4999');
        expect(document.querySelector('[role="listbox"]')).toBeNull();
        expect(fixture.componentInstance.changes()).toBe(1);
    });

    it('preserves a trailing space as a word boundary during multiword typeahead', async () => {
        const fixture = TestBed.createComponent(FinalVirtualKeyboardHost);
        fixture.componentInstance.options.set([
            { value: 'exact', label: 'Alpha' },
            { value: 'compound', label: 'Alpha   Beta' },
        ]);
        await finalStable(fixture);
        const trigger = finalElement('ui-select-trigger button');

        for (const key of ['a', 'l', 'p', 'h', 'a', ' ']) {
            finalKey(trigger, key);
        }
        await finalStable(fixture);

        expect(fixture.componentInstance.value()).toBe('compound');
        expect(document.querySelector('[role="listbox"]')).toBeNull();
    });
});

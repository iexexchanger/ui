import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectOption, UiSelectValue } from '@ui/components/select';
import {
    mockVirtualScrollHeight,
    mockVirtualScrollRects,
    settleVirtualScrollLayout,
} from '../../../../tests/helpers/virtual-scroll-layout';

/**
 * Switch from a completed search to typeahead on the closed control. The full data includes an
 * option outside the previous filter and a disabled match.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <ui-select
            [virtualScroll]="virtual()"
            [multiple]="multiple()"
            searchable
            [items]="options"
            [(value)]="value"
        >
            <ui-select-trigger aria-label="Аудит поиска"><ui-select-value /></ui-select-trigger>
            <ui-select-content [alignItemWithTrigger]="false">
                @if (!virtual()) {
                    @for (option of options; track option.value) {
                        <ui-select-item
                            [value]="option.value"
                            [disabled]="option.disabled === true"
                        >
                            {{ option.label }}
                        </ui-select-item>
                    }
                }
            </ui-select-content>
        </ui-select>
    `,
})
class AuditVirtualSearchHost {
    readonly virtual = signal(true);
    readonly multiple = signal(false);
    readonly options: readonly UiSelectOption[] = [
        { value: 'blocked', label: 'Alpha blocked', disabled: true },
        { value: 'alpha', label: 'Alpha available' },
        { value: 'zebra', label: 'Zebra available' },
    ];
    readonly value = signal<UiSelectValue>('alpha');
}

/**
 * Find a required native part of an open or closed Select.
 *
 * @param selector Selector for the UI element.
 * @returns Matching HTML element in the document or portal.
 */
function auditElement<T extends HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`No Select element matches ${selector}.`);
    return element;
}

/**
 * Send a keystroke to a native element through the public DOM API.
 *
 * @param target Focusable control element.
 * @param key Key to press.
 */
function auditKey(target: HTMLElement, key: string): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

describe('Virtual Select keyboard navigation edge cases', () => {
    beforeEach(() => {
        mockVirtualScrollHeight();
        mockVirtualScrollRects();
        const nativeHeight = Object.getOwnPropertyDescriptor(
            Element.prototype,
            'clientHeight',
        )?.get;
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
            this: HTMLElement,
        ): number {
            if (this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT') return 108;
            const height: unknown = nativeHeight?.call(this);
            return typeof height === 'number' ? height : 0;
        });
    });

    afterEach(() => vi.restoreAllMocks());

    it.each([
        { virtual: true, multiple: false },
        { virtual: true, multiple: true },
        { virtual: false, multiple: false },
        { virtual: false, multiple: true },
    ])(
        'searches beyond the previous filter when closed with virtual=$virtual and multiple=$multiple',
        async ({ virtual, multiple }) => {
            const fixture = TestBed.createComponent(AuditVirtualSearchHost);
            fixture.componentInstance.virtual.set(virtual);
            fixture.componentInstance.multiple.set(multiple);
            fixture.componentInstance.value.set(multiple ? [] : 'alpha');
            await settleVirtualScrollLayout(fixture);
            auditElement<HTMLButtonElement>('ui-select-trigger button').click();
            await settleVirtualScrollLayout(fixture);
            const input = auditElement<HTMLInputElement>('[data-ui-select-search-input]');
            input.value = 'Zebra';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await settleVirtualScrollLayout(fixture);
            expect(
                document.querySelectorAll(
                    'ui-select-item:not([data-hidden="true"]) [role="option"]',
                ),
            ).toHaveLength(1);
            auditKey(input, 'Enter');
            await settleVirtualScrollLayout(fixture);
            expect(fixture.componentInstance.value()).toEqual(multiple ? ['zebra'] : 'zebra');
            if (multiple) {
                auditKey(input, 'Escape');
                await settleVirtualScrollLayout(fixture);
            }
            const trigger = auditElement('ui-select-trigger button');
            expect(trigger.getAttribute('aria-expanded')).toBe('false');

            auditKey(trigger, 'a');
            await settleVirtualScrollLayout(fixture);

            expect(fixture.componentInstance.value()).toEqual(multiple ? ['zebra'] : 'alpha');
            expect(trigger.getAttribute('aria-expanded')).toBe(String(multiple));
            if (multiple) {
                const search = auditElement<HTMLInputElement>('[data-ui-select-search-input]');
                const id = search.getAttribute('aria-activedescendant');
                expect(id ? document.getElementById(id)?.textContent?.trim() : null).toBe(
                    'Alpha available',
                );
            }
        },
    );

    it.each([
        { editable: 'true', explicit: null, nested: false, stop: true },
        { editable: 'plaintext-only', explicit: null, nested: false, stop: true },
        { editable: 'true', explicit: '-1', nested: false, stop: false },
        { editable: 'true', explicit: null, nested: true, stop: false },
    ])(
        'keeps the editing host in tab order with editable=$editable, explicit=$explicit, and nested=$nested',
        async ({ editable, explicit, nested, stop }) => {
            const fixture = TestBed.createComponent(UiSelectComponent);
            fixture.componentRef.setInput('virtualScroll', true);
            await fixture.whenStable();
            const region = document.createElement('section');
            const trigger = document.createElement('button');
            const editor = document.createElement('div');
            const after = document.createElement('button');
            editor.setAttribute('contenteditable', editable);
            if (explicit !== null) editor.setAttribute('tabindex', explicit);
            if (nested) region.setAttribute('contenteditable', 'true');
            editor.setAttribute('aria-label', 'Следующий редактор');
            region.append(trigger, editor, after);
            document.body.append(region);
            try {
                fixture.componentInstance.registerTrigger(trigger);
                fixture.componentInstance.openMenu();
                await fixture.whenStable();
                expect(editor.hasAttribute('tabindex')).toBe(explicit !== null);
                expect(editor.tabIndex).toBe(-1);

                fixture.componentInstance.onContentKeydown(
                    new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }),
                );
                await fixture.whenStable();

                expect(document.activeElement).toBe(stop ? editor : after);
            } finally {
                region.remove();
            }
        },
    );

    it('places positive tabindex before the native editing host when tabbing out of Select', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        fixture.componentRef.setInput('virtualScroll', true);
        await fixture.whenStable();
        const region = document.createElement('section');
        const trigger = document.createElement('button');
        const editor = document.createElement('div');
        const positive = document.createElement('button');
        trigger.tabIndex = 2;
        positive.tabIndex = 3;
        editor.setAttribute('contenteditable', 'true');
        region.append(trigger, editor, positive);
        document.body.append(region);
        try {
            fixture.componentInstance.registerTrigger(trigger);
            fixture.componentInstance.openMenu();
            await fixture.whenStable();

            fixture.componentInstance.onContentKeydown(
                new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }),
            );
            await fixture.whenStable();

            expect(document.activeElement).toBe(positive);
        } finally {
            region.remove();
        }
    });

    it.each([
        { parentVisibility: 'visible', visibility: 'collapse', targetAvailable: false },
        { parentVisibility: 'hidden', visibility: 'visible', targetAvailable: true },
    ])(
        'respects native visibility=$visibility on Tab with ancestor=$parentVisibility',
        async ({ parentVisibility, visibility, targetAvailable }) => {
            const fixture = TestBed.createComponent(UiSelectComponent);
            fixture.componentRef.setInput('virtualScroll', true);
            await fixture.whenStable();
            const region = document.createElement('section');
            const trigger = document.createElement('button');
            const parent = document.createElement('div');
            const target = document.createElement('button');
            const after = document.createElement('button');
            parent.style.visibility = parentVisibility;
            target.style.visibility = visibility;
            parent.append(target);
            region.append(trigger, parent, after);
            document.body.append(region);
            try {
                fixture.componentInstance.registerTrigger(trigger);
                fixture.componentInstance.openMenu();
                await fixture.whenStable();

                fixture.componentInstance.onContentKeydown(
                    new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }),
                );
                await fixture.whenStable();

                expect(document.activeElement).toBe(targetAvailable ? target : after);
            } finally {
                region.remove();
            }
        },
    );
});

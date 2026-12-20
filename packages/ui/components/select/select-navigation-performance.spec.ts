import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
} from '@ui/components/select';

/**
 * Open a portal with a large list and stable track keys. Reordering the array moves DOM nodes
 * without recreating registered items. Start open to test registrations during the initial mount.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
    ],
    template: `
        <ui-select [defaultOpen]="startOpen()">
            <ui-select-trigger aria-label="Большой список">Выбор</ui-select-trigger>
            <ui-select-content [alignItemWithTrigger]="false">
                @for (item of items(); track item) {
                    <ui-select-item
                        [value]="item"
                        [label]="item"
                        [disabled]="item === disabledItem()"
                    >
                        {{ item }}
                    </ui-select-item>
                }
            </ui-select-content>
        </ui-select>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class SelectDomOrderHost {
    readonly items = signal(Array.from({ length: 300 }, (_, index) => `Вариант ${index}`));
    readonly disabledItem = signal<string | null>(null);
    readonly startOpen = signal(false);
}

/**
 * Measure DOM access through public option registration. Count operations independently of machine
 * speed while retaining focusable nodes, DOM reordering, and reactive disabled state.
 */
describe('Select keyboard navigation cost', () => {
    it.each([false, true])(
        'keeps DOM comparisons linear on first opening 1,000 options with defaultOpen=%s',
        async (startOpen) => {
            const count = 1000;
            let comparisons = 0;
            const compareDocumentPosition = Node.prototype.compareDocumentPosition;
            /**
             * Count order comparisons without retaining arguments for a large list. Native
             * comparisons preserve actual DOM placement and registration behavior.
             */
            Node.prototype.compareDocumentPosition = function (this: Node, other: Node): number {
                comparisons += 1;
                return compareDocumentPosition.call(this, other);
            };
            let fixture: ComponentFixture<SelectDomOrderHost> | null = null;
            try {
                fixture = TestBed.createComponent(SelectDomOrderHost);
                fixture.componentInstance.items.set(
                    Array.from({ length: count }, (_, index) => `Вариант ${index}`),
                );
                fixture.componentInstance.startOpen.set(startOpen);
                await fixture.whenStable();
                if (!startOpen) {
                    const host: HTMLElement = fixture.nativeElement;
                    const trigger = host.querySelector<HTMLButtonElement>('ui-select-trigger button');
                    if (!trigger) {
                        throw new Error('Expected a trigger in the Select fixture.');
                    }
                    trigger.click();
                    await fixture.whenStable();
                }

                expect(document.querySelectorAll('[role="option"]')).toHaveLength(count);
                expect(document.activeElement?.textContent?.trim()).toBe('Вариант 0');
                expect(comparisons).toBeLessThanOrEqual(count * 4 + 32);
            } finally {
                Node.prototype.compareDocumentPosition = compareDocumentPosition;
                fixture?.destroy();
            }
        },
    );

    it.each([false, true])(
        'opens at the first option in DOM order after tracked nodes move with reduced motion=%s',
        async (reducedMotion) => {
            vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: reducedMotion })));
            try {
                const fixture = TestBed.createComponent(SelectDomOrderHost);
                fixture.componentInstance.items.set(['Первый', 'Второй', 'Третий']);
                await fixture.whenStable();
                const host: HTMLElement = fixture.nativeElement;
                const trigger = host.querySelector<HTMLButtonElement>('ui-select-trigger button');
                if (!trigger) {
                    throw new Error('Expected a trigger in the Select fixture.');
                }
                trigger.click();
                await fixture.whenStable();
                expect(document.activeElement?.textContent?.trim()).toBe('Первый');
                fixture.componentInstance.items.update((items) => [...items].reverse());
                await fixture.whenStable();
                const active = document.activeElement;
                if (!active) {
                    throw new Error('Expected the current option to keep focus after reordering.');
                }
                active.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
                );
                await fixture.whenStable();
                if (reducedMotion) {
                    expect(document.querySelector('[role="listbox"]')).toBeNull();
                }

                trigger.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
                );
                await fixture.whenStable();

                expect(document.activeElement?.textContent?.trim()).toBe('Третий');
            } finally {
                vi.unstubAllGlobals();
            }
        },
    );

    it.each(['selected', 'last'] as const)(
        'preserves initial option priority for %s after reordering',
        async (initialTarget) => {
            vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
            try {
                const fixture = TestBed.createComponent(SelectDomOrderHost);
                fixture.componentInstance.items.set(['Первый', 'Второй', 'Третий']);
                await fixture.whenStable();
                const select = fixture.debugElement
                    .query(By.directive(UiSelectComponent))
                    .injector.get(UiSelectComponent);
                const host: HTMLElement = fixture.nativeElement;
                const trigger = host.querySelector<HTMLButtonElement>('ui-select-trigger button');
                if (!trigger) {
                    throw new Error('Expected a trigger in the Select fixture.');
                }
                trigger.click();
                await fixture.whenStable();
                fixture.componentInstance.items.update((items) => [...items].reverse());
                await fixture.whenStable();
                select.closeMenu();
                if (initialTarget === 'selected') {
                    select.value.set('Второй');
                }
                await fixture.whenStable();

                trigger.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: initialTarget === 'selected' ? 'ArrowDown' : 'ArrowUp',
                        bubbles: true,
                        cancelable: true,
                    }),
                );
                await fixture.whenStable();

                expect(document.activeElement?.textContent?.trim()).toBe(
                    initialTarget === 'selected' ? 'Второй' : 'Первый',
                );
            } finally {
                vi.unstubAllGlobals();
            }
        },
    );

    it('tracks the last pointer position over a disabled item before keyboard scrolling', async () => {
        const fixture = TestBed.createComponent(SelectDomOrderHost);
        fixture.componentInstance.disabledItem.set('Вариант 1');
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const trigger = host.querySelector<HTMLButtonElement>('ui-select-trigger button');
        if (!trigger) {
            throw new Error('Expected a trigger in the Select fixture.');
        }
        trigger.dispatchEvent(
            new PointerEvent('pointerdown', {
                bubbles: true,
                pointerType: 'mouse',
                clientX: 40,
                clientY: 40,
            }),
        );
        trigger.click();
        await fixture.whenStable();
        const options = document.querySelectorAll<HTMLButtonElement>(
            'ui-select-item [role="option"]',
        );
        const first = options[0];
        const disabled = options[1];
        const last = options[options.length - 1];
        if (!first || !disabled || !last) {
            throw new Error('Expected both enabled and disabled Select options.');
        }
        disabled.dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                pointerType: 'mouse',
                clientX: 80,
                clientY: 80,
                movementX: 40,
            }),
        );
        await fixture.whenStable();
        expect(disabled.disabled).toBe(true);
        expect(document.activeElement).not.toBe(disabled);
        first.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(document.activeElement).toBe(last);

        first.dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                pointerType: 'mouse',
                clientX: 80,
                clientY: 80,
                movementX: 0,
                movementY: 0,
            }),
        );
        await fixture.whenStable();
        expect(document.activeElement).toBe(last);
        expect(last.getAttribute('data-highlighted')).toBe('true');
    });

    it('retains the keyboard highlight on pointermove after scrolling under a stationary mouse', async () => {
        const fixture = TestBed.createComponent(SelectDomOrderHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const trigger = host.querySelector<HTMLButtonElement>('ui-select-trigger button');
        if (!trigger) {
            throw new Error('Expected a trigger in the Select fixture.');
        }
        trigger.dispatchEvent(
            new PointerEvent('pointerdown', {
                bubbles: true,
                pointerType: 'mouse',
                clientX: 40,
                clientY: 40,
            }),
        );
        trigger.click();
        await fixture.whenStable();
        const options = document.querySelectorAll<HTMLButtonElement>(
            'ui-select-item [role="option"]',
        );
        const first = options[0];
        const second = options[1];
        const last = options[options.length - 1];
        if (!first || !second || !last) {
            throw new Error('Expected navigable options in the large Select.');
        }
        // Regular hover should still work before keyboard input even if the first pointer event
        // lacks movementX and movementY.
        second.dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                pointerType: 'mouse',
                clientX: 40,
                clientY: 40,
            }),
        );
        await fixture.whenStable();
        expect(document.activeElement).toBe(second);
        second.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(document.activeElement).toBe(last);

        first.dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                pointerType: 'touch',
                clientX: 80,
                clientY: 80,
            }),
        );
        first.dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                pointerType: 'mouse',
                clientX: 40,
                clientY: 40,
                movementX: 0,
                movementY: 0,
            }),
        );
        await fixture.whenStable();
        expect(last.getAttribute('data-highlighted')).toBe('true');
        expect(document.activeElement).toBe(last);

        first.dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                pointerType: 'mouse',
                clientX: 41,
                clientY: 40,
                movementX: 1,
            }),
        );
        await fixture.whenStable();
        expect(first.getAttribute('data-highlighted')).toBe('true');
        expect(document.activeElement).toBe(first);

        first.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        trigger.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        const reopened = document.querySelectorAll<HTMLButtonElement>(
            'ui-select-item [role="option"]',
        );
        const reopenedFirst = reopened[0];
        const reopenedLast = reopened[reopened.length - 1];
        if (!reopenedFirst || !reopenedLast) {
            throw new Error('Expected the list to reappear on reopen.');
        }
        reopenedFirst.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        // The mouse may have moved outside while the panel was closed. Stale coordinates must not
        // turn a scroll event with zero movement into a hover.
        reopenedFirst.dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                pointerType: 'mouse',
                clientX: 80,
                clientY: 80,
                movementX: 0,
                movementY: 0,
            }),
        );
        await fixture.whenStable();
        expect(document.activeElement).toBe(reopenedLast);

        fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent)
            .open.set(false);
        await fixture.whenStable();
        trigger.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        const controlledOptions = document.querySelectorAll<HTMLButtonElement>(
            'ui-select-item [role="option"]',
        );
        const controlledFirst = controlledOptions[0];
        const controlledLast = controlledOptions[controlledOptions.length - 1];
        if (!controlledFirst || !controlledLast) {
            throw new Error('Expected Select to reopen after closing through the model signal.');
        }
        controlledFirst.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        controlledFirst.dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                pointerType: 'mouse',
                clientX: 120,
                clientY: 120,
                movementX: 0,
                movementY: 0,
            }),
        );
        await fixture.whenStable();
        expect(document.activeElement).toBe(controlledLast);
    });

    it('navigates the mounted list without pairwise DOM comparisons and respects @for reordering', async () => {
        const fixture = TestBed.createComponent(SelectDomOrderHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const trigger = host.querySelector<HTMLButtonElement>('ui-select-trigger button');
        if (!trigger) {
            throw new Error('Expected a trigger in the Select fixture.');
        }
        trigger.click();
        await fixture.whenStable();
        const first = document.querySelector<HTMLElement>('[role="option"][tabindex="0"]');
        if (!first) {
            throw new Error('Expected an enabled option to be highlighted in the open Select.');
        }
        const comparisons = vi.spyOn(Node.prototype, 'compareDocumentPosition');
        try {
            first.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
            );
            await fixture.whenStable();
            expect(document.activeElement?.textContent?.trim()).toBe('Вариант 299');
            expect(comparisons.mock.calls.length).toBeLessThanOrEqual(16);

            fixture.componentInstance.items.update((items) => [...items].reverse());
            await fixture.whenStable();
            comparisons.mockClear();
            const active = document.activeElement;
            if (!active) {
                throw new Error('Expected focus to stay in the list during navigation.');
            }
            active.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }),
            );
            await fixture.whenStable();
            expect(document.activeElement?.textContent?.trim()).toBe('Вариант 299');
            expect(comparisons.mock.calls.length).toBeLessThanOrEqual(16);
        } finally {
            comparisons.mockRestore();
        }
    });

    it('reads enabled item order once on End and follows dynamic DOM order', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        await fixture.whenStable();
        const select = fixture.componentInstance;
        const container = document.createElement('div');
        document.body.appendChild(container);
        const count = 300;
        let elementReads = 0;
        const lastDisabled = signal(false);
        const buttons: HTMLButtonElement[] = [];
        try {
            for (let index = 0; index < count; index += 1) {
                const button = document.createElement('button');
                button.textContent = `Вариант ${index}`;
                container.appendChild(button);
                buttons.push(button);
                select.registerItem({
                    id: `item-${index}`,
                    order: index,
                    value: String(index),
                    label: button.textContent,
                    isDisabled: () => index === count - 1 && lastDisabled(),
                    focus: () => button.focus(),
                    scrollIntoView: vi.fn(),
                    getElement: () => {
                        elementReads += 1;
                        return button;
                    },
                });
            }
            select.openMenu();
            await fixture.whenStable();
            elementReads = 0;
            select.onContentKeydown(new KeyboardEvent('keydown', { key: 'End', cancelable: true }));
            await fixture.whenStable();
            expect(document.activeElement).toBe(buttons.at(-1));
            expect(select.getHighlightedItemId()).toBe(`item-${count - 1}`);
            expect(elementReads).toBeLessThanOrEqual(count * 2);

            const last = buttons.at(-1);
            if (!last) {
                throw new Error('Missing last option in the list.');
            }
            container.prepend(last);
            select.onContentKeydown(
                new KeyboardEvent('keydown', { key: 'Home', cancelable: true }),
            );
            await fixture.whenStable();
            expect(document.activeElement).toBe(last);

            lastDisabled.set(true);
            select.onContentKeydown(
                new KeyboardEvent('keydown', { key: 'Home', cancelable: true }),
            );
            await fixture.whenStable();
            expect(document.activeElement).toBe(buttons[0]);
        } finally {
            container.remove();
        }
    });
});

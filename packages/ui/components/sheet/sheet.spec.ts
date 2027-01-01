import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiSheetComponent,
    UiSheetContentComponent,
    UiSheetTriggerDirective,
    UiSheetCloseDirective,
    UiSheetHeaderComponent,
    UiSheetFooterComponent,
    UiSheetTitleComponent,
    UiSheetDescriptionComponent,
    UiSheetPortalComponent,
} from '@ui/components/sheet';
import type { UiDrawerSwipeDirection } from '@ui/components/drawer';
import type { UiSheetSide } from '@ui/components/sheet';

/**
 * Exercise the complete Sheet through native buttons, ARIA, and the shared Drawer portal.
 */
@Component({
    imports: [
        UiSheetComponent,
        UiSheetContentComponent,
        UiSheetTriggerDirective,
        UiSheetCloseDirective,
        UiSheetHeaderComponent,
        UiSheetFooterComponent,
        UiSheetTitleComponent,
        UiSheetDescriptionComponent,
    ],
    template: `
        <ui-sheet [(open)]="opened" [disabled]="disabled()">
            <button uiSheetTrigger id="sheet-origin">Открыть Sheet</button>
            <ui-sheet-content
                [side]="side()"
                [keepMounted]="keepMounted()"
                [initialFocus]="initialFocus()"
            >
                <ui-sheet-header>
                    <ui-sheet-title [id]="titleId()">Настройки Sheet</ui-sheet-title>
                    <ui-sheet-description>Описание Sheet</ui-sheet-description>
                </ui-sheet-header>
                <input aria-label="Поле Sheet" />
                <ui-sheet-footer><button uiSheetClose>Готово</button></ui-sheet-footer>
            </ui-sheet-content>
        </ui-sheet>
    `,
})
class SheetHost {
    readonly opened = signal<boolean | null>(false);
    readonly disabled = signal(false);
    readonly side = signal<UiSheetSide | null>(null);
    readonly keepMounted = signal(false);
    readonly initialFocus = signal(false);
    readonly titleId = signal<string | null>(null);
}

/**
 * Test Sheet portal settings in a custom DOM container. With keepMounted, closing should preserve
 * local state and release modal restrictions.
 */
@Component({
    imports: [
        UiSheetComponent,
        UiSheetContentComponent,
        UiSheetPortalComponent,
        UiSheetTriggerDirective,
    ],
    template: `
        <section #destination id="sheet-destination"></section>
        <ui-sheet [(open)]="opened" [swipeDirection]="direction()">
            <button uiSheetTrigger id="retained-sheet-origin">Открыть сохранённое окно</button>
            <ui-sheet-portal [container]="destination" keepMounted>
                <ui-sheet-content
                    aria-label="Сохранённое окно"
                    [initialFocus]="false"
                    [side]="side()"
                >
                    <input aria-label="Сохранённое значение" />
                </ui-sheet-content>
            </ui-sheet-portal>
        </ui-sheet>
    `,
})
class SheetPortalHost {
    readonly direction = signal<UiDrawerSwipeDirection>('left');
    readonly side = signal<UiSheetSide | null>(null);
    readonly opened = signal<boolean | null>(false);
}

/**
 * Find a required element in the public DOM, including the CDK portal.
 *
 * @param selector Selector for the expected Sheet part.
 * @returns The matching HTML element.
 * @throws If Sheet did not create the required part.
 */
function sheetElement(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error(`No Sheet element matches ${selector}.`);
    }
    return element;
}

describe('Sheet default behavior and shared Drawer foundation', () => {
    beforeEach(() =>
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] }),
    );
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('resumes the latest root swipe direction when the content side is cleared', async () => {
        const fixture = TestBed.createComponent(SheetPortalHost);
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();
        const panel = sheetElement('.ui-sheet-content[role="dialog"]');
        expect(panel.getAttribute('data-swipe-direction')).toBe('left');

        fixture.componentInstance.side.set('top');
        await fixture.whenStable();
        expect(panel.getAttribute('data-swipe-direction')).toBe('up');
        fixture.componentInstance.direction.set('right');
        await fixture.whenStable();
        expect(panel.getAttribute('data-swipe-direction')).toBe('up');

        fixture.componentInstance.side.set(null);
        await fixture.whenStable();
        expect(sheetElement('.ui-sheet-content[role="dialog"]')).toBe(panel);
        expect(panel.getAttribute('data-swipe-direction')).toBe('right');
    });

    it('names only the retained dialog when a static label is supplied', async () => {
        const fixture = TestBed.createComponent(SheetPortalHost);
        await fixture.whenStable();
        sheetElement('#retained-sheet-origin').click();
        await fixture.whenStable();

        const panel = sheetElement('.ui-sheet-content[role="dialog"]');
        expect(panel.getAttribute('aria-label')).toBe('Сохранённое окно');
        expect(sheetElement('ui-sheet-content').hasAttribute('aria-label')).toBe(false);
        expect(sheetElement('ui-drawer-content').hasAttribute('aria-label')).toBe(false);
    });

    it('opens on the right by default with a close button and ARIA associations', async () => {
        const fixture = TestBed.createComponent(SheetHost);
        await fixture.whenStable();
        const trigger = sheetElement('#sheet-origin');
        trigger.click();
        await fixture.whenStable();
        const panel = sheetElement('.ui-sheet-content[role="dialog"]');

        expect(panel.getAttribute('data-swipe-direction')).toBe('right');
        expect(panel.getAttribute('data-variant')).toBe('default');
        expect(panel.querySelector('[aria-label="Закрыть панель"]')).not.toBeNull();
        expect(trigger.getAttribute('aria-controls')).toBe(panel.id);
        const titleId = panel.getAttribute('aria-labelledby');
        const descriptionId = panel.getAttribute('aria-describedby');
        expect(titleId ? document.getElementById(titleId)?.textContent : null).toBe(
            'Настройки Sheet',
        );
        expect(descriptionId ? document.getElementById(descriptionId)?.textContent : null).toBe(
            'Описание Sheet',
        );
    });

    it('allows native content scrolling by default without an extra component', async () => {
        const fixture = TestBed.createComponent(SheetHost);
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();

        const body = sheetElement('.ui-sheet-content [data-slot="drawer-content"]');

        // jsdom cannot evaluate @layer. Check the public DOM mode that enables overflow-y:auto in
        // Drawer styles.
        expect(body.hasAttribute('data-scrollable')).toBe(true);
    });

    it.each([
        ['left', 'left'],
        ['right', 'right'],
        ['top', 'up'],
        ['bottom', 'down'],
    ] as const)(
        'changes the open panel\'s side to %s without creating another portal',
        async (side, direction) => {
            const fixture = TestBed.createComponent(SheetHost);
            fixture.componentInstance.opened.set(true);
            await fixture.whenStable();
            const panel = sheetElement('.ui-sheet-content[role="dialog"]');

            fixture.componentInstance.side.set(side);
            fixture.componentInstance.titleId.set('updated-sheet-title');
            await fixture.whenStable();

            expect(sheetElement('.ui-sheet-content[role="dialog"]')).toBe(panel);
            expect(panel.getAttribute('data-swipe-direction')).toBe(direction);
            expect(panel.getAttribute('aria-labelledby')).toBe('updated-sheet-title');
        },
    );

    it('respects root disabled state and closes through the standard close control', async () => {
        const fixture = TestBed.createComponent(SheetHost);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const trigger = sheetElement('#sheet-origin');
        trigger.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.opened()).toBe(false);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        trigger.click();
        await fixture.whenStable();

        sheetElement('[uiSheetClose]').click();
        await fixture.whenStable();

        expect(fixture.componentInstance.opened()).toBe(false);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('passes the first available element to the shared initialFocus mechanism', async () => {
        const fixture = TestBed.createComponent(SheetHost);
        fixture.componentInstance.initialFocus.set(true);
        await fixture.whenStable();
        const trigger = sheetElement('#sheet-origin');
        trigger.focus();
        trigger.click();
        await fixture.whenStable();
        const input = sheetElement('input[aria-label="Поле Sheet"]');
        const rectangle = new DOMRect(0, 0, 120, 32);
        vi.spyOn(input, 'getClientRects').mockReturnValue({
            0: rectangle,
            length: 1,
            item: (index: number): DOMRect | null => (index === 0 ? rectangle : null),
            [Symbol.iterator]: () => [rectangle].values(),
        });

        vi.advanceTimersToNextFrame();
        vi.advanceTimersToNextFrame();
        await fixture.whenStable();

        expect(document.activeElement).toBe(input);
        sheetElement('[uiSheetClose]').click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(trigger);
    });

    it('inherits the root side and preserves the custom portal and field state', async () => {
        const fixture = TestBed.createComponent(SheetPortalHost);
        await fixture.whenStable();
        const destination = sheetElement('#sheet-destination');
        const panel = sheetElement('.ui-sheet-content[role="dialog"]');
        expect(destination.contains(panel)).toBe(true);
        expect(panel.closest('.ui-drawer-viewport')?.hasAttribute('hidden')).toBe(true);
        sheetElement('#retained-sheet-origin').click();
        await fixture.whenStable();
        expect(panel.getAttribute('data-swipe-direction')).toBe('left');
        const input = destination.querySelector('input');
        expect(input).not.toBeNull();
        if (!input) {
            throw new Error('Missing field in the retained Sheet.');
        }
        input.value = 'Черновик';

        fixture.componentInstance.opened.set(false);
        await fixture.whenStable();

        expect(destination.contains(panel)).toBe(true);
        expect(panel.inert).toBe(true);
        expect(panel.getAttribute('aria-hidden')).toBe('true');
        expect(document.documentElement.style.overflow).not.toBe('hidden');
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();
        expect(sheetElement('.ui-sheet-content[role="dialog"]')).toBe(panel);
        expect(input.value).toBe('Черновик');
        expect(panel.inert).toBe(false);
        fixture.destroy();
        expect(destination.querySelector('.ui-sheet-content')).toBeNull();
    });

    it('delegates Escape to the shared controller and removes the overlay with its owner', async () => {
        const fixture = TestBed.createComponent(SheetHost);
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();
        const panel = sheetElement('.ui-sheet-content[role="dialog"]');
        panel.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();

        expect(fixture.componentInstance.opened()).toBe(false);
        fixture.destroy();
        expect(document.querySelector('.ui-sheet-content')).toBeNull();
        expect(document.documentElement.style.overflow).not.toBe('hidden');
    });
});

import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { UiCascadeSelectComponent } from '@ui/components/cascade-select';
import type { UiCascadeSelectItem } from '@ui/components/cascade-select';

const items: readonly UiCascadeSelectItem[] = [
    { value: 'disabled', label: 'Недоступная страна', disabled: true, children: [] },
    {
        value: 'ae',
        label: 'ОАЭ',
        children: [
            { value: 1, label: 'Недоступный город', disabled: true },
            { value: 2, label: 'Дубай' },
            { value: 3, label: 'Абу-Даби' },
        ],
    },
    { value: 'ge', label: 'Грузия', children: [{ value: 4, label: 'Тбилиси' }] },
];

describe('CascadeSelect focus, keyboard controls, and disabled state', () => {
    it('focuses the first enabled option on ArrowDown', async () => {
        const { fixture, trigger, root } = await createCascade();
        trigger.focus();
        press(trigger, 'ArrowDown');
        await fixture.whenStable();

        expect(document.activeElement).toBe(options(root)[1]);
        expect(options(root)[1]?.tabIndex).toBe(0);
        expect(options(root)[0]?.disabled).toBe(true);
    });

    it('opens at the last option on ArrowUp and skips disabled options with Home, End, and arrows', async () => {
        const { fixture, trigger, root } = await createCascade();
        press(trigger, 'ArrowUp');
        await fixture.whenStable();
        expect(document.activeElement).toBe(options(root)[2]);
        press(document.activeElement!, 'Home');
        expect(document.activeElement).toBe(options(root)[1]);
        press(document.activeElement!, 'ArrowDown');
        expect(document.activeElement).toBe(options(root)[2]);
        press(document.activeElement!, 'ArrowUp');
        expect(document.activeElement).toBe(options(root)[1]);
        press(document.activeElement!, 'End');
        expect(document.activeElement).toBe(options(root)[2]);
    });

    it('preserves focus when entering cities and returns to the same country', async () => {
        const { fixture, trigger, root } = await createCascade();
        trigger.click();
        await fixture.whenStable();
        options(root)[1]!.focus();
        options(root)[1]!.click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(options(root)[1]);
        expect(document.activeElement?.textContent).toContain('Дубай');

        press(document.activeElement!, 'Backspace');
        await fixture.whenStable();
        expect(document.activeElement?.textContent).toContain('ОАЭ');
    });

    it('restores trigger focus after selection or Escape', async () => {
        const { fixture, trigger, root } = await createCascade();
        trigger.click();
        await fixture.whenStable();
        options(root)[1]!.click();
        await fixture.whenStable();
        options(root)[1]!.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(2);
        expect(document.activeElement).toBe(trigger);

        press(trigger, 'Enter');
        await fixture.whenStable();
        press(document.activeElement!, 'Escape');
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(trigger);
    });

    it('leaves Backspace in unrelated fields alone and preserves the active level', async () => {
        const { fixture, trigger, root } = await createCascade();
        trigger.click();
        await fixture.whenStable();
        options(root)[1]!.click();
        await fixture.whenStable();
        const external = document.createElement('input');
        document.body.append(external);
        try {
            external.focus();
            expect(press(external, 'Backspace').defaultPrevented).toBe(false);
            await fixture.whenStable();
            expect(options(root)[1]?.textContent).toContain('Дубай');
            expect(document.activeElement).toBe(external);
        } finally {
            external.remove();
        }
    });

    it('preserves Backspace and Home in search even when empty', async () => {
        const { fixture, trigger, root } = await createCascade();
        trigger.click();
        await fixture.whenStable();
        options(root)[1]!.click();
        await fixture.whenStable();
        const search = searchInput(root);
        search.focus();
        expect(press(search, 'Backspace').defaultPrevented).toBe(false);
        expect(press(search, 'Home').defaultPrevented).toBe(false);
        expect(options(root)[1]?.textContent).toContain('Дубай');
        press(search, 'ArrowDown');
        expect(document.activeElement).toBe(options(root)[1]);
    });

    it('prevents Enter in search from submitting the outer form and allows spaces', async () => {
        const { fixture, trigger, root } = await createCascade();
        trigger.click();
        await fixture.whenStable();
        const search = searchInput(root);
        search.focus();

        expect(press(search, 'Enter').defaultPrevented).toBe(true);
        expect(press(search, ' ').defaultPrevented).toBe(false);
        expect(press(options(root)[1]!, 'Enter').defaultPrevented).toBe(false);
        expect(fixture.componentInstance.value()).toBeNull();
    });

    it('closes when disabled and blocks selection before the effect runs', async () => {
        const { fixture, trigger, root } = await createCascade();
        const selected = vi.fn();
        const selectionSubscription = fixture.componentInstance.selected.subscribe(selected);
        trigger.click();
        await fixture.whenStable();
        options(root)[1]!.click();
        await fixture.whenStable();
        const child = options(root)[1]!;

        fixture.componentRef.setInput('disabled', true);
        child.click();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBeNull();
        expect(selected).not.toHaveBeenCalled();
        expect(trigger.disabled).toBe(true);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        fixture.componentRef.setInput('disabled', false);
        await fixture.whenStable();
        trigger.click();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        selectionSubscription.unsubscribe();
    });

    it('preserves focus in another field after outside dismissal', async () => {
        const { fixture, trigger } = await createCascade();
        trigger.click();
        await fixture.whenStable();
        const external = document.createElement('input');
        document.body.append(external);
        try {
            external.focus();
            external.click();
            await fixture.whenStable();
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            expect(document.activeElement).toBe(external);
        } finally {
            external.remove();
        }
    });

    it('opens without search and avoids focusing disabled options', async () => {
        const { fixture, trigger, root } = await createCascade();
        fixture.componentRef.setInput('searchable', false);
        await fixture.whenStable();
        trigger.click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(options(root)[1]);
    });
});

/**
 * Create the AOT component with enabled and disabled options at both levels.
 *
 * @returns Fixture, DOM root, and trigger after the initial render.
 */
async function createCascade(): Promise<{
    fixture: ComponentFixture<UiCascadeSelectComponent>;
    root: HTMLElement;
    trigger: HTMLButtonElement;
}> {
    const fixture = TestBed.createComponent(UiCascadeSelectComponent);
    fixture.componentRef.setInput('items', items);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]');
    if (!trigger) {
        throw new Error('Expected a CascadeSelect trigger after the first render.');
    }
    return { fixture, root, trigger };
}

/**
 * Read options from the current DOM after Angular renders.
 *
 * @param root Root of the component under test.
 * @returns Option buttons in display order, including disabled buttons for navigation checks.
 */
function options(root: HTMLElement): HTMLButtonElement[] {
    return Array.from(currentPanel(root).querySelectorAll<HTMLButtonElement>('[role="listbox"] [role="option"]'));
}

/**
 * Resolve the panel through its trigger regardless of portal location.
 *
 * @param root Component root whose trigger references the panel through aria-controls.
 * @returns DOM element of the open popup.
 */
function currentPanel(root: HTMLElement): HTMLElement {
    const panelId = root.querySelector('button[aria-controls]')?.getAttribute('aria-controls');
    const panel = panelId ? root.ownerDocument.getElementById(panelId) : null;
    if (!panel) {
        throw new Error('Expected an open CascadeSelect panel with the ID referenced by aria-controls.');
    }
    return panel;
}

/**
 * Find the search field even when the panel uses the shared portal.
 *
 * @param root CascadeSelect root.
 * @returns Native input with standard editing behavior.
 */
function searchInput(root: HTMLElement): HTMLInputElement {
    const input = currentPanel(root).querySelector('input');
    if (!input) {
        throw new Error('This fixture requires CascadeSelect search.');
    }
    return input;
}

/**
 * Dispatch a bubbling, cancelable event to the real keyboard handler.
 *
 * @param target Input or option receiving the event.
 * @param key Key to press.
 * @returns Original event for checking defaultPrevented.
 */
function press(target: Element, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
}

import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { UiCascadeSelectComponent } from '@ui/components/cascade-select';
import type { UiCascadeSelectItem } from '@ui/components/cascade-select';

/**
 * Create a real two-level CascadeSelect with its own event handlers.
 *
 * @returns Initialized Angular fixture and native trigger button.
 * @throws If the first render produces no focusable trigger.
 */
async function createInterruptedCascade(): Promise<{
    fixture: ComponentFixture<UiCascadeSelectComponent>;
    trigger: HTMLButtonElement;
}> {
    const items: readonly UiCascadeSelectItem[] = [
        { value: 'ae', label: 'ОАЭ', children: [{ value: 'dubai', label: 'Дубай' }] },
        { value: 'ge', label: 'Грузия', children: [{ value: 'tbilisi', label: 'Тбилиси' }] },
    ];
    const fixture = TestBed.createComponent(UiCascadeSelectComponent);
    fixture.componentRef.setInput('items', items);
    await fixture.whenStable();
    const trigger = (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]');
    if (!trigger) {
        throw new Error('CascadeSelect did not render a native button.');
    }
    return { fixture, trigger };
}

/**
 * Dispatch a DOM keyboard event that the consumer can cancel before the control handles it.
 *
 * @param target Trigger or open list item.
 * @param key Browser key name.
 * @param options IME composition flags.
 * @param prevented Whether the consumer already canceled the default action.
 * @returns Dispatched event for checking native behavior.
 */
function interruptedCascadeKey(
    target: HTMLElement,
    key: string,
    options: KeyboardEventInit = {},
    prevented = false,
): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
    if (prevented) {
        event.preventDefault();
    }
    target.dispatchEvent(event);
    return event;
}

describe('CascadeSelect keyboard cancellation and IME completion', () => {
    afterEach(() => TestBed.resetTestingModule());

    it.each(['Enter', 'ArrowDown'])('stays closed when the consumer cancels %s', async (key) => {
        const { fixture, trigger } = await createInterruptedCascade();
        trigger.focus();

        interruptedCascadeKey(trigger, key, {}, true);
        await fixture.whenStable();

        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(trigger);
        const panelId = trigger.getAttribute('aria-controls');
        expect(panelId === null ? null : document.getElementById(panelId)).toBeNull();
    });

    it.each(['Enter', 'ArrowDown'])('leaves the final IME %s event with keyCode 229 untouched', async (key) => {
        const { fixture, trigger } = await createInterruptedCascade();
        trigger.focus();

        const event = interruptedCascadeKey(trigger, key, { keyCode: 229 });
        await fixture.whenStable();

        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(trigger);
        expect(event.defaultPrevented).toBe(false);
    });

    it('ignores ArrowDown with the legacy composition flag', async () => {
        const { fixture, trigger } = await createInterruptedCascade();
        trigger.click();
        await fixture.whenStable();
        const panelId = trigger.getAttribute('aria-controls');
        const panel = panelId === null ? null : document.getElementById(panelId);
        const first = panel?.querySelector<HTMLButtonElement>('[role="option"]');
        if (!first) {
            throw new Error('The open CascadeSelect has no enabled option.');
        }
        first.focus();

        const event = interruptedCascadeKey(first, 'ArrowDown', { keyCode: 229 });
        await fixture.whenStable();

        expect(document.activeElement).toBe(first);
        expect(event.defaultPrevented).toBe(false);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
    });
});

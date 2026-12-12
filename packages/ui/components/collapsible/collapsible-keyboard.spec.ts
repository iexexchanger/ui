import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiCollapsibleComponent, UiCollapsibleTriggerDirective } from '@ui/components/collapsible';

/**
 * Exercise a custom trigger without native button behavior. Observe panel state through
 * aria-expanded.
 */
@Component({
    imports: [UiCollapsibleComponent, UiCollapsibleTriggerDirective],
    template: '<ui-collapsible><div uiCollapsibleTrigger>Показать</div></ui-collapsible>',
})
class CollapsibleKeyboardHost {}

/**
 * Find the custom button in the rendered view.
 *
 * @param root Root element of the test view.
 * @returns Trigger exposing the expanded state.
 */
function findTrigger(root: HTMLElement): HTMLElement {
    const trigger = root.querySelector<HTMLElement>('[uiCollapsibleTrigger]');
    if (!trigger) {
        throw new Error('Missing custom Collapsible trigger.');
    }
    return trigger;
}

describe('Collapsible keyboard modifiers and IME input', () => {
    it.each([
        { key: 'Enter', isComposing: true },
        { key: 'Enter', altKey: true },
        { key: 'Enter', ctrlKey: true },
        { key: 'Enter', metaKey: true },
        { key: ' ', isComposing: true },
        { key: ' ', ctrlKey: true },
    ])('ignores panel activation during composition or with modifiers (%j)', async (options) => {
        const fixture = TestBed.createComponent(CollapsibleKeyboardHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const trigger = findTrigger(root);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');

        const event = new KeyboardEvent('keydown', { ...options, bubbles: true, cancelable: true });
        trigger.dispatchEvent(event);
        if (options.key === ' ') {
            trigger.dispatchEvent(
                new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }),
            );
        }
        await fixture.whenStable();
        expect(event.defaultPrevented).toBe(false);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it.each([{ isComposing: true }, { altKey: true }, { ctrlKey: true }, { metaKey: true }])(
        'cancels pending activation on modified Space release (%j)',
        async (options) => {
            const fixture = TestBed.createComponent(CollapsibleKeyboardHost);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const trigger = findTrigger(root);
            trigger.dispatchEvent(
                new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
            );
            await fixture.whenStable();
            expect(trigger.getAttribute('aria-expanded')).toBe('false');

            trigger.dispatchEvent(
                new KeyboardEvent('keyup', {
                    key: ' ',
                    ...options,
                    bubbles: true,
                    cancelable: true,
                }),
            );
            await fixture.whenStable();
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            trigger.dispatchEvent(
                new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }),
            );
            await fixture.whenStable();
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
        },
    );
});

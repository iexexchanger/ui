import { TestBed } from '@angular/core/testing';
import { MessageScrollerExamplesComponent } from './message-scroller-examples.component';

/**
 * Finds a required part of the example with the correct native element type. Reports a missing
 * node before the test accesses its properties.
 *
 * @param root Root of the example under test.
 * @param selector Selector for the native control.
 * @returns Matching element of the requested type.
 */
function requiredElement<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) {
        throw new Error(`Message Scroller example element not found: ${selector}`);
    }

    return element;
}

describe('Message Scroller: composer and demo response lifecycle', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('does not send empty text, a line break or unfinished IME input', async () => {
        const fixture = TestBed.createComponent(MessageScrollerExamplesComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const textarea = requiredElement<HTMLTextAreaElement>(root, 'textarea');
        const form = requiredElement<HTMLFormElement>(root, 'form');

        textarea.value = '   ';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(root.querySelectorAll('[data-slot="message-scroller-item"]')).toHaveLength(2);
        expect(requiredElement<HTMLButtonElement>(root, '[type="submit"]').disabled).toBe(true);

        textarea.value = 'Next question';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }),
        );
        textarea.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
        );
        await fixture.whenStable();
        expect(root.querySelectorAll('[data-slot="message-scroller-item"]')).toHaveLength(2);
        expect(requiredElement(root, '[role="log"]').getAttribute('aria-busy')).toBe('false');
    });

    it('sends the question with Enter and stops the reply with the same button without resending', async () => {
        const fixture = TestBed.createComponent(MessageScrollerExamplesComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const textarea = requiredElement<HTMLTextAreaElement>(root, 'textarea');
        const button = requiredElement<HTMLButtonElement>(root, '[aria-label="Send message"]');

        textarea.value = '  Check message spacing  ';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();

        expect(root.querySelectorAll('[data-slot="message-scroller-item"]')).toHaveLength(4);
        expect(root.textContent).toContain('Check message spacing');
        expect(textarea.value).toBe('');
        expect(requiredElement(root, '[aria-label="Stop reply"]')).toBe(button);

        vi.advanceTimersByTime(200);
        await fixture.whenStable();
        expect(root.textContent).toContain('Start with the core');
        button.click();
        await fixture.whenStable();

        const stoppedText = root.textContent;
        vi.advanceTimersByTime(500);
        await fixture.whenStable();

        expect(requiredElement(root, '[aria-label="Send message"]')).toBe(button);
        expect(root.querySelectorAll('[data-slot="message-scroller-item"]')).toHaveLength(4);
        expect(root.textContent).toBe(stoppedText);
    });

    it('resets the active conversation and clears its timer when the example is destroyed', async () => {
        const fixture = TestBed.createComponent(MessageScrollerExamplesComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = requiredElement<HTMLFormElement>(root, 'form');

        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(requiredElement(root, '[role="log"]').getAttribute('aria-busy')).toBe('true');
        requiredElement<HTMLButtonElement>(root, '[aria-label="Reset conversation"]').click();
        await fixture.whenStable();
        expect(root.querySelectorAll('[data-slot="message-scroller-item"]')).toHaveLength(0);
        expect(root.textContent).toContain('Start a new conversation');
        vi.advanceTimersByTime(500);
        await fixture.whenStable();
        expect(root.querySelectorAll('[data-slot="message-scroller-item"]')).toHaveLength(0);

        const textarea = requiredElement<HTMLTextAreaElement>(root, 'textarea');
        const startInterval = vi.spyOn(globalThis, 'setInterval');
        const clearInterval = vi.spyOn(globalThis, 'clearInterval');
        textarea.value = 'New question';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await fixture.whenStable();
        const intervalIndex = startInterval.mock.calls.findIndex((call) => call[1] === 100);
        const intervalResult = startInterval.mock.results[intervalIndex];
        if (intervalResult?.type !== 'return') {
            throw new Error('The demo stream did not start its response timer');
        }

        fixture.destroy();
        expect(clearInterval).toHaveBeenCalledWith(intervalResult.value);
    });
});

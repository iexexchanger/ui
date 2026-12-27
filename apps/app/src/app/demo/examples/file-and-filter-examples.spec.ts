import { TestBed } from '@angular/core/testing';
import { FilePickerDetailedExamplesComponent } from '@demo/examples/file-picker-examples.component';
import { PagePanelDetailedExamplesComponent } from '@demo/examples/page-panel-examples.component';
import { ResponsiveOverlayDetailedExamplesComponent } from '@demo/examples/responsive-overlay-examples.component';
import { EXAMPLE_LOADERS } from './example-loaders';

/**
 * Finds a required interactive control in the preview or an open portal.
 *
 * @param root Root of the document or demo.
 * @param selector CSS selector for the visible control.
 * @returns Element ready to receive a DOM event.
 */
function requiredElement<T extends HTMLElement>(root: ParentNode, selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) {
        throw new Error(`Missing preview control: ${selector}`);
    }
    return element;
}

describe('Interactive input and responsive overlay previews', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
    });

    it('lists accepted files, explains a rejection and removes the chosen file', async () => {
        const load = EXAMPLE_LOADERS['file-picker'];
        if (!load) throw new Error('No interactive example registered for this family');
        const fixture = TestBed.createComponent(FilePickerDetailedExamplesComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const picker = requiredElement<HTMLElement>(root, '[role=button]');
        const visible = picker.textContent?.trim() ?? '';
        expect(visible).toContain('Choose .txt files');
        expect(picker.getAttribute('aria-label') ?? visible).toContain(visible);
        const input = requiredElement<HTMLInputElement>(root, 'input[type=file]');
        Object.defineProperty(input, 'files', {
            configurable: true,
            value: [
                new File(['hello'], 'notes.txt', { type: 'text/plain' }),
                new File(['x'], 'clip.mp4', { type: 'video/mp4' }),
            ],
        });
        input.dispatchEvent(new Event('change', { bubbles: true }));
        await fixture.whenStable();
        expect(root.textContent).toContain('notes.txt');
        expect(requiredElement(root, '[role=status]').textContent).toContain('clip.mp4');
        requiredElement<HTMLButtonElement>(root, 'button[aria-label="Remove notes.txt"]').click();
        await fixture.whenStable();
        expect(root.querySelector('li')).toBeNull();
    });

    it('keeps an immediate edit with the newly selected document before the next render', async () => {
        const fixture = TestBed.createComponent(PagePanelDetailedExamplesComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const documents = root.querySelectorAll<HTMLButtonElement>('button[aria-pressed]');
        const note = requiredElement<HTMLInputElement>(root, 'ui-page-panel h4 + label input');
        expect(note.value).toBe('Check the illustrations');
        // The existing input can receive a paste before Angular refreshes the projected view.
        documents[1].click();
        note.value = 'Review at noon';
        note.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(root.querySelector('h4')?.textContent?.trim()).toBe('Launch plan');
        expect(note.value).toBe('Review at noon');
        documents[0].click();
        await fixture.whenStable();
        expect(note.value).toBe('Check the illustrations');
    });

    it('preserves an edited filter when the responsive panel closes and reopens', async () => {
        const load = EXAMPLE_LOADERS['responsive-overlay'];
        if (!load) throw new Error('No interactive example registered for this family');
        const fixture = TestBed.createComponent(ResponsiveOverlayDetailedExamplesComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const trigger = requiredElement<HTMLButtonElement>(root, 'button');
        trigger.click();
        await fixture.whenStable();
        const input = requiredElement<HTMLInputElement>(
            document,
            '[data-responsive-focus="search"]',
        );
        input.value = 'release';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        requiredElement<HTMLButtonElement>(document, 'button[data-apply-filter]').click();
        await fixture.whenStable();
        expect(root.textContent).toContain('release');
        expect(root.querySelector('ul')?.textContent).not.toContain('Accessibility patch');
        trigger.click();
        await fixture.whenStable();
        expect(
            requiredElement<HTMLInputElement>(document, '[data-responsive-focus="search"]').value,
        ).toBe('release');
    });
});

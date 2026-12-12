import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiSegmentedControlComponent } from '@ui/components/segmented-control';
import type { UiSegmentedControlValue } from '@ui/components/segmented-control';

/**
 * Use native buttons and an external model to test Segmented Control keyboard behavior. Set an
 * initial selection to expose unintended changes.
 */
@Component({
    imports: [UiSegmentedControlComponent],
    template: `<ui-segmented-control [options]="options" [(value)]="value" />`,
})
class SegmentedControlHost {
    readonly value = signal<UiSegmentedControlValue | null>('a');
    readonly options = [
        { value: 'a', label: 'Первый' },
        { value: 'b', label: 'Второй' },
    ];
}

describe('Segmented Control keyboard event handling', () => {
    it.each<KeyboardEventInit>([
        { altKey: true },
        { ctrlKey: true },
        { metaKey: true },
        { shiftKey: true },
        { isComposing: true },
        { keyCode: 229 },
    ])('respects system shortcuts and IME input for %j', async (options) => {
        const fixture = TestBed.createComponent(SegmentedControlHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = root.querySelector('button');
        if (!button) throw new Error('Missing Segmented Control button.');
        button.focus();
        const event = new KeyboardEvent('keydown', {
            key: 'ArrowRight', bubbles: true, cancelable: true, ...options,
        });
        button.dispatchEvent(event);
        await fixture.whenStable();
        expect(event.defaultPrevented).toBe(false);
        expect(fixture.componentInstance.value()).toBe('a');
        expect(document.activeElement).toBe(button);
    });

    it('honors preventDefault and resumes regular navigation after a canceled event', async () => {
        const fixture = TestBed.createComponent(SegmentedControlHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const buttons = Array.from(root.querySelectorAll('button'));
        const first = buttons[0];
        const second = buttons[1];
        if (!first || !second) throw new Error('Missing Segmented Control buttons.');
        first.focus();
        const canceled = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
        canceled.preventDefault();
        first.dispatchEvent(canceled);
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('a');
        expect(document.activeElement).toBe(first);

        first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
        expect(document.activeElement).toBe(second);
    });
});

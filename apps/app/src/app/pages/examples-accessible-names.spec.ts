import { TestBed } from '@angular/core/testing';
import { ButtonGroupExamplesComponent } from './button-group-examples.component';
import { MessageExamplesComponent } from './message-examples.component';
import { ToggleExamplesComponent } from './toggle-examples.component';

/**
 * Finds a required example button and preserves its native element type.
 *
 * @param root Root of the rendered example.
 * @param selector Selector for the action under test.
 * @returns The button. A missing action fails the test with a descriptive error.
 */
function requiredButton(root: HTMLElement, selector: string): HTMLButtonElement {
    const button = root.querySelector<HTMLButtonElement>(selector);

    if (!button) {
        throw new Error(`Example button not found: ${selector}`);
    }

    return button;
}

/**
 * Verifies that an explicit accessible name includes the text users recognize on the button.
 * Browser tests with axe also check name computation and structural relationships.
 *
 * @param button Native button with visible text or an aria-label.
 */
function expectVisibleTextInName(button: HTMLButtonElement): void {
    const visibleText = button.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const explicitName = button.getAttribute('aria-label');

    expect(visibleText).not.toBe('');
    if (explicitName !== null) {
        expect(explicitName.toLocaleLowerCase('en-US')).toContain(
            visibleText.toLocaleLowerCase('en-US'),
        );
    }
}

describe('Accessible names of interactive examples', () => {
    /**
     * Give each test a fresh injector and independent signal state.
     */
    afterEach((): void => {
        TestBed.resetTestingModule();
    });

    /**
     * Currency and duration units need distinct names and selection semantics. Opening a list
     * must keep the field name separate from the selected value.
     */
    it.each([
        { example: 'bg-select', name: 'Currency' },
        { example: 'bg-select-end', name: 'Duration unit' },
    ])('names the grouped select field $example', async ({ example, name }): Promise<void> => {
        const fixture = TestBed.createComponent(ButtonGroupExamplesComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const trigger = requiredButton(
            root,
            `[data-example="${example}"] button[data-slot="select-trigger"]`,
        );

        expect(trigger.getAttribute('aria-label')).toBe(name);
        expect(trigger.getAttribute('role')).toBe('combobox');
        expect(trigger.type).toBe('button');
        expect(trigger.getAttribute('aria-haspopup')).toBe('listbox');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');

        trigger.click();
        await fixture.whenStable();

        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        expect(trigger.getAttribute('aria-label')).toBe(name);
        expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    });

    /**
     * The visible reaction count remains part of the action's name before and after a click.
     */
    it('keeps the current reaction count in the accessible name', async (): Promise<void> => {
        const fixture = TestBed.createComponent(MessageExamplesComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = requiredButton(root, 'button[aria-label*="Like message"]');

        expectVisibleTextInName(button);
        const initialName = button.getAttribute('aria-label');
        button.click();
        await fixture.whenStable();

        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(button.getAttribute('aria-label')).not.toBe(initialName);
        expectVisibleTextInName(button);
    });

    /**
     * Both visible toggle labels remain accessible after the model signal changes.
     */
    it('preserves the bookmark label when its pressed state changes', async (): Promise<void> => {
        const fixture = TestBed.createComponent(ToggleExamplesComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = requiredButton(root, '[data-example="toggle-bookmark"] button');

        expectVisibleTextInName(button);
        const initialText = button.textContent;
        button.click();
        await fixture.whenStable();

        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(button.textContent).not.toBe(initialText);
        expectVisibleTextInName(button);
    });
});

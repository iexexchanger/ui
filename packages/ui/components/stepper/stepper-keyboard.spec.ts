import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiStepperComponent,
    UiStepperItemComponent,
    UiStepperTriggerComponent,
} from '@ui/components/stepper';
import type { UiStepperOrientation } from '@ui/components/stepper';

/**
 * Provide three steps with configurable direction, orientation, and availability. Check selection
 * and actual focus through the component's native buttons.
 */
@Component({
    imports: [UiStepperComponent, UiStepperItemComponent, UiStepperTriggerComponent],
    template: `
        <div [attr.dir]="direction()">
            <ui-stepper [linear]="false" [orientation]="orientation()">
                <ui-stepper-item [step]="1">
                    <ui-stepper-trigger>Первый</ui-stepper-trigger>
                </ui-stepper-item>
                <ui-stepper-item [step]="2" [disabled]="middleDisabled()">
                    <ui-stepper-trigger>Второй</ui-stepper-trigger>
                </ui-stepper-item>
                <ui-stepper-item [step]="3">
                    <ui-stepper-trigger>Третий</ui-stepper-trigger>
                </ui-stepper-item>
            </ui-stepper>
        </div>
    `,
})
class StepperKeyboardHost {
    readonly direction = signal<'ltr' | 'rtl'>('ltr');
    readonly orientation = signal<UiStepperOrientation>('horizontal');
    readonly middleDisabled = signal(false);
}

/**
 * Find a button by label and report an invalid fixture clearly.
 *
 * @param root Test view root.
 * @param label Label of the target step.
 * @returns The native step button.
 */
function findStepButton(root: HTMLElement, label: string): HTMLButtonElement {
    const button = Array.from(root.querySelectorAll('button')).find(
        (candidate) => candidate.textContent?.trim() === label,
    );
    if (!button) {
        throw new Error(`Missing step button labeled ${label}.`);
    }
    return button;
}

/**
 * Dispatch a cancelable event without synthesizing a click so the test checks keyboard handling and
 * preventDefault directly.
 *
 * @param button Button receiving the keystroke.
 * @param key Navigation or activation key.
 * @param options Composition and modifier flags.
 * @returns The dispatched event for checking cancellation of the native action.
 */
function pressStepKey(
    button: HTMLButtonElement,
    key: string,
    options: KeyboardEventInit = {},
): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...options,
    });
    button.dispatchEvent(event);
    return event;
}

describe('Stepper keyboard behavior', () => {
    /**
     * When an external update disables the focused step, move focus to the new tab stop. Preserve
     * the earlier selection and subsequent navigation.
     */
    it('returns focus to the enabled selected step when its neighbor becomes disabled', async () => {
        const fixture = TestBed.createComponent(StepperKeyboardHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = findStepButton(root, 'Первый');
        const middle = findStepButton(root, 'Второй');
        const last = findStepButton(root, 'Третий');
        last.click();
        await fixture.whenStable();
        last.focus();
        pressStepKey(last, 'ArrowLeft');
        await fixture.whenStable();
        expect(document.activeElement).toBe(middle);

        fixture.componentInstance.middleDisabled.set(true);
        await fixture.whenStable();
        expect(middle.disabled).toBe(true);
        expect(last.tabIndex).toBe(0);
        expect(last.getAttribute('aria-current')).toBe('step');
        expect(document.activeElement).toBe(last);
        pressStepKey(last, 'ArrowLeft');
        await fixture.whenStable();
        expect(document.activeElement).toBe(first);
        fixture.componentInstance.middleDisabled.set(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(first);
    });

    it.each([
        { name: 'IME', options: { isComposing: true } },
        { name: 'IME completion', options: { keyCode: 229 } },
        { name: 'Shift', options: { shiftKey: true } },
        { name: 'Alt', options: { altKey: true } },
        { name: 'Control', options: { ctrlKey: true } },
        { name: 'Meta', options: { metaKey: true } },
    ])('leaves activation and navigation untouched with $name', async ({ options }) => {
        const fixture = TestBed.createComponent(StepperKeyboardHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = findStepButton(root, 'Первый');
        const middle = findStepButton(root, 'Второй');
        expect(first.getAttribute('aria-current')).toBe('step');
        middle.focus();

        for (const key of ['Enter', ' ', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
            const event = pressStepKey(middle, key, options);
            await fixture.whenStable();
            expect(event.defaultPrevented).toBe(false);
            expect(first.getAttribute('aria-current')).toBe('step');
            expect(document.activeElement).toBe(middle);
        }
    });

    it.each(['Enter', 'ArrowRight'])('honors a previously canceled %s', async (key) => {
        const fixture = TestBed.createComponent(StepperKeyboardHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = findStepButton(root, 'Первый');
        const middle = findStepButton(root, 'Второй');
        middle.focus();
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        event.preventDefault();
        middle.dispatchEvent(event);
        await fixture.whenStable();

        expect(first.getAttribute('aria-current')).toBe('step');
        expect(document.activeElement).toBe(middle);
    });

    it('mirrors horizontal arrows when container direction changes', async () => {
        const fixture = TestBed.createComponent(StepperKeyboardHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = findStepButton(root, 'Первый');
        const middle = findStepButton(root, 'Второй');
        const last = findStepButton(root, 'Третий');
        middle.focus();
        pressStepKey(middle, 'ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(last);
        middle.focus();
        pressStepKey(middle, 'ArrowLeft');
        await fixture.whenStable();
        expect(document.activeElement).toBe(first);

        fixture.componentInstance.direction.set('rtl');
        await fixture.whenStable();
        middle.focus();
        pressStepKey(middle, 'ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(first);
        middle.focus();
        pressStepKey(middle, 'ArrowLeft');
        await fixture.whenStable();
        expect(document.activeElement).toBe(last);
        expect(first.getAttribute('aria-current')).toBe('step');
    });

    it('preserves vertical navigation and selection on plain Enter in RTL', async () => {
        const fixture = TestBed.createComponent(StepperKeyboardHost);
        fixture.componentInstance.direction.set('rtl');
        fixture.componentInstance.orientation.set('vertical');
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = findStepButton(root, 'Первый');
        const middle = findStepButton(root, 'Второй');
        const last = findStepButton(root, 'Третий');

        middle.focus();
        pressStepKey(middle, 'ArrowDown');
        await fixture.whenStable();
        expect(document.activeElement).toBe(last);
        middle.focus();
        pressStepKey(middle, 'ArrowUp');
        await fixture.whenStable();
        expect(document.activeElement).toBe(first);
        middle.focus();
        expect(pressStepKey(middle, 'ArrowRight').defaultPrevented).toBe(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(middle);
        pressStepKey(middle, 'Home');
        await fixture.whenStable();
        expect(document.activeElement).toBe(first);
        pressStepKey(first, 'End');
        await fixture.whenStable();
        expect(document.activeElement).toBe(last);
        pressStepKey(middle, 'Enter');
        await fixture.whenStable();
        expect(middle.getAttribute('aria-current')).toBe('step');
    });
});

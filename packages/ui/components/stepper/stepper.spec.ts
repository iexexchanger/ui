import { Component, ViewChild, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiStepperComponent,
    UiStepperItemComponent,
    UiStepperTriggerComponent,
} from '@ui/components/stepper';

/**
 * Keep step identity independent of its mutable number so renumbering can be tested without
 * recreating Angular components.
 */
interface TestStep {
    readonly id: string;
    readonly number: number;
    readonly disabled: boolean;
    readonly hideTrigger?: boolean;
}

/**
 * Build a nonlinear Stepper with reorderable and renumberable steps. Use a separate input to show
 * or hide only the triggers inside retained items.
 */
@Component({
    imports: [UiStepperComponent, UiStepperItemComponent, UiStepperTriggerComponent],
    template: `
        <ui-stepper [linear]="false">
            @for (entry of steps(); track entry.id) {
                <ui-stepper-item [step]="entry.number" [disabled]="entry.disabled">
                    @if (showTriggers() && !entry.hideTrigger) {
                        <ui-stepper-trigger>{{ entry.id }}</ui-stepper-trigger>
                    }
                </ui-stepper-item>
            }
        </ui-stepper>
    `,
})
class StepperHost {
    @ViewChild(UiStepperComponent, { static: true })
    private stepperQuery: UiStepperComponent | undefined;
    readonly showTriggers = signal(true);
    readonly steps = signal<readonly TestStep[]>([
        { id: 'A', number: 1, disabled: false },
        { id: 'B', number: 2, disabled: false },
        { id: 'C', number: 4, disabled: false },
    ]);

    /**
     * Find the mounted root in the JIT fixture and verify that it exists.
     */
    stepper(): UiStepperComponent {
        if (!this.stepperQuery) {
            throw new Error('Missing Stepper root.');
        }
        return this.stepperQuery;
    }
}

/**
 * Find a native step button by its stable label. Report a missing trigger clearly in lifecycle
 * regression tests.
 */
function stepButton(root: HTMLElement, label: string): HTMLButtonElement {
    const result = Array.from(root.querySelectorAll('button')).find(
        (button) => button.textContent?.trim() === label,
    );
    if (!result) {
        throw new Error(`Missing step button labeled ${label}.`);
    }
    return result;
}

/**
 * Dispatch a regular navigation key and check the result after the zoneless render.
 */
function pressStep(button: HTMLButtonElement, key: string): void {
    button.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

describe('Stepper numbering, focus, and dynamic registration', () => {
    it('keeps existing items when inserting and renumbering steps together', async () => {
        const fixture = TestBed.createComponent(StepperHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const originalA = stepButton(root, 'A');
        fixture.componentInstance.steps.set([
            { id: 'New', number: 1, disabled: false },
            { id: 'A', number: 2, disabled: false },
            { id: 'B', number: 3, disabled: false },
            { id: 'C', number: 4, disabled: false },
        ]);
        await fixture.whenStable();
        expect(stepButton(root, 'A')).toBe(originalA);
        expect(fixture.componentInstance.stepper().totalSteps()).toBe(4);
        expect(fixture.componentInstance.stepper().canActivateStep(2)).toBe(true);
        originalA.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.stepper().value()).toBe(2);
        fixture.componentInstance.steps.update((steps) => [...steps].reverse());
        await fixture.whenStable();
        expect(stepButton(root, 'A')).toBe(originalA);
        expect(originalA.getAttribute('aria-current')).toBe('step');
        expect(fixture.componentInstance.stepper().totalSteps()).toBe(4);
        originalA.focus();
        pressStep(originalA, 'Home');
        await fixture.whenStable();
        expect(document.activeElement).toBe(stepButton(root, 'New'));
        fixture.componentInstance.steps.update((steps) => steps.filter((step) => step.id !== 'New'));
        await fixture.whenStable();
        expect(fixture.componentInstance.stepper().totalSteps()).toBe(3);
        expect(fixture.componentInstance.stepper().canActivateStep(2)).toBe(true);
        expect(originalA.getAttribute('aria-current')).toBe('step');
    });

    it('updates a retained item\'s number and removes only its own registration', async () => {
        const fixture = TestBed.createComponent(StepperHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const originalButton = stepButton(root, 'A');
        fixture.componentInstance.steps.update((steps) =>
            steps.map((step) => step.id === 'A' ? { ...step, number: 3 } : step),
        );
        await fixture.whenStable();
        expect(stepButton(root, 'A')).toBe(originalButton);
        originalButton.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.stepper().value()).toBe(3);
        expect(originalButton.getAttribute('aria-current')).toBe('step');

        originalButton.focus();
        pressStep(originalButton, 'ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(stepButton(root, 'C'));

        fixture.componentInstance.steps.update((steps) => steps.filter((step) => step.id !== 'A'));
        await fixture.whenStable();
        expect(fixture.componentInstance.stepper().totalSteps()).toBe(2);
        expect(fixture.componentInstance.stepper().canActivateStep(1)).toBe(false);
        expect(fixture.componentInstance.stepper().canActivateStep(3)).toBe(false);
    });

    it('preserves both items and their focus callbacks when swapping numbers simultaneously', async () => {
        const fixture = TestBed.createComponent(StepperHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentInstance.steps.set([
            { id: 'A', number: 2, disabled: false },
            { id: 'B', number: 1, disabled: false },
            { id: 'C', number: 4, disabled: false },
        ]);
        await fixture.whenStable();
        stepButton(root, 'A').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.stepper().value()).toBe(2);
        stepButton(root, 'A').focus();
        pressStep(stepButton(root, 'A'), 'Home');
        await fixture.whenStable();
        expect(document.activeElement).toBe(stepButton(root, 'B'));
        pressStep(stepButton(root, 'B'), 'ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(stepButton(root, 'A'));
        expect(fixture.componentInstance.stepper().totalSteps()).toBe(3);
    });

    it('moves Tab and arrow navigation to existing buttons when the active step loses its trigger', async () => {
        const fixture = TestBed.createComponent(StepperHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentInstance.steps.update((steps) =>
            steps.map((step) => ({ ...step, hideTrigger: step.id === 'A' })),
        );
        await fixture.whenStable();
        const firstVisible = stepButton(root, 'B');
        const last = stepButton(root, 'C');
        expect(firstVisible.tabIndex).toBe(0);
        last.focus();
        pressStep(last, 'ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(firstVisible);
        expect(fixture.componentInstance.stepper().currentStep()).toBe(1);

        fixture.componentInstance.steps.update((steps) =>
            steps.map((step) => ({ ...step, hideTrigger: false })),
        );
        await fixture.whenStable();
        expect(stepButton(root, 'A').tabIndex).toBe(0);
        expect(firstVisible.tabIndex).toBe(-1);
    });

    it('adds and removes a custom button through public root registration', async () => {
        const fixture = TestBed.createComponent(StepperHost);
        fixture.componentInstance.steps.update((steps) =>
            steps.map((step) => ({ ...step, hideTrigger: step.id === 'A' })),
        );
        await fixture.whenStable();

        const stepper = fixture.componentInstance.stepper();
        const focus = vi.fn();
        stepper.registerTriggerFocus(1, focus);
        await fixture.whenStable();
        stepper.focusRelativeStep(4, 'next');
        await fixture.whenStable();
        expect(focus).toHaveBeenCalledOnce();
        expect(stepper.getStepTabIndex(1)).toBe(0);

        stepper.unregisterTriggerFocus(1);
        await fixture.whenStable();
        expect(stepper.getStepTabIndex(2)).toBe(0);
    });

    it('checks completion at most once per step for each End press', async () => {
        const fixture = TestBed.createComponent(UiStepperComponent);
        await fixture.whenStable();
        const stepper = fixture.componentInstance;
        const stepCount = 64;
        let completedReads = 0;
        let focusedStep = 0;
        let firstIncomplete = stepCount;

        for (let step = 1; step <= stepCount; step += 1) {
            stepper.registerItem({
                step,
                disabled: () => false,
                completed: () => {
                    completedReads += 1;
                    return step !== firstIncomplete;
                },
                focus: () => { focusedStep = step; },
            });
        }
        await fixture.whenStable();
        completedReads = 0;
        stepper.focusRelativeStep(1, 'last');
        await fixture.whenStable();
        expect(focusedStep).toBe(stepCount);
        expect(completedReads).toBeLessThanOrEqual(stepCount);

        firstIncomplete = 3;
        stepper.focusRelativeStep(1, 'last');
        await fixture.whenStable();
        expect(focusedStep).toBe(3);
    });

    it('restores the focus callback after recreating only the trigger', async () => {
        const fixture = TestBed.createComponent(StepperHost);
        await fixture.whenStable();
        fixture.componentInstance.showTriggers.set(false);
        await fixture.whenStable();
        expect(fixture.componentInstance.stepper().totalSteps()).toBe(3);
        fixture.componentInstance.steps.update((steps) =>
            steps.map((step) => step.id === 'A' ? { ...step, number: 3 } : step),
        );
        fixture.componentInstance.showTriggers.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        stepButton(root, 'B').focus();
        pressStep(stepButton(root, 'B'), 'ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(stepButton(root, 'A'));
    });

    it('keeps a single available tab stop when the current step is disabled', async () => {
        const fixture = TestBed.createComponent(StepperHost);
        await fixture.whenStable();
        fixture.componentInstance.steps.update((steps) =>
            steps.map((step) => step.id === 'A' ? { ...step, disabled: true } : step),
        );
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(stepButton(root, 'A').disabled).toBe(true);
        expect(stepButton(root, 'A').tabIndex).toBe(-1);
        expect(stepButton(root, 'B').tabIndex).toBe(0);
        expect(root.querySelectorAll('button:not(:disabled)[tabindex="0"]')).toHaveLength(1);

        fixture.componentInstance.steps.update((steps) => steps.map((step) => ({ ...step, disabled: true })));
        await fixture.whenStable();
        expect(root.querySelectorAll('button[tabindex="0"]')).toHaveLength(0);
    });
});

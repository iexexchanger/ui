import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiStepperComponent,
    UiStepperItemComponent,
    UiStepperTriggerComponent,
} from '@ui/components/stepper';

/**
 * Separate step selection from completion of an intermediate action. Retain instances by key to
 * exercise reactive button updates.
 */
@Component({
    imports: [UiStepperComponent, UiStepperItemComponent, UiStepperTriggerComponent],
    template: `
        <ui-stepper [value]="current()" [linear]="true">
            @for (step of steps(); track step.id) {
                <ui-stepper-item [step]="step.number" [completed]="step.id !== 2 || completed()">
                    <ui-stepper-trigger>{{ step.id }}</ui-stepper-trigger>
                </ui-stepper-item>
            }
        </ui-stepper>
        <input />
    `,
})
class LinearStepperHost {
    readonly current = signal(1);
    readonly steps = signal([
        { id: 1, number: 1 },
        { id: 2, number: 2 },
        { id: 3, number: 3 },
    ]);
    readonly completed = signal(true);
}

describe('Stepper availability in linear mode', () => {
    it('returns focus to the selected step when an intermediate step becomes incomplete again', async () => {
        const fixture = TestBed.createComponent(LinearStepperHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const [first, second, third] = host.querySelectorAll('button');
        third.focus();
        await fixture.whenStable();
        expect(document.activeElement).toBe(third);
        expect(third.tabIndex).toBe(0);

        fixture.componentInstance.completed.set(false);
        await fixture.whenStable();
        expect(third.disabled).toBe(true);
        expect(third.tabIndex).toBe(-1);
        expect(second.disabled).toBe(false);
        expect(first.tabIndex).toBe(0);
        expect(first.getAttribute('aria-current')).toBe('step');
        expect(document.activeElement).toBe(first);

        fixture.componentInstance.completed.set(true);
        await fixture.whenStable();
        expect(third.disabled).toBe(false);
        expect(document.activeElement).toBe(first);
    });

    it('keeps focus in the user\'s field after leaving the newly disabled button', async () => {
        const fixture = TestBed.createComponent(LinearStepperHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const [first, , third] = host.querySelectorAll('button');
        const outside = host.querySelector('input');
        third.focus();
        await fixture.whenStable();
        outside?.focus();
        await fixture.whenStable();
        fixture.componentInstance.completed.set(false);
        await fixture.whenStable();
        expect(third.disabled).toBe(true);
        expect(first.tabIndex).toBe(0);
        expect(document.activeElement).toBe(outside);
    });

    it('updates selection and availability across 40 buttons with a linear number of reads', async () => {
        const fixture = TestBed.createComponent(LinearStepperHost);
        const count = 40;
        fixture.componentInstance.steps.set(
            Array.from({ length: count }, (_, index) => ({ id: index + 1, number: index + 1 })),
        );
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const root = fixture.debugElement
            .query(By.directive(UiStepperComponent))
            .injector.get(UiStepperComponent);
        const reads = root.getOrderedItems().map((item) => vi.spyOn(item, 'completed'));
        const order = vi.spyOn(root, 'getOrderedItems');
        try {
            fixture.componentInstance.current.set(2);
            await fixture.whenStable();
            expect(host.querySelector('[aria-current="step"]')?.textContent?.trim()).toBe('2');
            expect(host.querySelectorAll('button:enabled')).toHaveLength(count);
            // Allow one pass for button states and one for the linear navigation boundary.
            const total = reads.reduce((sum, read) => sum + read.mock.calls.length, 0);
            expect(total).toBeLessThanOrEqual(count * 2);
            expect(order.mock.calls.length).toBeLessThanOrEqual(2);
        } finally {
            order.mockRestore();
            for (const read of reads) {
                read.mockRestore();
            }
        }
    });

    it('updates the boundary and keyboard order when steps move or swap numbers', async () => {
        const fixture = TestBed.createComponent(LinearStepperHost);
        fixture.componentInstance.completed.set(false);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const [first, second, third] = host.querySelectorAll('button');
        expect(third.disabled).toBe(true);
        fixture.componentInstance.steps.set([
            { id: 2, number: 3 },
            { id: 3, number: 2 },
            { id: 1, number: 1 },
        ]);
        await fixture.whenStable();
        expect([...host.querySelectorAll('button')]).toEqual([second, third, first]);
        expect(third.disabled).toBe(false);
        first.focus();
        await fixture.whenStable();
        first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        await fixture.whenStable();
        expect(document.activeElement).toBe(third);
        third.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
        await fixture.whenStable();
        expect(document.activeElement).toBe(second);
    });

    it('rereads ordinary callbacks from manual registrations on every transition', async () => {
        const fixture = TestBed.createComponent(UiStepperComponent);
        await fixture.whenStable();
        const stepper = fixture.componentInstance;
        let completed = true;
        const focus = vi.fn();
        for (const step of [3, 1, 2]) {
            stepper.registerItem({
                step,
                completed: () => step !== 2 || completed,
                disabled: () => false,
                focus: () => focus(step),
            });
        }
        await fixture.whenStable();
        expect(stepper.canActivateStep(3)).toBe(true);
        completed = false;
        expect(stepper.canActivateStep(3)).toBe(false);
        stepper.focusRelativeStep(1, 'last');
        await fixture.whenStable();
        expect(focus).toHaveBeenCalledWith(2);
    });
});

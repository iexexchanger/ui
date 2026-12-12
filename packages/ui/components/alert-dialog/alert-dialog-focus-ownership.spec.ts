import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiAlertDialogComponent,
    UiAlertDialogContentComponent,
    UiAlertDialogTriggerComponent,
} from '@ui/components/alert-dialog';
import { UiDialogService } from '@ui/components/dialog';

/**
 * Provide a confirmation dialog, its trigger, and an independent button outside the dialog.
 */
@Component({
    imports: [UiAlertDialogComponent, UiAlertDialogContentComponent, UiAlertDialogTriggerComponent],
    template: `
        <ui-alert-dialog defaultOpen>
            <ui-alert-dialog-trigger>
                <button id="alert-focus-origin">Открыть подтверждение</button>
            </ui-alert-dialog-trigger>
            <ui-alert-dialog-content>
                <button id="alert-focus-action">Подтвердить</button>
            </ui-alert-dialog-content>
        </ui-alert-dialog>
        <button id="alert-focus-external">Внешнее действие</button>
    `,
})
class AlertFocusOwnershipHost {}

/**
 * The programmatic dialog above the confirmation has its own observable focus target.
 */
@Component({ template: '<button id="alert-focus-upper">Верхнее действие</button>' })
class AlertFocusUpperDialog {}

/**
 * Find a required button in the document, including CDK portals.
 *
 * @param selector Selector for the user’s focus target.
 * @returns The matching button.
 * @throws If the expected UI has not mounted.
 */
function alertFocusButton(selector: string): HTMLButtonElement {
    const button = document.querySelector<HTMLButtonElement>(selector);
    if (!button) {
        throw new Error(`Missing AlertDialog focus target matching ${selector}.`);
    }
    return button;
}

/**
 * Advance the 100 ms exit transition without waiting in real time.
 *
 * @param fixture Angular view that owns the confirmation dialog.
 */
async function finishAlertExit(fixture: ComponentFixture<AlertFocusOwnershipHost>): Promise<void> {
    await fixture.whenStable();
    await vi.advanceTimersByTimeAsync(100);
    await fixture.whenStable();
}

describe('AlertDialog focus restoration', () => {
    afterEach(() => vi.useRealTimers());

    it('preserves focus in a separate Dialog when the confirmation underneath closes', async () => {
        const fixture = TestBed.createComponent(AlertFocusOwnershipHost);
        await fixture.whenStable();
        const alert = fixture.debugElement
            .query(By.directive(UiAlertDialogComponent))
            .injector.get(UiAlertDialogComponent);
        const upper = TestBed.inject(UiDialogService).open(AlertFocusUpperDialog, {
            autoFocus: false,
        });
        await fixture.whenStable();
        const action = alertFocusButton('#alert-focus-upper');
        action.focus();
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

        alert.closeDialog();
        await finishAlertExit(fixture);

        expect(upper.isClosed()).toBe(false);
        expect(document.activeElement).toBe(action);
        upper.dispose();
    });

    it('keeps focus on the external button selected during exit', async () => {
        const fixture = TestBed.createComponent(AlertFocusOwnershipHost);
        await fixture.whenStable();
        const alert = fixture.debugElement
            .query(By.directive(UiAlertDialogComponent))
            .injector.get(UiAlertDialogComponent);
        alertFocusButton('#alert-focus-action').focus();
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
        alert.closeDialog();
        await fixture.whenStable();
        const external = alertFocusButton('#alert-focus-external');
        external.focus();

        await finishAlertExit(fixture);

        expect(document.activeElement).toBe(external);
    });

    it.each(['panel', 'document'] as const)(
        'returns focus from %s to the trigger',
        async (location) => {
            const fixture = TestBed.createComponent(AlertFocusOwnershipHost);
            await fixture.whenStable();
            const alert = fixture.debugElement
                .query(By.directive(UiAlertDialogComponent))
                .injector.get(UiAlertDialogComponent);
            const action = alertFocusButton('#alert-focus-action');
            action.focus();
            if (location === 'document') {
                action.blur();
            }
            vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

            alert.closeDialog();
            await finishAlertExit(fixture);

            expect(document.activeElement).toBe(alertFocusButton('#alert-focus-origin'));
        },
    );
});

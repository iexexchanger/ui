import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogFooterComponent,
    UiDialogService,
    UiDialogTitleComponent,
} from '@ui/components/dialog';

/**
 * The footer opts into a close action independently of the corner button. Its host form
 * makes a missing button type observable through native submission.
 */
@Component({
    imports: [UiDialogTitleComponent, UiDialogFooterComponent],
    template: `
        <ui-dialog-title>Preferences</ui-dialog-title>
        <form>
            <ui-dialog-footer showCloseButton>
                <button type="submit">Apply</button>
            </ui-dialog-footer>
        </form>
    `,
})
class FooterContent {}

/**
 * Keeps an ordinary footer open behind the service dialog to check that each action closes
 * only the dialog that provided its context.
 */
@Component({
    imports: [UiDialogComponent, UiDialogContentComponent, UiDialogFooterComponent],
    template: `
        <ui-dialog id="lower" defaultOpen>
            <ui-dialog-content>
                <ui-dialog-footer><button type="button">Keep editing</button></ui-dialog-footer>
            </ui-dialog-content>
        </ui-dialog>
    `,
})
class FooterHost {}

/**
 * The built-in action is optional and must use the same dialog context as a projected close
 * button, including when the content belongs to a service portal.
 */
it('appends a non-submitting footer close button only when requested', async (): Promise<void> => {
    const fixture = TestBed.createComponent(FooterHost);
    await fixture.whenStable();
    const lower = document.getElementById('lower-content');
    expect(lower?.querySelectorAll('ui-dialog-footer button')).toHaveLength(1);
    const dialog = TestBed.inject(UiDialogService).open(FooterContent, {
        id: 'upper',
        showCloseButton: false,
    });
    try {
        await fixture.whenStable();
        const actions = document.querySelectorAll<HTMLButtonElement>('#upper-content button');
        expect(actions).toHaveLength(2);
        expect(actions[0].type).toBe('submit');
        expect(actions[1].type).toBe('button');
        // Only advance the RxJS exit timer. Angular still schedules its own renders.
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
        actions[1].click();
        await fixture.whenStable();
        expect(dialog.isClosed()).toBe(false);
        await vi.advanceTimersByTimeAsync(100);
        await fixture.whenStable();
        expect(dialog.isClosed()).toBe(true);
        expect(document.getElementById('upper-content')).toBeNull();
        expect(lower?.isConnected).toBe(true);
        expect(lower?.hasAttribute('inert')).toBe(false);
    } finally {
        dialog.dispose();
        vi.useRealTimers();
    }
});

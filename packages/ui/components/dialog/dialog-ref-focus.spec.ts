import { Overlay } from '@angular/cdk/overlay';
import { Component, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDialogService } from '@ui/components/dialog';

/**
 * Provide an accessible focus target inside the programmatic dialog. Disable autofocus so tests can
 * explicitly control where the user moves focus.
 */
@Component({ template: '<button>Действие диалога</button>' })
class DialogRefFocusContent {}

/**
 * Provide the original trigger and a second external element for testing focus restoration.
 */
@Component({
    template: '<button id="dialog-origin">Открыть</button><button id="other-action">Другое действие</button>',
})
class DialogRefFocusHost {}

/**
 * Find a required focus target in the test document.
 *
 * @param selector CSS selector for an external button or dialog content.
 * @returns The matching element.
 * @throws If the expected part of the fixture is unmounted.
 */
function element(selector: string): HTMLElement {
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) {
        throw new Error(`No focus target matches ${selector}.`);
    }
    return target;
}

afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('UiDialogRef focus restoration across dialogs', () => {
    it.each(['closeAll', 'destroy'] as const)('returns focus to the opener when nested dialogs close together via %s', async (operation) => {
        const fixture = TestBed.createComponent(DialogRefFocusHost);
        await fixture.whenStable();
        const origin = element('#dialog-origin');
        origin.focus();
        const owner = Injector.create({ providers: [UiDialogService], parent: TestBed.inject(Injector) });
        const service = owner.get(UiDialogService);
        service.open(DialogRefFocusContent, { id: 'parent-dialog', autoFocus: false });
        await fixture.whenStable();
        element('#parent-dialog-content button').focus();
        service.open(DialogRefFocusContent, { id: 'child-dialog', autoFocus: false });
        await fixture.whenStable();
        element('#child-dialog-content button').focus();

        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
        if (operation === 'destroy') {
            owner.destroy();
        } else {
            service.closeAll();
        }
        await vi.runAllTimersAsync();
        await fixture.whenStable();

        expect(service.getOpenDialogs()).toHaveLength(0);
        if (operation === 'closeAll') owner.destroy();
        expect(document.activeElement).toBe(origin);
    });

    it.each(['dispose', 'close', 'external-overlay-dispose'] as const)(
        'keeps focus in the top dialog when %s affects the lower one',
        async (method) => {
            const fixture = TestBed.createComponent(DialogRefFocusHost);
            await fixture.whenStable();
            element('#dialog-origin').focus();
            const createOverlay = vi.spyOn(TestBed.inject(Overlay), 'create');
            const service = TestBed.inject(UiDialogService);
            const lower = service.open(DialogRefFocusContent, { id: 'lower-dialog', autoFocus: false });
            await fixture.whenStable();
            element('#lower-dialog-content button').focus();
            const upper = service.open(DialogRefFocusContent, { id: 'upper-dialog', autoFocus: false });
            await fixture.whenStable();
            const upperAction = element('#upper-dialog-content button');
            upperAction.focus();
            vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

            if (method === 'external-overlay-dispose') {
                const created = createOverlay.mock.results[0];
                if (created?.type !== 'return') {
                    throw new Error('The lower dialog did not create an OverlayRef.');
                }
                created.value.dispose();
            } else {
                lower[method]();
            }
            await vi.advanceTimersByTimeAsync(240);
            await fixture.whenStable();

            expect(lower.isClosed()).toBe(true);
            expect(upper.isClosed()).toBe(false);
            expect(document.activeElement).toBe(upperAction);
            upper.dispose();
        },
    );

    it('returns focus from the top dialog to its parent and then to the original button', async () => {
        const fixture = TestBed.createComponent(DialogRefFocusHost);
        await fixture.whenStable();
        const origin = element('#dialog-origin');
        origin.focus();
        const service = TestBed.inject(UiDialogService);
        const lower = service.open(DialogRefFocusContent, { id: 'lower-dialog', autoFocus: false });
        await fixture.whenStable();
        const lowerAction = element('#lower-dialog-content button');
        lowerAction.focus();
        const upper = service.open(DialogRefFocusContent, { id: 'upper-dialog', autoFocus: false });
        await fixture.whenStable();
        element('#upper-dialog-content button').focus();

        upper.dispose();
        await fixture.whenStable();
        expect(document.activeElement).toBe(lowerAction);
        lower.dispose();
        await fixture.whenStable();
        expect(document.activeElement).toBe(origin);
    });

    it('preserves external focus chosen before programmatic close', async () => {
        const fixture = TestBed.createComponent(DialogRefFocusHost);
        await fixture.whenStable();
        element('#dialog-origin').focus();
        const dialog = TestBed.inject(UiDialogService).open(DialogRefFocusContent, { autoFocus: false });
        await fixture.whenStable();
        const external = element('#other-action');
        external.focus();

        dialog.dispose();
        await fixture.whenStable();

        expect(document.activeElement).toBe(external);
    });

    it('preserves the user\'s external focus when the CDK overlay is disposed externally', async () => {
        const fixture = TestBed.createComponent(DialogRefFocusHost);
        await fixture.whenStable();
        element('#dialog-origin').focus();
        const createOverlay = vi.spyOn(TestBed.inject(Overlay), 'create');
        const dialog = TestBed.inject(UiDialogService).open(DialogRefFocusContent, {
            id: 'externally-disposed-dialog',
            autoFocus: false,
        });
        await fixture.whenStable();
        const external = element('#other-action');
        external.focus();
        const created = createOverlay.mock.results[0];
        if (created?.type !== 'return') {
            throw new Error('The dialog did not create an OverlayRef.');
        }

        created.value.dispose();
        await fixture.whenStable();

        expect(dialog.isClosed()).toBe(true);
        expect(document.activeElement).toBe(external);
    });

    it('restores the original focus after the closing panel loses focus to body', async () => {
        const fixture = TestBed.createComponent(DialogRefFocusHost);
        await fixture.whenStable();
        const origin = element('#dialog-origin');
        origin.focus();
        const dialog = TestBed.inject(UiDialogService).open(DialogRefFocusContent, {
            id: 'closing-dialog',
            autoFocus: false,
        });
        await fixture.whenStable();
        const action = element('#closing-dialog-content button');
        action.focus();
        action.blur();
        expect(document.activeElement).toBe(document.body);

        dialog.dispose();
        await fixture.whenStable();

        expect(document.activeElement).toBe(origin);
    });

    it('respects an explicit opt-out of focus restoration for a standalone dialog', async () => {
        const fixture = TestBed.createComponent(DialogRefFocusHost);
        await fixture.whenStable();
        const origin = element('#dialog-origin');
        origin.focus();
        const dialog = TestBed.inject(UiDialogService).open(DialogRefFocusContent, {
            id: 'no-restore-dialog',
            autoFocus: false,
            restoreFocus: false,
        });
        await fixture.whenStable();
        element('#no-restore-dialog-content button').focus();

        dialog.dispose();
        await fixture.whenStable();

        expect(document.activeElement).not.toBe(origin);
    });
});

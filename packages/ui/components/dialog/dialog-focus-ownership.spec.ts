import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogService,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';

/**
 * Render a lower-level primitive dialog and an independent action outside it. Advance the initial
 * opening frame before choosing a focus target.
 */
@Component({
    imports: [
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogTriggerDirective,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
    ],
    template: `
        <button id="primitive-external">Внешнее действие</button>
        <ui-dialog defaultOpen>
            <button id="primitive-origin" uiDialogTrigger>Открыть нижнее окно</button>
            <ui-dialog-content>
                <button id="primitive-action">Действие нижнего окна</button>
                <ui-popover>
                    <button id="primitive-popover-trigger" uiPopoverTrigger>
                        Открыть дочернюю панель
                    </button>
                    <ui-popover-content>
                        <button id="primitive-popover-action">Действие дочерней панели</button>
                        <ui-popover>
                            <button id="primitive-nested-trigger" uiPopoverTrigger>
                                Открыть второй уровень
                            </button>
                            <ui-popover-content>
                                <button id="primitive-nested-action">
                                    Действие второго уровня
                                </button>
                            </ui-popover-content>
                        </ui-popover>
                    </ui-popover-content>
                </ui-popover>
            </ui-dialog-content>
        </ui-dialog>
    `,
})
class PrimitiveDialogFocusHost {}

/**
 * Provide a separate focus target in the topmost programmatic dialog.
 */
@Component({
    template: `
        <button id="upper-dialog-action">Действие верхнего окна</button>
        <button id="upper-dialog-next">Next section</button>
    `,
})
class UpperDialogFocusContent {}

/**
 * Find a required button in the document or a CDK portal.
 *
 * @param selector Selector for the keyboard focus target.
 * @returns The mounted button.
 * @throws If the fixture did not create the expected target.
 */
function focusButton(selector: string): HTMLButtonElement {
    const button = document.querySelector<HTMLButtonElement>(selector);
    if (!button) {
        throw new Error(`No focus target matches ${selector}.`);
    }
    return button;
}

/**
 * Finish opening before the test moves focus manually. Mock only the animation frame so Angular
 * scheduling and whenStable still use real tasks without arbitrary delays.
 *
 * @returns A stable fixture after initial autofocus.
 */
async function createFocusFixture(): Promise<ComponentFixture<PrimitiveDialogFocusHost>> {
    const fixture = TestBed.createComponent(PrimitiveDialogFocusHost);
    await fixture.whenStable();
    await vi.advanceTimersToNextFrame();
    await fixture.whenStable();
    return fixture;
}

describe('Primitive Dialog focus restoration', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    });
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.useRealTimers();
    });
    /**
     * A user can already reach the second control between the panel mount and its
     * opening frame. A delayed default must not replace their chosen focus target.
     */
    it('keeps an early focus choice in the declarative panel', async (): Promise<void> => {
        const fixture = TestBed.createComponent(PrimitiveDialogFocusHost);
        await fixture.whenStable();
        const selected = focusButton('#primitive-popover-trigger');
        selected.focus();
        expect(document.activeElement).toBe(selected);
        await vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        expect(document.activeElement).toBe(selected);
    });

    /**
     * A service dialog can also receive focus from its content before the first frame.
     */
    it('keeps an early focus choice in the service panel', async (): Promise<void> => {
        const fixture = await createFocusFixture();
        const upper = TestBed.inject(UiDialogService).open(UpperDialogFocusContent);
        try {
            await fixture.whenStable();
            const selected = focusButton('#upper-dialog-next');
            selected.focus();
            expect(document.activeElement).toBe(selected);
            await vi.advanceTimersToNextFrame();
            await fixture.whenStable();
            expect(document.activeElement).toBe(selected);
        } finally {
            upper.dispose();
        }
    });

    /**
     * A second dialog may open before the first animation frame runs. The lower dialog
     * must respect the focus chosen in the newer window even if it disables autofocus.
     */
    it('leaves focus in a newer window during the opening frame', async (): Promise<void> => {
        const fixture = TestBed.createComponent(PrimitiveDialogFocusHost);
        await fixture.whenStable();
        const upper = TestBed.inject(UiDialogService).open(UpperDialogFocusContent, {
            autoFocus: false,
        });
        try {
            await fixture.whenStable();
            const selected = focusButton('#upper-dialog-action');
            selected.focus();
            expect(document.activeElement).toBe(selected);
            await vi.advanceTimersToNextFrame();
            await fixture.whenStable();
            expect(document.activeElement).toBe(selected);
        } finally {
            upper.dispose();
        }
    });

    it('keeps focus in the top service dialog when the lower dialog closes', async () => {
        const fixture = await createFocusFixture();
        const lower = fixture.debugElement
            .query(By.directive(UiDialogComponent))
            .injector.get(UiDialogComponent);
        const upper = TestBed.inject(UiDialogService).open(UpperDialogFocusContent, {
            autoFocus: false,
        });
        await fixture.whenStable();
        const action = focusButton('#upper-dialog-action');
        action.focus();

        lower.closeDialog();
        await fixture.whenStable();

        expect(lower.isOpen()).toBe(false);
        expect(upper.isClosed()).toBe(false);
        expect(document.activeElement).toBe(action);
        upper.dispose();
    });

    it.each(['child', 'grandchild'] as const)(
        'restores focus from a logical descendant with its own portal for %s',
        async (depth) => {
            const fixture = await createFocusFixture();
            const dialog = fixture.debugElement
                .query(By.directive(UiDialogComponent))
                .injector.get(UiDialogComponent);
            focusButton('#primitive-popover-trigger').click();
            await fixture.whenStable();
            if (depth === 'grandchild') {
                focusButton('#primitive-nested-trigger').click();
                await fixture.whenStable();
            }
            const action = focusButton(
                depth === 'child' ? '#primitive-popover-action' : '#primitive-nested-action',
            );
            action.focus();
            expect(document.activeElement).toBe(action);

            dialog.closeDialog();
            await fixture.whenStable();

            expect(document.activeElement).toBe(focusButton('#primitive-origin'));
        },
    );

    it('preserves external focus chosen before programmatic close', async () => {
        const fixture = await createFocusFixture();
        const dialog = fixture.debugElement
            .query(By.directive(UiDialogComponent))
            .injector.get(UiDialogComponent);
        const external = focusButton('#primitive-external');
        external.focus();

        dialog.closeDialog();
        await fixture.whenStable();

        expect(document.activeElement).toBe(external);
    });

    it('rechecks focus after a synchronous consumer action', async () => {
        const fixture = await createFocusFixture();
        const dialog = fixture.debugElement
            .query(By.directive(UiDialogComponent))
            .injector.get(UiDialogComponent);
        focusButton('#primitive-action').focus();
        const external = focusButton('#primitive-external');

        dialog.closeDialog();
        external.focus();
        await fixture.whenStable();

        expect(document.activeElement).toBe(external);
    });

    it.each(['panel', 'document'] as const)(
        'returns focus to the trigger from %s on normal close',
        async (location) => {
            const fixture = await createFocusFixture();
            const dialog = fixture.debugElement
                .query(By.directive(UiDialogComponent))
                .injector.get(UiDialogComponent);
            const action = focusButton('#primitive-action');
            action.focus();
            if (location === 'document') {
                action.blur();
                expect(document.activeElement).toBe(document.body);
            }

            dialog.closeDialog();
            await fixture.whenStable();

            expect(document.activeElement).toBe(focusButton('#primitive-origin'));
        },
    );

    it('respects an explicit opt-out of focus restoration', async () => {
        const fixture = await createFocusFixture();
        const dialog = fixture.debugElement
            .query(By.directive(UiDialogComponent))
            .injector.get(UiDialogComponent);
        focusButton('#primitive-action').focus();

        dialog.closeDialog({ restoreFocus: false });
        await fixture.whenStable();

        expect(document.activeElement).not.toBe(focusButton('#primitive-origin'));
    });

    it('cancels deferred focus restoration when the dialog reopens immediately', async () => {
        const fixture = await createFocusFixture();
        const dialog = fixture.debugElement
            .query(By.directive(UiDialogComponent))
            .injector.get(UiDialogComponent);
        const action = focusButton('#primitive-action');
        action.focus();

        dialog.closeDialog();
        dialog.openDialog();
        await fixture.whenStable();

        expect(dialog.isOpen()).toBe(true);
        expect(document.activeElement).toBe(action);
    });
});

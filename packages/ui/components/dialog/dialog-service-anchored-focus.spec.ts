import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDialogService } from '@ui/components/dialog';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';

/**
 * Open an anchored portal from a programmatic dialog. Focus inside the detached portal still
 * belongs to the closing dialog.
 */
@Component({
    imports: [UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover>
            <button id="service-child-trigger" uiPopoverTrigger>Открыть подробности</button>
            <ui-popover-content>
                <button id="service-child-action">Действие</button>
            </ui-popover-content>
        </ui-popover>
    `,
})
class AnchoredDialogContent {}

/**
 * Provide a stable external focus target that survives overlay teardown.
 */
@Component({ template: '<button id="service-anchored-origin">Открыть окно</button>' })
class AnchoredDialogOwner {}

/**
 * Find the actual focus target in the document or child portal.
 *
 * @param selector Selector for the expected test button.
 */
function requiredFocusButton(selector: string): HTMLButtonElement {
    const button = document.querySelector<HTMLButtonElement>(selector);
    if (!button) throw new Error(`No button matches ${selector}.`);
    return button;
}

afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
});

describe('Service Dialog focus restoration from anchored descendants', () => {
    it.each(['dispose', 'close'] as const)(
        'returns focus from a child Popover to the owner after %s',
        async (mode) => {
            const fixture = TestBed.createComponent(AnchoredDialogOwner);
            await fixture.whenStable();
            const origin = requiredFocusButton('#service-anchored-origin');
            origin.focus();
            const dialog = TestBed.inject(UiDialogService).open<AnchoredDialogContent, string>(
                AnchoredDialogContent,
                { autoFocus: false },
            );
            const closed = vi.fn();
            dialog.afterClosed().subscribe(closed);
            await fixture.whenStable();
            requiredFocusButton('#service-child-trigger').click();
            await fixture.whenStable();
            const action = requiredFocusButton('#service-child-action');
            action.focus();
            expect(document.activeElement).toBe(action);

            if (mode === 'close') {
                vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
                dialog.close('Готово');
                await fixture.whenStable();
                await vi.advanceTimersByTimeAsync(240);
            } else {
                dialog.dispose('Готово');
            }
            await fixture.whenStable();

            expect(document.activeElement).toBe(origin);
            expect(document.querySelector('#service-child-action')).toBeNull();
            expect(closed).toHaveBeenCalledExactlyOnceWith('Готово');
        },
    );
});

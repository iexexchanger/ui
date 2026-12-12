import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogService,
    UiDialogTitleComponent,
} from '@ui/components/dialog';

/**
 * Place inaccessible branches before the first available action. Use the same template for
 * programmatic and declarative dialogs.
 */
@Component({
    selector: 'dialog-focus-content',
    imports: [UiDialogTitleComponent],
    template: `
        <ui-dialog-title>Настройки диалога</ui-dialog-title>
        <div hidden><button>Скрытое действие</button></div>
        <div inert><button>Неактивная ветвь</button></div>
        <fieldset disabled><button>Заблокированная группа</button></fieldset>
        <button tabindex="-1">Вне порядка Tab</button>
        <button data-focus-target>Доступное действие</button>
    `,
})
class DialogFocusContent {}

/**
 * Open the same actions declaratively without UiDialogService to catch differences in initial focus
 * behavior.
 */
@Component({
    imports: [UiDialogComponent, UiDialogContentComponent, DialogFocusContent],
    template: `
        <ui-dialog defaultOpen>
            <ui-dialog-content>
                <dialog-focus-content />
            </ui-dialog-content>
        </ui-dialog>
    `,
})
class DeclarativeDialogFocusHost {}

describe('Initial dialog focus', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(HTMLElement.prototype, 'scrollTo').mockImplementation(() => undefined);

        /*
         * jsdom does not calculate layout. Give every node nonzero bounds so the component itself
         * checks hidden, inert, disabled, and tabindex.
         */
        vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
            0: new DOMRect(0, 0, 100, 40),
            length: 1,
            item: (index: number): DOMRect | null => index === 0 ? new DOMRect(0, 0, 100, 40) : null,
            *[Symbol.iterator](): ArrayIterator<DOMRect> {
                yield new DOMRect(0, 0, 100, 40);
            },
        });
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('skips inaccessible branches in a declarative dialog', async () => {
        const fixture = TestBed.createComponent(DeclarativeDialogFocusHost);
        fixture.detectChanges();
        await vi.advanceTimersByTimeAsync(100);

        expect(document.activeElement).toBe(document.querySelector('[data-focus-target]'));
    });

    it('skips inaccessible branches in a programmatic dialog', async () => {
        const service = TestBed.inject(UiDialogService);
        const ref = service.open(DialogFocusContent);
        TestBed.tick();
        await vi.advanceTimersByTimeAsync(100);

        expect(document.activeElement).toBe(document.querySelector('[data-focus-target]'));
        ref.dispose();
    });
});

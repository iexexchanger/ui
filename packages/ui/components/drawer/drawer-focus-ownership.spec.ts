import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiDrawerComponent,
    UiDrawerContentComponent,
    UiDrawerTriggerDirective,
} from '@ui/components/drawer';
import {
    UiSheetComponent,
    UiSheetContentComponent,
    UiSheetTriggerDirective,
} from '@ui/components/sheet';
import { UiDialogService } from '@ui/components/dialog';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';

/**
 * Leave the page behind a nonmodal drawer interactive. Moving focus to an external button should
 * close the drawer and keep that button focused.
 */
@Component({
    imports: [
        UiDrawerComponent,
        UiDrawerContentComponent,
        UiDrawerTriggerDirective,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
    ],
    template: `
        <ui-drawer [(open)]="opened" [modal]="false">
            <button uiDrawerTrigger id="focus-owner-origin">Открыть</button>
            <ui-drawer-content [initialFocus]="false">
                <button id="focus-owner-action">Действие</button>
                <ui-popover>
                    <button id="focus-owned-child-trigger" uiPopoverTrigger>Подробности</button>
                    <ui-popover-content>
                        <button id="focus-owned-child-action">Дочернее действие</button>
                    </ui-popover-content>
                </ui-popover>
            </ui-drawer-content>
        </ui-drawer>
        <button id="focus-owner-external">Внешнее действие</button>
    `,
})
class NonModalDrawerFocusHost {
    readonly opened = signal<boolean | null>(true);
}

/**
 * Check the same focus boundary through the thin Sheet wrapper. Both public APIs should follow the
 * shared controller's focus policy.
 */
@Component({
    imports: [
        UiSheetComponent,
        UiSheetContentComponent,
        UiSheetTriggerDirective,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
    ],
    template: `
        <ui-sheet [(open)]="opened" [modal]="false">
            <button uiSheetTrigger id="focus-owner-origin">Открыть</button>
            <ui-sheet-content [initialFocus]="false">
                <button id="focus-owner-action">Действие</button>
                <ui-popover>
                    <button id="focus-owned-child-trigger" uiPopoverTrigger>Подробности</button>
                    <ui-popover-content>
                        <button id="focus-owned-child-action">Дочернее действие</button>
                    </ui-popover-content>
                </ui-popover>
            </ui-sheet-content>
        </ui-sheet>
        <button id="focus-owner-external">Внешнее действие</button>
    `,
})
class NonModalSheetFocusHost {
    readonly opened = signal<boolean | null>(true);
}

/**
 * Provide a separate focus region above the closing panel.
 */
@Component({ template: '<button id="focus-independent-action">Независимое окно</button>' })
class IndependentDrawerDialog {}

/**
 * Find the actual button, even inside a CDK portal.
 *
 * @param selector Selector for the required focus target.
 */
function focusOwnerButton(selector: string): HTMLButtonElement {
    const button = document.querySelector<HTMLButtonElement>(selector);
    if (!button) throw new Error(`No button matches ${selector}.`);
    return button;
}

afterEach(() => TestBed.resetTestingModule());

describe('External focus with nonmodal Drawer and Sheet panels', () => {
    it.each(['drawer', 'sheet'] as const)(
        'keeps the chosen external action focused after focus leaves %s',
        async (kind) => {
            const host = kind === 'drawer' ? NonModalDrawerFocusHost : NonModalSheetFocusHost;
            const fixture = TestBed.createComponent(host);
            await fixture.whenStable();
            focusOwnerButton('#focus-owner-action').focus();
            const external = focusOwnerButton('#focus-owner-external');

            external.focus();
            await fixture.whenStable();

            expect(fixture.componentInstance.opened()).toBe(false);
            expect(document.activeElement).toBe(external);
        },
    );

    it.each(['drawer', 'sheet'] as const)(
        'returns focus to the trigger from a Popover in a child portal for %s',
        async (kind) => {
            const host = kind === 'drawer' ? NonModalDrawerFocusHost : NonModalSheetFocusHost;
            const fixture = TestBed.createComponent(host);
            await fixture.whenStable();
            focusOwnerButton('#focus-owned-child-trigger').click();
            await fixture.whenStable();
            focusOwnerButton('#focus-owned-child-action').focus();
            fixture.componentInstance.opened.set(false);
            await fixture.whenStable();
            expect(document.activeElement).toBe(focusOwnerButton('#focus-owner-origin'));
        },
    );

    it('keeps focus in an independent Dialog when the panel below it closes', async () => {
        const fixture = TestBed.createComponent(NonModalDrawerFocusHost);
        await fixture.whenStable();
        const dialog = TestBed.inject(UiDialogService).open(IndependentDrawerDialog, {
            autoFocus: false,
        });
        await fixture.whenStable();
        const action = focusOwnerButton('#focus-independent-action');
        action.focus();
        fixture.componentInstance.opened.set(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(action);
        expect(dialog.isClosed()).toBe(false);
        dialog.dispose();
    });
});

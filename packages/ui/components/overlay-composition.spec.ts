import { Component, getDebugNode } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiDialogComponent, UiDialogContentComponent, UiDialogTitleComponent } from '@ui/components/dialog';
import { UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective } from '@ui/components/popover';

@Component({
    selector: 'overlay-composition-host',
    imports: [
        UiDialogComponent, UiDialogContentComponent, UiDialogTitleComponent,
        UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective,
    ],
    template: `
        <ui-dialog defaultOpen>
            <ui-dialog-content>
                <ui-dialog-title>Родительский диалог</ui-dialog-title>
                <ui-popover>
                    <button uiPopoverTrigger>Открыть дочернюю панель</button>
                    <ui-popover-content>
                        <button id="nested-popover-action">Действие внутри панели</button>
                    </ui-popover-content>
                </ui-popover>
            </ui-dialog-content>
        </ui-dialog>
    `,
})
class OverlayCompositionHost {}

interface OpenedOverlays {
    readonly fixture: ComponentFixture<OverlayCompositionHost>;
    readonly dialog: UiDialogComponent;
    readonly popover: UiPopoverComponent;
    readonly childButton: HTMLButtonElement;
}

beforeEach(() => {
    // Mock only the scrolling methods missing from jsdom. Keep Angular components, CDK portals, and
    // event handlers intact.
    vi.spyOn(HTMLElement.prototype, 'scrollTo').mockImplementation(() => undefined);
    vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

/** Open a portal and confirm that it renders outside its parent's DOM. */
async function openNestedOverlays(): Promise<OpenedOverlays> {
    const fixture = TestBed.createComponent(OverlayCompositionHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const dialog = fixture.debugElement.query(By.directive(UiDialogComponent)).injector.get(UiDialogComponent);
    const popoverElement = document.querySelector<HTMLElement>('ui-popover');
    const popover = popoverElement ? getDebugNode(popoverElement)?.injector.get(UiPopoverComponent) : undefined;
    if (!popover) {
        throw new Error('Missing child panel component.');
    }
    const trigger = document.querySelector<HTMLButtonElement>('[uiPopoverTrigger]');
    if (!trigger) {
        throw new Error('Missing button for opening the child panel.');
    }

    expect(dialog.isOpen()).toBe(true);
    trigger.click();
    await fixture.whenStable();

    const childButton = document.querySelector<HTMLButtonElement>('#nested-popover-action');
    if (!childButton) {
        throw new Error('Missing child panel content.');
    }
    expect(root.contains(childButton)).toBe(false);
    return { fixture, dialog, popover, childButton };
}

describe('Nested overlay behavior', () => {
    it('keeps the parent dialog open on a press inside the child panel', async () => {
        const { fixture, dialog, childButton } = await openNestedOverlays();
        childButton.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await fixture.whenStable();
        expect(dialog.isOpen()).toBe(true);
    });

    it('closes the child panel on Escape and keeps the parent dialog open', async () => {
        const { fixture, dialog, childButton, popover } = await openNestedOverlays();
        childButton.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape', bubbles: true, cancelable: true,
        }));
        await fixture.whenStable();
        expect(dialog.isOpen()).toBe(true);
        expect(popover.isOpen()).toBe(false);
    });

    it('lets the parent handle a new Escape before the closed Popover renders', async () => {
        const { fixture, dialog, popover, childButton } = await openNestedOverlays();
        childButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        expect(popover.isOpen()).toBe(false);
        expect(dialog.isOpen()).toBe(true);
        await Promise.resolve();
        const trigger = popover.getTriggerElement();
        if (!trigger) {
            throw new Error('The closed Popover lost its trigger.');
        }
        expect(document.activeElement).toBe(trigger);
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(dialog.isOpen()).toBe(false);
    });

    it('closes the parent on a second Escape during the child Popover\'s exit animation', async () => {
        const { fixture, dialog, childButton, popover } = await openNestedOverlays();
        childButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(popover.isOpen()).toBe(false);
        expect(dialog.isOpen()).toBe(true);
        document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(dialog.isOpen()).toBe(false);
    });

});

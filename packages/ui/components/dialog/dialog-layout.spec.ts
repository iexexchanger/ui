import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDialogComponent, UiDialogContentComponent, UiDialogService } from '@ui/components/dialog';

/**
 * Open the dialog before the first browser resize. Apply the layout immediately even if the
 * keyboard appeared before the portal mounted.
 */
@Component({
    imports: [UiDialogComponent, UiDialogContentComponent],
    template: `
        <ui-dialog id="declarative" defaultOpen>
            <ui-dialog-content fitVisualViewport size="lg" viewportPadding="8px">
                <input aria-label="Поиск" />
            </ui-dialog-content>
        </ui-dialog>
    `,
})
class DeclarativeDialogHost {}

/**
 * Provide programmatic dialog content without independent subscriptions or measurements.
 */
@Component({ template: '<input aria-label="Поиск" />' })
class ProgrammaticDialogBody {}

/**
 * Simulate changes in available space and offset as the keyboard opens. Use the same CSS pixel
 * units as VisualViewport.
 */
class DialogViewport extends EventTarget {
    width = 340;
    height = 310;
    offsetLeft = 14;
    offsetTop = 28;
}

/**
 * Find the open portal layer regardless of which component owns it.
 */
function layerFor(name: string): HTMLElement {
    const layer = document.getElementById(name + '-content')?.closest<HTMLElement>('.ui-dialog-viewport');
    if (!layer) {
        throw new Error('Missing dialog overlay for ' + name);
    }
    return layer;
}

describe('Dialog portal layout', () => {
    let viewport: DialogViewport;
    let previous: PropertyDescriptor | undefined;

    beforeEach(() => {
        previous = Object.getOwnPropertyDescriptor(window, 'visualViewport');
        viewport = new DialogViewport();
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(390);
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(844);
    });

    afterEach(() => {
        if (previous) {
            Object.defineProperty(window, 'visualViewport', previous);
        } else {
            Reflect.deleteProperty(window, 'visualViewport');
        }
        vi.restoreAllMocks();
    });

    it('aligns both panel types when the keyboard is already visible on open', async () => {
        const fixture = TestBed.createComponent(DeclarativeDialogHost);
        await fixture.whenStable();
        const dialog = TestBed.inject(UiDialogService).open(ProgrammaticDialogBody, {
            id: 'programmatic',
            fitVisualViewport: true,
            viewportPadding: '8px',
            size: 'lg',
            autoFocus: false,
        });
        try {
            await fixture.whenStable();
            for (const name of ['declarative', 'programmatic']) {
                const layer = layerFor(name);
                expect(layer.hasAttribute('data-visual-viewport')).toBe(true);
                expect(layer.style.getPropertyValue('--ui-dialog-visual-width')).toBe('340px');
                expect(layer.style.getPropertyValue('--ui-dialog-visual-height')).toBe('310px');
                expect(layer.style.getPropertyValue('--ui-dialog-visual-top')).toBe('28px');
                expect(layer.style.getPropertyValue('--ui-dialog-visual-left')).toBe('14px');
                const panel = document.getElementById(name + '-content');
                expect(panel?.style.getPropertyValue('--ui-dialog-max-width')).toBe('42rem');
                expect(panel?.parentElement?.style.getPropertyValue('--ui-dialog-viewport-padding')).toBe('8px');
            }
        } finally {
            dialog.dispose();
        }
    });

    it('batches resize and scroll events, skips unchanged style writes, and cancels work on dispose', async () => {
        const fixture = TestBed.createComponent(ProgrammaticDialogBody);
        await fixture.whenStable();
        const dialog = TestBed.inject(UiDialogService).open(ProgrammaticDialogBody, {
            id: 'budget',
            fitVisualViewport: true,
            autoFocus: false,
        });
        try {
            await fixture.whenStable();
            const layer = layerFor('budget');
            const writes = vi.spyOn(layer.style, 'setProperty');
            viewport.height = 296;
            viewport.dispatchEvent(new Event('resize'));
            viewport.offsetTop = 40;
            viewport.dispatchEvent(new Event('scroll'));
            viewport.height = 266;
            window.dispatchEvent(new Event('resize'));
            await fixture.whenStable();
            expect(layer.style.getPropertyValue('--ui-dialog-visual-height')).toBe('266px');
            expect(layer.style.getPropertyValue('--ui-dialog-visual-top')).toBe('40px');
            expect(writes).toHaveBeenCalledTimes(2);
            viewport.dispatchEvent(new Event('resize'));
            await fixture.whenStable();
            expect(writes).toHaveBeenCalledTimes(2);
            viewport.height = 200;
            viewport.dispatchEvent(new Event('resize'));
            dialog.dispose();
            await fixture.whenStable();
            expect(writes).toHaveBeenCalledTimes(2);
        } finally {
            dialog.dispose();
        }
    });
});

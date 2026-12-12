import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
    UiComboboxTriggerComponent,
} from '@ui/components/combobox';
import { ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Change the open list externally while retaining the real portal and native focus. A conditional
 * input covers both the form field and in-panel search.
 */
@Component({
    imports: [
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
        UiComboboxTriggerComponent,
    ],
    template: `
        @if (visible()) {
            <ui-combobox autoHighlight [(open)]="open" [disabled]="disabled()">
                @if (popupInput()) {
                    <ui-combobox-trigger aria-label="Варианты" />
                } @else {
                    <ui-combobox-input aria-label="Варианты" />
                }
                <ui-combobox-content>
                    @if (popupInput()) {
                        <ui-combobox-input aria-label="Поиск вариантов" [showTrigger]="false" />
                    }
                    <ui-combobox-list>
                        @for (item of items(); track item) {
                            <ui-combobox-item [value]="item" [label]="item">{{ item }}</ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        }
        <button id="after-focus-list">После списка</button>
    `,
})
class DynamicFocusHost {
    readonly items = signal(['a', 'b', 'c']);
    readonly open = signal<boolean | null>(false);
    readonly visible = signal(true);
    readonly disabled = signal(false);
    readonly popupInput = signal(false);
}

/**
 * Find a required DOM element and report composition failures.
 *
 * @param selector Native element selector, including portaled content.
 * @returns Matching element typed according to the fixture template.
 */
function element<T extends HTMLElement>(selector: string): T {
    const target = document.querySelector<T>(selector);
    if (!target) {
        throw new Error(`No element matches ${selector}.`);
    }
    return target;
}

/**
 * Supply missing jsdom layout only for known focus targets. Use real computed visibility and empty
 * geometry for display:none.
 *
 * @param visible Whether layout produces a client rectangle.
 * @returns A browser-compatible list of rectangles without type assertions.
 */
function focusRectangles(visible = true): DOMRectList {
    const rectangles = visible ? [new DOMRect(0, 0, 200, 32)] : [];
    return {
        length: rectangles.length,
        item: (index: number): DOMRect | null => rectangles[index] ?? null,
        [Symbol.iterator]: (): ArrayIterator<DOMRect> => rectangles.values(),
    };
}

/**
 * Open the real list and focus its second option as keyboard navigation would.
 *
 * @param fixture Fixture with dynamic options.
 * @returns Focused button for the second option.
 */
async function focusSecondItem(fixture: ComponentFixture<DynamicFocusHost>): Promise<HTMLButtonElement> {
    const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
    combobox.openCombobox({ focus: 'first' });
    await fixture.whenStable();
    const option = Array.from(document.querySelectorAll<HTMLButtonElement>('ui-combobox-item button'))
        .find((candidate) => candidate.textContent?.trim() === 'b');
    if (!option) {
        throw new Error('Missing second option.');
    }
    for (const target of document.querySelectorAll<HTMLElement>('input[role="combobox"], ui-combobox-trigger button')) {
        vi.spyOn(target, 'getClientRects').mockReturnValue(focusRectangles());
    }
    option.focus();
    await fixture.whenStable();
    expect(document.activeElement).toBe(option);
    return option;
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
});

afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('Combobox focus recovery after external option removal', () => {
    it('preserves focus ownership on native blur with no relatedTarget during removal', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        const removed = await focusSecondItem(fixture);
        const detach = Element.prototype.remove;
        let removalBlurSent = false;
        // Chromium fires blur before detaching the node. Simulate only this missing native event in
        // jsdom.
        vi.spyOn(Element.prototype, 'remove').mockImplementation(function (this: Element): void {
            if (this.contains(removed)) {
                removalBlurSent = true;
                removed.dispatchEvent(new FocusEvent('blur', { relatedTarget: null }));
            }
            detach.call(this);
        });

        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(removed.isConnected).toBe(false);
        expect(removalBlurSent).toBe(true);
        expect(document.activeElement).toBe(element<HTMLInputElement>('input[role="combobox"]'));
    });

    it.each([false, true])('refocuses the input without closing the list (popupInput=%s)', async (popupInput) => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        fixture.componentInstance.popupInput.set(popupInput);
        await fixture.whenStable();
        const removed = await focusSecondItem(fixture);

        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        const input = element<HTMLInputElement>('input[role="combobox"]');
        expect(removed.isConnected).toBe(false);
        expect(document.activeElement).toBe(input);
        expect(fixture.componentInstance.open()).toBe(true);
        const activeId = input.getAttribute('aria-activedescendant');
        expect(activeId).not.toBe(removed.id);
        expect(activeId === null || document.getElementById(activeId)?.isConnected).toBe(true);
    });

    it('keeps search available after all options disappear', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        await focusSecondItem(fixture);

        fixture.componentInstance.items.set([]);
        await fixture.whenStable();

        const input = element<HTMLInputElement>('input[role="combobox"]');
        expect(document.activeElement).toBe(input);
        expect(input.getAttribute('aria-activedescendant')).toBeNull();
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('respects explicit focus moves outside the control', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        await focusSecondItem(fixture);
        const outside = element<HTMLButtonElement>('#after-focus-list');
        outside.focus();

        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(document.activeElement).toBe(outside);
    });

    it('avoids refocusing the input when removing an option after close', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        await focusSecondItem(fixture);
        const input = element<HTMLInputElement>('input[role="combobox"]');
        const focused = vi.spyOn(input, 'focus');

        fixture.componentInstance.open.set(false);
        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(focused).not.toHaveBeenCalled();
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('avoids focusing the input during teardown', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        await focusSecondItem(fixture);
        const input = element<HTMLInputElement>('input[role="combobox"]');
        const focused = vi.spyOn(input, 'focus');

        fixture.componentInstance.visible.set(false);
        await fixture.whenStable();

        expect(input.isConnected).toBe(false);
        expect(focused).not.toHaveBeenCalled();
    });

    it('skips disabled inputs during list updates', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        await focusSecondItem(fixture);
        const input = element<HTMLInputElement>('input[role="combobox"]');
        const focused = vi.spyOn(input, 'focus');

        fixture.componentInstance.disabled.set(true);
        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(input.disabled).toBe(true);
        expect(focused).not.toHaveBeenCalled();
    });

    it('uses the external trigger when the panel search field is natively disabled', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        fixture.componentInstance.popupInput.set(true);
        await fixture.whenStable();
        await focusSecondItem(fixture);
        element<HTMLInputElement>('input[role="combobox"]').disabled = true;

        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(document.activeElement).toBe(element<HTMLButtonElement>('ui-combobox-trigger button'));
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('avoids restoring focus inside an inert subtree', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        await focusSecondItem(fixture);
        const input = element<HTMLInputElement>('input[role="combobox"]');
        const focused = vi.spyOn(input, 'focus');
        element<HTMLElement>('ui-combobox').setAttribute('inert', '');

        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(focused).not.toHaveBeenCalled();
    });

    it.each(['display', 'visibility'] as const)('prefers a visible trigger over a CSS-hidden search field (%s)', async (property) => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        fixture.componentInstance.popupInput.set(true);
        await fixture.whenStable();
        await focusSecondItem(fixture);
        const input = element<HTMLInputElement>('input[role="combobox"]');
        if (property === 'display') {
            input.style.display = 'none';
            vi.spyOn(input, 'getClientRects').mockReturnValue(focusRectangles(false));
        } else {
            input.style.visibility = 'hidden';
        }

        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(document.activeElement).toBe(element<HTMLButtonElement>('ui-combobox-trigger button'));
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('skips focus target measurements when the removed option did not own focus', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        await focusSecondItem(fixture);
        const input = element<HTMLInputElement>('input[role="combobox"]');
        input.focus();
        await fixture.whenStable();
        const measurements = vi.spyOn(input, 'getClientRects');

        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(measurements).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(input);
    });

    it('does not refocus an option explicitly blurred before the list update', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        const removed = await focusSecondItem(fixture);
        removed.blur();
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        const focused = vi.spyOn(input, 'focus');

        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(focused).not.toHaveBeenCalled();
    });

    it('respects new focus ownership after blur and refocus in one event', async () => {
        const fixture = TestBed.createComponent(DynamicFocusHost);
        await fixture.whenStable();
        const removed = await focusSecondItem(fixture);
        removed.blur();
        removed.focus();
        await fixture.whenStable();

        fixture.componentInstance.items.set(['a', 'c']);
        await fixture.whenStable();

        expect(document.activeElement).toBe(element<HTMLInputElement>('input[role="combobox"]'));
    });
});

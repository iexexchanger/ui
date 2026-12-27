import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import type { ComponentFixture, DeferBlockFixture } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
} from '@ui/components/select';
import { observeDomListeners } from '../../../../tools/testing/dom-resources';

/**
 * Keeps an external focus destination beside real projected options. Manual loading exposes
 * the interval before the overlay can own focus and outside interaction.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-select>
            <ui-select-trigger>Currency</ui-select-trigger>
            <ui-select-content>
                <ui-select-item value="usd">USD</ui-select-item>
                <ui-select-item value="eur">EUR</ui-select-item>
            </ui-select-content>
        </ui-select>
        <button type="button" id="external">Next</button>
    `,
})
class DeferredPanelHost {}

/**
 * Starts a first open without resolving its chunk. All interactions use native elements so
 * the assertions include the trigger, its accessibility attributes and the portal lifecycle.
 */
async function pendingPanel(state: DeferBlockState): Promise<{
    fixture: ComponentFixture<DeferredPanelHost>;
    trigger: HTMLButtonElement;
    outside: HTMLButtonElement;
    panel: DeferBlockFixture;
}> {
    TestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });
    const fixture = TestBed.createComponent(DeferredPanelHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const trigger = host.querySelector<HTMLButtonElement>('ui-select-trigger button');
    const outside = host.querySelector<HTMLButtonElement>('#external');
    if (!trigger || !outside) throw new Error('Missing Select test controls.');
    trigger.focus();
    trigger.click();
    await fixture.whenStable();
    const [panel] = await fixture.getDeferBlocks();
    if (!panel) throw new Error('The first open rendered the panel eagerly.');
    await panel.render(state);
    await fixture.whenStable();
    return { fixture, trigger, outside, panel };
}

describe('Select before the first panel render', () => {
    it('releases pending dismissal listeners when the owning view is destroyed', async () => {
        const probe = observeDomListeners(document, ['pointerdown', 'focusin']);
        try {
            const { fixture } = await pendingPanel(DeferBlockState.Loading);
            expect(probe.remaining()).toEqual(
                expect.arrayContaining(['pointerdown:capture', 'focusin:capture']),
            );
            fixture.destroy();
            expect(probe.remaining()).toEqual([]);
        } finally {
            probe.restore();
        }
    });

    it.each([DeferBlockState.Loading, DeferBlockState.Error])(
        'announces state %s and dismisses on outside press even if focus stays on the trigger',
        async (state) => {
            const { fixture, trigger, outside } = await pendingPanel(state);
            const role = state === DeferBlockState.Loading ? 'status' : 'alert';
            const message = document.querySelector(`[role="${role}"]`);
            expect(message?.textContent?.trim()).toBeTruthy();
            expect(trigger.getAttribute('aria-controls')).toBe(message?.id);
            outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            await fixture.whenStable();
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            expect(trigger.hasAttribute('aria-controls')).toBe(false);
            expect(message?.isConnected).toBe(false);
            expect(document.activeElement).toBe(trigger);
        },
    );

    it.each(['Escape', 'focus move'])(
        'ignores a late chunk after %s and reuses it on the next open',
        async (action) => {
            const { fixture, trigger, outside, panel } = await pendingPanel(
                DeferBlockState.Loading,
            );
            if (action === 'Escape') {
                trigger.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        bubbles: true,
                        cancelable: true,
                    }),
                );
            } else {
                outside.focus();
            }
            await fixture.whenStable();
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            await panel.render(DeferBlockState.Complete);
            await fixture.whenStable();
            expect(document.querySelector('[role="listbox"]')).toBeNull();
            expect(document.activeElement).toBe(action === 'Escape' ? trigger : outside);
            trigger.focus();
            trigger.click();
            await fixture.whenStable();
            expect(document.activeElement?.textContent?.trim()).toBe('USD');
            expect(document.querySelectorAll('[role="option"]')).toHaveLength(2);
        },
    );
});

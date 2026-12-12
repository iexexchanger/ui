import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import type { WritableSignal } from '@angular/core';
import { UiCascadeSelectComponent } from '@ui/components/cascade-select';
import { UiViewportService } from '@ui/core/viewport';

/**
 * Exercise the public mobile drawer option on a real CascadeSelect. A static attribute lets this
 * regression run before the input exists.
 */
@Component({
    imports: [UiCascadeSelectComponent],
    template: `<ui-cascade-select mobileDrawer [items]="items" />`,
})
class MobileCascadeHost {
    readonly items = [
        { value: 'ae', label: 'ОАЭ', children: [{ value: 2, label: 'Дубай' }] },
        { value: 'ge', label: 'Грузия', children: [{ value: 4, label: 'Тбилиси' }] },
    ];
}

describe('CascadeSelect mobile drawer', () => {
    it('opens a partial-height modal and preserves country and city selection', async () => {
        const { fixture, trigger } = await openCascade();
        const popup = drawerPopup();
        expect(popup.getAttribute('aria-modal')).toBe('true');
        expect(popup.style.getPropertyValue('--drawer-content-max-height')).toBe('min(65dvh, 100%)');
        expect(popup.classList.contains('h-[85dvh]')).toBe(false);
        expect(popup.style.getPropertyValue('--drawer-content-height')).toBe('');
        expect(trigger.getAttribute('aria-controls')).toBe(popup.id);
        expect(document.querySelector('.ui-anchored-overlay')).toBeNull();
        expect(document.activeElement?.tagName).not.toBe('INPUT');
        popup.querySelector<HTMLButtonElement>('[role="option"]')?.click();
        await fixture.whenStable();
        expect(popup.textContent).toContain('Дубай');
        popup.querySelector<HTMLButtonElement>('[role="option"]')?.click();
        await fixture.whenStable();
        expect(trigger.textContent).toContain('ОАЭ — Дубай');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('supports city search, back navigation, and modal Tab containment', async () => {
        const { fixture, trigger } = await openCascade();
        const popup = drawerPopup();
        const search = popup.querySelector('input');
        if (!search) {
            throw new Error('Expected search to remain available in the mobile panel.');
        }
        search.value = 'Тбилиси';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(popup.querySelectorAll('[role="option"]')).toHaveLength(1);
        popup.querySelector<HTMLButtonElement>('[role="option"]')?.click();
        await fixture.whenStable();
        expect(popup.textContent).toContain('Тбилиси');
        popup.querySelector<HTMLButtonElement>('button[aria-label="Назад"]')?.click();
        await fixture.whenStable();
        expect(popup.querySelectorAll('[role="option"]')).toHaveLength(2);
        const option = popup.querySelector<HTMLButtonElement>('[role="option"]');
        option?.focus();
        option?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        expect(popup.contains(document.activeElement)).toBe(true);
        popup.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('keeps the anchored panel on wide screens with mobileDrawer enabled', async () => {
        const { trigger } = await openCascade(true);
        expect(document.querySelector('.ui-drawer-popup')).toBeNull();
        const panel = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
        expect(panel?.classList.contains('ui-anchored-overlay')).toBe(true);
        expect(panel?.getAttribute('role')).toBe('dialog');
    });

    it('transfers focus and preserves search on resize without opening the software keyboard', async () => {
        const { fixture, trigger, isLgUp } = await openCascade();
        const search = drawerPopup().querySelector('input');
        if (!search) {
            throw new Error('Expected search to remain available in the mobile panel.');
        }
        search.value = 'Тбилиси';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        search.focus();
        await fixture.whenStable();

        isLgUp.set(true);
        await fixture.whenStable();
        const desktop = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
        expect(desktop?.contains(document.activeElement)).toBe(true);
        expect(document.activeElement?.textContent).toContain('Грузия');
        expect(desktop?.querySelector('input')?.value).toBe('Тбилиси');

        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
        try {
            isLgUp.set(false);
            await fixture.whenStable();
            // The drawer records its initial transform and starts its transition on consecutive
            // frames. Flush both frames directly.
            await vi.advanceTimersToNextFrame();
            await vi.advanceTimersToNextFrame();
            await fixture.whenStable();
            const mobile = drawerPopup();
            expect(mobile.contains(document.activeElement)).toBe(true);
            expect(document.activeElement?.tagName).not.toBe('INPUT');
            expect(mobile.querySelector('input')?.value).toBe('Тбилиси');
        } finally {
            vi.useRealTimers();
        }
    });
});

/**
 * Open the cascade with its public button. Control viewport size while using the real portal and
 * drawer.
 *
 * @param desktop Whether the viewport is at least 1024 px wide.
 * @returns Initialized fixture and trigger button.
 */
async function openCascade(desktop = false): Promise<{
    fixture: ComponentFixture<MobileCascadeHost>;
    trigger: HTMLButtonElement;
    isLgUp: WritableSignal<boolean>;
}> {
    const isLgUp = signal(desktop);
    TestBed.configureTestingModule({
        providers: [{ provide: UiViewportService, useValue: { isLgUp } }],
    });
    const fixture = TestBed.createComponent(MobileCascadeHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const trigger = host.querySelector<HTMLButtonElement>('button[aria-controls]');
    if (!trigger) {
        throw new Error('Expected a trigger button for the cascading selector.');
    }
    trigger.click();
    await fixture.whenStable();
    return { fixture, trigger, isLgUp };
}

/**
 * Find the modal popup in the portal independently of the host location.
 *
 * @returns Open selection panel for interaction and ARIA checks.
 */
function drawerPopup(): HTMLElement {
    const popup = document.querySelector<HTMLElement>('.ui-cascade-mobile-drawer[role="dialog"]');
    if (!popup) {
        throw new Error('Expected the mobile selector to open inside a drawer.');
    }
    return popup;
}

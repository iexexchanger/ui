import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import {
    UiNavigationMenuComponent,
    UiNavigationMenuContentComponent,
    UiNavigationMenuItemComponent,
    UiNavigationMenuLinkDirective,
    UiNavigationMenuListComponent,
    UiNavigationMenuTriggerComponent,
} from '@ui/components/navigation-menu';
import { observeDomListeners } from '../../../../tools/testing/dom-resources';

/**
 * Combine a standalone native button, an expandable panel, and a link. Toggle disabled and hover
 * states without recreating items.
 */
@Component({
    imports: [
        UiNavigationMenuComponent,
        UiNavigationMenuContentComponent,
        UiNavigationMenuItemComponent,
        UiNavigationMenuLinkDirective,
        UiNavigationMenuListComponent,
        UiNavigationMenuTriggerComponent,
    ],
    template: `
        <ui-navigation-menu [disableHoverTrigger]="disableHover()" [delayDuration]="50">
            <ui-navigation-menu-list>
                <ui-navigation-menu-item value="sync">
                    <button type="button" uiNavigationMenuLink [disabled]="blocked()">
                        Синхронизация
                    </button>
                </ui-navigation-menu-item>
                <ui-navigation-menu-item value="reports">
                    <ui-navigation-menu-trigger>Отчёты</ui-navigation-menu-trigger>
                    <ui-navigation-menu-content>
                        @for (number of reports; track number) {
                            <button type="button" uiNavigationMenuLink>Отчёт {{ number }}</button>
                        }
                    </ui-navigation-menu-content>
                </ui-navigation-menu-item>
                <ui-navigation-menu-item value="help">
                    <a uiNavigationMenuLink href="#help">Помощь</a>
                </ui-navigation-menu-item>
            </ui-navigation-menu-list>
        </ui-navigation-menu>
    `,
})
class NavigationLifecycleHost {
    readonly disableHover = signal(false);
    readonly blocked = signal(true);
    readonly reports = Array.from({ length: 20 }, (_, index) => index + 1);
}

/**
 * Find native elements after item registration. Retain references across renders to catch focus
 * loss and unnecessary button replacements.
 */
async function renderMenu(): Promise<{
    readonly fixture: ComponentFixture<NavigationLifecycleHost>;
    readonly action: HTMLButtonElement;
    readonly trigger: HTMLButtonElement;
    readonly link: HTMLAnchorElement;
    readonly report: HTMLButtonElement;
}> {
    const fixture = TestBed.createComponent(NavigationLifecycleHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const action = host.querySelector<HTMLButtonElement>('button[uiNavigationMenuLink]');
    const trigger = host.querySelector<HTMLButtonElement>('ui-navigation-menu-trigger button');
    const link = host.querySelector('a');
    const report = host.querySelector<HTMLButtonElement>('[role="menu"] button');
    if (!action || !trigger || !link || !report) {
        throw new Error('Missing menu items.');
    }
    return { fixture, action, trigger, link, report };
}

describe('Navigation Menu lifecycle changes', () => {
    it('skips native disabled buttons on Tab entry and arrow navigation', async () => {
        const { fixture, action, trigger, link } = await renderMenu();
        expect(action.disabled).toBe(true);
        expect(action.getAttribute('aria-disabled')).toBe('true');
        expect(action.tabIndex).toBe(-1);
        expect(trigger.tabIndex).toBe(0);
        trigger.focus();
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
        await fixture.whenStable();
        expect(document.activeElement).toBe(link);

        fixture.componentInstance.blocked.set(false);
        await fixture.whenStable();
        link.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        await fixture.whenStable();
        expect(document.activeElement).toBe(action);
        expect(action.hasAttribute('aria-disabled')).toBe(false);
        expect(action.tabIndex).toBe(0);

        fixture.componentInstance.blocked.set(true);
        await fixture.whenStable();
        expect(action.tabIndex).toBe(-1);
        expect(trigger.tabIndex).toBe(0);
    });

    it.each([true, false])(
        'cancels pending opening when hover is disabled with reenable=%s',
        async (enableAgain) => {
            const { fixture, trigger } = await renderMenu();
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            try {
                trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
                fixture.componentInstance.disableHover.set(true);
                await fixture.whenStable();
                if (enableAgain) {
                    fixture.componentInstance.disableHover.set(false);
                    await fixture.whenStable();
                }
                vi.advanceTimersByTime(60);
                await fixture.whenStable();
                expect(trigger.getAttribute('aria-expanded')).toBe('false');
                if (enableAgain) {
                    trigger.dispatchEvent(
                        new PointerEvent('pointerenter', { pointerType: 'mouse' }),
                    );
                    vi.advanceTimersByTime(60);
                    await fixture.whenStable();
                    expect(trigger.getAttribute('aria-expanded')).toBe('true');
                }
            } finally {
                vi.useRealTimers();
            }
        },
    );

    it('unsubscribes from the original VisualViewport when the document becomes inactive', async () => {
        const visual = new EventTarget();
        const listeners = observeDomListeners(visual, ['resize', 'scroll']);
        vi.stubGlobal('visualViewport', visual);
        try {
            const { fixture, trigger } = await renderMenu();
            trigger.click();
            await fixture.whenStable();
            expect(listeners.remaining()).toEqual(['resize:bubble', 'scroll:bubble']);
            vi.stubGlobal('visualViewport', null);
            fixture.destroy();
            expect(listeners.remaining()).toEqual([]);
        } finally {
            listeners.restore();
            vi.unstubAllGlobals();
        }
    });

    it('skips item style reads when Shift is pressed alone inside the panel', async () => {
        const { fixture, trigger, report } = await renderMenu();
        trigger.click();
        await fixture.whenStable();
        report.focus();
        await fixture.whenStable();
        // Finish measuring the indicator scheduled when the panel opened.
        await new Promise<number>((resolve) => window.requestAnimationFrame(resolve));
        await fixture.whenStable();
        const styles = vi.spyOn(window, 'getComputedStyle');
        try {
            report.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true, bubbles: true }),
            );
            await fixture.whenStable();
            expect(document.activeElement).toBe(report);
            expect(styles.mock.calls.length).toBe(0);
        } finally {
            styles.mockRestore();
        }
    });
});

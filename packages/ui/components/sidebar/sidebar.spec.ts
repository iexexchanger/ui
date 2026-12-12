import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiViewportService } from '@ui/core/viewport';
import { UiSidebarComponent, UiSidebarLinkComponent } from '@ui/components/sidebar';

/**
 * Exercise native links, selection, and external controls in both sidebar modes.
 */
@Component({
    imports: [UiSidebarComponent, UiSidebarLinkComponent],
    template: `
        <ui-sidebar
            ariaLabel="Навигация"
            [dir]="direction()"
            [side]="side()"
            [breakpoint]="900"
            [(collapsed)]="compact"
            [(mobileOpen)]="open"
        >
            <a uiSidebarLink="Д" href="#home" active>Домой</a>
            <button type="button" uiSidebarLink="П" (click)="choose($event)">Поиск</button>
        </ui-sidebar>
    `,
})
class SidebarHost {
    readonly compact = signal(false);
    readonly open = signal(false);
    readonly direction = signal<'ltr' | 'rtl'>('ltr');
    readonly side = signal<'start' | 'end'>('start');
    readonly cancel = signal(false);

    /**
     * Cancel an action that should leave the mobile panel open.
     */
    choose(event: MouseEvent): void {
        if (this.cancel()) {
            event.preventDefault();
        }
    }
}

/**
 * Find a required element in the document or mobile menu portal.
 */
function sidebarNode(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error('No navigation element matches ' + selector);
    }
    return element;
}

describe('Sidebar navigation', () => {
    const width = signal(1200);

    beforeEach(() => {
        width.set(1200);
        TestBed.configureTestingModule({ providers: [{ provide: UiViewportService, useValue: { width } }] });
    });

    it('collapses without losing labels, the active section, or toggle focus', async () => {
        const fixture = TestBed.createComponent(SidebarHost);
        await fixture.whenStable();
        const nav = sidebarNode('nav[aria-label="Навигация"]');
        const toggle = sidebarNode('[data-sidebar-toggle]');
        const link = sidebarNode('a[uiSidebarLink]');
        expect(toggle.getAttribute('aria-controls')).toBe(nav.id);
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        expect(link.getAttribute('aria-current')).toBe('page');
        toggle.focus();
        toggle.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.compact()).toBe(true);
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(toggle);
        expect(sidebarNode('a[uiSidebarLink]')).toBe(link);
        expect(link.querySelector('.sr-only')?.textContent?.trim()).toBe('Домой');
        expect(link.querySelector('[aria-hidden]')?.textContent?.trim()).toBe('Д');
        fixture.componentInstance.compact.set(false);
        await fixture.whenStable();
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        expect(link.querySelector('.sr-only')).toBeNull();
    });

    it('opens Sheet at the configured breakpoint and preserves desktop state across width changes', async () => {
        width.set(900);
        const fixture = TestBed.createComponent(SidebarHost);
        fixture.componentInstance.compact.set(true);
        fixture.componentInstance.direction.set('rtl');
        await fixture.whenStable();
        const link = sidebarNode('a[uiSidebarLink]');
        width.set(899);
        await fixture.whenStable();
        const trigger = sidebarNode('button[aria-haspopup="dialog"]');
        expect(document.querySelector('nav[aria-label="Навигация"]')).toBeNull();
        trigger.click();
        await fixture.whenStable();
        const dialog = sidebarNode('[role="dialog"]');
        expect(fixture.componentInstance.open()).toBe(true);
        expect(trigger.getAttribute('aria-controls')).toBe(dialog.id);
        expect(dialog.getAttribute('data-swipe-direction')).toBe('right');
        expect(dialog.querySelector('a[uiSidebarLink]')).toBe(link);
        expect(link.querySelector('.sr-only')).toBeNull();
        fixture.componentInstance.side.set('end');
        await fixture.whenStable();
        expect(dialog.getAttribute('data-swipe-direction')).toBe('left');
        width.set(1200);
        await fixture.whenStable();
        expect(dialog.isConnected).toBe(false);
        expect(fixture.componentInstance.open()).toBe(false);
        expect(fixture.componentInstance.compact()).toBe(true);
        expect(sidebarNode('nav a')).toBe(link);
        expect(document.querySelectorAll('a[uiSidebarLink]')).toHaveLength(1);
    });

    it('keeps the panel open on canceled selection and releases the portal on destroy', async () => {
        width.set(375);
        const fixture = TestBed.createComponent(SidebarHost);
        fixture.componentInstance.open.set(true);
        fixture.componentInstance.cancel.set(true);
        await fixture.whenStable();
        const action = sidebarNode('[role="dialog"] button[uiSidebarLink]');
        action.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        fixture.componentInstance.cancel.set(false);
        await fixture.whenStable();
        action.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        fixture.destroy();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });
});

/**
 * Switching template branches may temporarily detach the previous node. Keep focus in the
 * navigation region if it was already there.
 */
describe('Sidebar focus across layout changes', () => {
    const width = signal(1200);

    beforeEach(() => {
        width.set(1200);
        TestBed.configureTestingModule({ providers: [{ provide: UiViewportService, useValue: { width } }] });
    });

    /**
     * Allow keyboard access to links after the shrinking viewport hides them.
     */
    it('moves focus from a disappearing link to the mobile trigger and back', async () => {
        const fixture = TestBed.createComponent(SidebarHost);
        await fixture.whenStable();
        const link = sidebarNode('button[uiSidebarLink]');
        link.focus();
        width.set(390);
        await fixture.whenStable();
        const trigger = sidebarNode('button[aria-haspopup="dialog"]');
        expect(document.activeElement).toBe(trigger);
        trigger.click();
        await fixture.whenStable();
        link.focus();
        width.set(1200);
        await fixture.whenStable();
        expect(document.activeElement).toBe(link);
        expect(fixture.componentInstance.open()).toBe(false);
    });

    /**
     * Resizing while the mobile panel is closed must keep focus from falling back to body.
     */
    it('preserves keyboard control when a toggle replaces the mobile trigger', async () => {
        width.set(390);
        const fixture = TestBed.createComponent(SidebarHost);
        await fixture.whenStable();
        sidebarNode('button[aria-haspopup="dialog"]').focus();
        width.set(1200);
        await fixture.whenStable();
        expect(document.activeElement).toBe(sidebarNode('[data-sidebar-toggle]'));
    });
});

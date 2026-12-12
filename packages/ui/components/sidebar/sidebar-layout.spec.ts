import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiSidebarComponent,
    UiSidebarLinkComponent,
    UiSidebarProviderComponent,
    UiSidebarHeaderDirective,
    UiSidebarFooterDirective,
    UiSidebarContentDirective,
    UiSidebarIconDirective,
    UiSidebarInsetDirective,
    UiSidebarMenuDirective,
    UiSidebarMenuItemDirective,
    UiSidebarMenuBadgeDirective,
    UiSidebarMenuSubDirective,
    UiSidebarMenuSubItemDirective,
    UiSidebarRailDirective,
    UiSidebarTriggerDirective,
} from '@ui/components/sidebar';
import { UiViewportService } from '@ui/core/viewport';

/**
 * Use an external form and toggle to check the keyboard shortcut boundaries. Reuse the same links
 * in desktop and mobile modes.
 */
@Component({
    imports: [UiSidebarComponent, UiSidebarLinkComponent],
    template: `
        <section [attr.dir]="direction()">
            <ui-sidebar
                ariaLabel="Навигация проекта"
                variant="floating"
                collapsible="offcanvas"
                width="19rem"
                iconWidth="4rem"
                [(collapsed)]="collapsed"
                [(mobileOpen)]="mobileOpen"
            >
                <button uiSidebarLink="П">Проекты</button>
            </ui-sidebar>
            <input aria-label="Поиск" />
        </section>
    `,
})
class ResponsiveSidebarHost {
    readonly direction = signal<'ltr' | 'rtl'>('ltr');
    readonly collapsed = signal(false);
    readonly mobileOpen = signal(false);
}

/**
 * Compare disabling collapse entirely with the existing boolean false, which disables only desktop
 * collapse.
 */
@Component({
    imports: [UiSidebarComponent],
    template: `
        <ui-sidebar ariaLabel="Постоянная" side="right" collapsible="none" variant="inset" />
        <ui-sidebar ariaLabel="Без сворачивания" [collapsible]="false" />
    `,
})
class PermanentSidebarHost {}

/**
 * Share one command between two panels with different provider configurations. Retarget the button
 * without remounting a panel.
 */
@Component({
    imports: [UiSidebarComponent, UiSidebarProviderComponent, UiSidebarTriggerDirective],
    template: `
        <ui-sidebar-provider>
            <ui-sidebar #first ariaLabel="Первая" [(collapsed)]="left" />
        </ui-sidebar-provider>
        <section uiSidebarProvider>
            <ui-sidebar #second ariaLabel="Вторая" [(collapsed)]="right" />
            <button data-project [uiSidebarTrigger]="useFirst() ? first : second">Панель</button>
            <button data-sibling>Содержимое</button>
        </section>
    `,
})
class IndependentSidebarsHost {
    readonly useFirst = signal(false);
    readonly left = signal(false);
    readonly right = signal(false);
}

/**
 * Build a system shortcut from a keyboard event.
 *
 * @param target Element receiving the keystroke.
 * @param options Modifiers for macOS, Windows, and shortcut conflict checks.
 * @returns The event indicating whether the current panel handled the shortcut.
 */
function shortcut(
    target: EventTarget,
    options: KeyboardEventInit = { ctrlKey: true },
): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key: 'b',
        bubbles: true,
        cancelable: true,
        ...options,
    });
    target.dispatchEvent(event);
    return event;
}

/**
 * Find an element even after navigation moves into the mobile dialog portal.
 *
 * @param selector Unique selector for a fixture element.
 * @returns The rendered node for focus and accessibility checks.
 */
function requiredNode(selector: string): HTMLElement {
    const node = document.querySelector<HTMLElement>(selector);
    if (!node) throw new Error('No sidebar element matches ' + selector);
    return node;
}

describe('Sidebar layout and keyboard navigation', () => {
    const width = signal(1200);

    beforeEach(() => {
        width.set(1200);
        TestBed.configureTestingModule({
            providers: [{ provide: UiViewportService, useValue: { width } }],
        });
    });

    /**
     * The external button's shortcut should follow its actual target even under another provider
     * using the same shortcut.
     */
    it('routes the shortcut only to the external button\'s current panel', async () => {
        const fixture = TestBed.createComponent(IndependentSidebarsHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const button = requiredNode('[data-project]');
        button.focus();
        expect(shortcut(button).defaultPrevented).toBe(true);
        await fixture.whenStable();
        expect([host.left(), host.right()]).toEqual([false, true]);
        host.useFirst.set(true);
        await fixture.whenStable();
        expect(shortcut(button, { metaKey: true }).defaultPrevented).toBe(true);
        await fixture.whenStable();
        expect([host.left(), host.right()]).toEqual([true, true]);
    });

    /**
     * A shortcut from inside an attribute provider must stay in that scope even if another panel
     * appears first in the document.
     */
    it('scopes the shortcut to the attribute provider', async () => {
        const fixture = TestBed.createComponent(IndependentSidebarsHost);
        await fixture.whenStable();
        const sibling = requiredNode('[data-sibling]');
        sibling.focus();
        expect(shortcut(sibling).defaultPrevented).toBe(true);
        await fixture.whenStable();
        expect(fixture.componentInstance.left()).toBe(false);
        expect(fixture.componentInstance.right()).toBe(true);
    });

    /**
     * Hiding navigation should preserve the form, selected item, and existing links.
     */
    it('distinguishes fully hidden offcanvas mode from visible icon mode', async () => {
        const fixture = TestBed.createComponent(ResponsiveSidebarHost);
        await fixture.whenStable();
        const root = requiredNode('ui-sidebar');
        const nav = requiredNode('nav');
        const link = requiredNode('[uiSidebarLink]');
        const toggle = requiredNode('[data-sidebar-toggle]');
        expect(root.dataset['variant']).toBe('floating');
        expect(root.dataset['state']).toBe('expanded');
        expect(root.style.getPropertyValue('--sidebar-width')).toBe('19rem');
        expect(root.style.getPropertyValue('--sidebar-width-icon')).toBe('4rem');
        link.focus();
        fixture.componentInstance.collapsed.set(true);
        await fixture.whenStable();
        expect(root.dataset['collapsible']).toBe('offcanvas');
        expect(root.dataset['state']).toBe('collapsed');
        expect(nav.hidden).toBe(true);
        expect(document.activeElement).toBe(toggle);
        toggle.click();
        await fixture.whenStable();
        expect(nav.hidden).toBe(false);
        expect(requiredNode('[uiSidebarLink]')).toBe(link);
    });

    /**
     * Exercise shortcuts on both platforms and check subscription cleanup.
     */
    it('handles Ctrl+B or Command+B outside editors and removes the listener on destroy', async () => {
        const fixture = TestBed.createComponent(ResponsiveSidebarHost);
        await fixture.whenStable();
        expect(shortcut(requiredNode('input')).defaultPrevented).toBe(false);
        expect(shortcut(document, { ctrlKey: true, repeat: true }).defaultPrevented).toBe(false);
        expect(shortcut(document, { ctrlKey: true, altKey: true }).defaultPrevented).toBe(false);
        expect(shortcut(document, { metaKey: true, isComposing: true }).defaultPrevented).toBe(
            false,
        );
        expect(shortcut(document).defaultPrevented).toBe(true);
        await fixture.whenStable();
        expect(fixture.componentInstance.collapsed()).toBe(true);
        width.set(375);
        await fixture.whenStable();
        expect(shortcut(document, { metaKey: true }).defaultPrevented).toBe(true);
        await fixture.whenStable();
        expect(fixture.componentInstance.mobileOpen()).toBe(true);
        expect(fixture.componentInstance.collapsed()).toBe(true);
        fixture.destroy();
        expect(shortcut(document).defaultPrevented).toBe(false);
    });

    /**
     * Keep the same dialog open when direction changes and update only its side.
     */
    it('moves the mobile dialog to follow inherited dir without closing', async () => {
        width.set(375);
        const fixture = TestBed.createComponent(ResponsiveSidebarHost);
        fixture.componentInstance.mobileOpen.set(true);
        await fixture.whenStable();
        const dialog = requiredNode('[role="dialog"]');
        expect(dialog.dataset['swipeDirection']).toBe('left');
        fixture.componentInstance.direction.set('rtl');
        await fixture.whenStable();
        await Promise.resolve();
        await fixture.whenStable();
        expect(requiredNode('[role="dialog"]')).toBe(dialog);
        expect(dialog.dataset['swipeDirection']).toBe('right');
    });

    /**
     * A permanent panel should leave an adjacent legacy panel unaffected.
     */
    it('keeps none mode permanent on phones while false still uses Sheet', async () => {
        width.set(320);
        const fixture = TestBed.createComponent(PermanentSidebarHost);
        await fixture.whenStable();
        const root = requiredNode('ui-sidebar');
        expect(root.dataset['mode']).toBe('desktop');
        expect(root.dataset['variant']).toBe('inset');
        expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe('Постоянная');
        expect(root.querySelector('button')).toBeNull();
        expect(document.querySelectorAll('button[aria-haspopup="dialog"]')).toHaveLength(1);
    });
});

/**
 * Combine an external button, a collapse rail, and nested links. Use a handler to simulate
 * cancellation before the command runs.
 */
@Component({
    imports: [
        UiSidebarComponent,
        UiSidebarLinkComponent,
        UiSidebarProviderComponent,
        UiSidebarHeaderDirective,
        UiSidebarFooterDirective,
        UiSidebarContentDirective,
        UiSidebarIconDirective,
        UiSidebarInsetDirective,
        UiSidebarMenuDirective,
        UiSidebarMenuItemDirective,
        UiSidebarMenuBadgeDirective,
        UiSidebarMenuSubDirective,
        UiSidebarMenuSubItemDirective,
        UiSidebarRailDirective,
        UiSidebarTriggerDirective,
    ],
    template: `
        <div uiSidebarProvider>
            <ui-sidebar
                ariaLabel="Рабочее пространство"
                variant="inset"
                collapsible="icon"
                [showTrigger]="false"
                [(collapsed)]="collapsed"
                [(mobileOpen)]="mobileOpen"
            >
                <div uiSidebarHeader>Проект</div>
                <div uiSidebarContent>
                    <ul uiSidebarMenu>
                        <li uiSidebarMenuItem>
                            <button uiSidebarMenuButton tooltip="Разделы" aria-expanded="true">
                                <span uiSidebarIcon>★</span>
                                Разделы
                            </button>
                            <span uiSidebarMenuBadge>4</span>
                            <ul uiSidebarMenuSub>
                                <li uiSidebarMenuSubItem>
                                    <a uiSidebarMenuSubButton href="#project" active>Обзор</a>
                                </li>
                            </ul>
                        </li>
                    </ul>
                </div>
                <div uiSidebarFooter>Профиль</div>
                <button uiSidebarRail></button>
            </ui-sidebar>
            <main uiSidebarInset>
                <button uiSidebarTrigger (click)="onTrigger($event)">Меню</button>
            </main>
        </div>
    `,
})
class ComposedSidebarHost {
    readonly collapsed = signal(false);
    readonly mobileOpen = signal(false);
    readonly cancel = signal(false);

    /**
     * Return void because Angular cancels events when a handler returns false even without calling
     * preventDefault.
     *
     * @param event Original external button press.
     */
    onTrigger(event: MouseEvent): void {
        if (this.cancel()) event.preventDefault();
    }
}

describe('External Sidebar controls', () => {
    const width = signal(1200);

    beforeEach(() => {
        width.set(1200);
        TestBed.configureTestingModule({
            providers: [{ provide: UiViewportService, useValue: { width } }],
        });
    });

    /**
     * Keep the icon visible and its label available to screen readers. Preserve the current page
     * marker on child links after expanding.
     */
    it('shares state between trigger and rail and honors click cancellation', async () => {
        const fixture = TestBed.createComponent(ComposedSidebarHost);
        await fixture.whenStable();
        const trigger = requiredNode('[uiSidebarTrigger]');
        const rail = requiredNode('[uiSidebarRail]');
        const item = requiredNode('[uiSidebarMenuButton]');
        expect(trigger.getAttribute('aria-controls')).toBe(requiredNode('nav').id);
        expect(rail.getAttribute('aria-expanded')).toBe('true');
        expect(requiredNode('[uiSidebarProvider]').dataset['variant']).toBe('inset');
        expect(item.getAttribute('type')).toBe('button');
        expect(requiredNode('[uiSidebarMenuSubButton]').getAttribute('aria-current')).toBe('page');
        fixture.componentInstance.cancel.set(true);
        await fixture.whenStable();
        trigger.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.collapsed()).toBe(false);
        rail.click();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(item.querySelector('.sr-only')?.textContent?.trim()).toBe('Разделы');
        expect(item.querySelector('[uiSidebarIcon]')?.getAttribute('aria-hidden')).toBe('true');
        expect(item.getAttribute('title')).toBe('Разделы');
        fixture.componentInstance.cancel.set(false);
        await fixture.whenStable();
        trigger.click();
        await fixture.whenStable();
        expect(item.getAttribute('title')).toBeNull();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
    });

    /**
     * Expanding a nested group should keep Sheet open until a link is chosen. Link the external
     * button to the mobile dialog itself instead of the hidden nav.
     */
    it('toggles the mobile Sheet externally and keeps group expansion local', async () => {
        width.set(390);
        const fixture = TestBed.createComponent(ComposedSidebarHost);
        await fixture.whenStable();
        const trigger = requiredNode('[uiSidebarTrigger]');
        expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
        expect(document.querySelector('button[uiSheetTrigger]')).toBeNull();
        trigger.click();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-controls')).toBe(requiredNode('[role="dialog"]').id);
        requiredNode('[uiSidebarMenuButton]').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.mobileOpen()).toBe(true);
        requiredNode('[uiSidebarMenuSubButton]').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.mobileOpen()).toBe(false);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });
});

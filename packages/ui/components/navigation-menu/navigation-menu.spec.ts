import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, RouterLink } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
    UiNavigationMenuComponent,
    UiNavigationMenuContentComponent,
    UiNavigationMenuItemComponent,
    UiNavigationMenuLinkDirective,
    UiNavigationMenuListComponent,
    UiNavigationMenuTriggerComponent,
} from '@ui/components/navigation-menu';
import { calculateNavigationMenuLayout } from '@ui/components/navigation-menu/navigation-menu.layout';
import type { UiNavigationMenuLayoutInput } from '@ui/components/navigation-menu/navigation-menu.layout';
import {
    getNavigationMenuBoundary,
    getNavigationMenuScale,
} from '@ui/components/navigation-menu/navigation-menu.dom';
import { observeDomListeners, ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Check focus and panel switching when an item becomes disabled or only its button temporarily
 * disappears from the DOM.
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
        <button id="before">До меню</button>
        <ui-navigation-menu
            [delayDuration]="20"
            [closeDelay]="20"
            [dir]="rtl() ? 'rtl' : 'ltr'"
            [orientation]="vertical() ? 'vertical' : 'horizontal'"
        >
            <ui-navigation-menu-list>
                <ui-navigation-menu-item [value]="productsValue()" [disabled]="disabled()">
                    @if (showProductsTrigger()) {
                        <ui-navigation-menu-trigger>Продукты</ui-navigation-menu-trigger>
                    }
                    <ui-navigation-menu-content>
                        <a uiNavigationMenuLink href="#first">Альфа</a>
                        <button disabled>Недоступно</button>
                        <button uiNavigationMenuLink (click)="recordAction()">Бета</button>
                        <a uiNavigationMenuLink href="#last">Гамма</a>
                        @if (nested()) {
                            <div role="menu" aria-label="Вложенная навигация">
                                <button id="nested">Вложенный пункт</button>
                            </div>
                        }
                    </ui-navigation-menu-content>
                </ui-navigation-menu-item>
                <ui-navigation-menu-item value="services">
                    <ui-navigation-menu-trigger>Услуги</ui-navigation-menu-trigger>
                    <ui-navigation-menu-content>
                        <button uiNavigationMenuLink>Настройки</button>
                    </ui-navigation-menu-content>
                </ui-navigation-menu-item>
                <ui-navigation-menu-item value="docs">
                    <a uiNavigationMenuLink href="#docs">Документы</a>
                </ui-navigation-menu-item>
            </ui-navigation-menu-list>
        </ui-navigation-menu>
        <button id="after">После меню</button>
    `,
})
class MenuHost {
    readonly showProductsTrigger = signal(true);
    readonly disabled = signal(false);
    readonly vertical = signal(false);
    readonly rtl = signal(false);
    readonly nested = signal(false);
    readonly productsValue = signal('products');
    readonly actions = signal(0);

    /**
     * Count handler calls to detect both missed and duplicate invocations when a single click
     * closes the panel.
     */
    protected recordAction(): void {
        this.actions.update((count) => count + 1);
    }
}

/** Separate instances and values differing only in case must have distinct DOM IDs. */
@Component({
    imports: [
        UiNavigationMenuComponent,
        UiNavigationMenuListComponent,
        UiNavigationMenuItemComponent,
        UiNavigationMenuTriggerComponent,
        UiNavigationMenuContentComponent,
    ],
    template: `
        @for (menu of [1, 2]; track menu) {
            <ui-navigation-menu>
                <ui-navigation-menu-list>
                    @for (value of ['Products', 'products', 'Продукты']; track value) {
                        <ui-navigation-menu-item [value]="value">
                            <ui-navigation-menu-trigger>{{ value }}</ui-navigation-menu-trigger>
                            <ui-navigation-menu-content>Содержимое</ui-navigation-menu-content>
                        </ui-navigation-menu-item>
                    }
                </ui-navigation-menu-list>
            </ui-navigation-menu>
        }
    `,
})
class MultipleMenuHost {}

/** Render a page with a dynamic routerLink and switchable matching mode. */
@Component({
    imports: [RouterLink, UiNavigationMenuLinkDirective],
    template: `
        <a
            uiNavigationMenuLink
            [routerLink]="url()"
            [exact]="exact()"
            [autoRouteActive]="automatic()"
        >
            Раздел
        </a>
    `,
})
class RouteHost {
    readonly url = signal('/section');
    readonly exact = signal(false);
    readonly automatic = signal(true);
}

/** Distinguish an active disclosure trigger from the current page link. */
@Component({
    imports: [UiNavigationMenuLinkDirective],
    template: `
        <button uiNavigationMenuLink [active]="active()" aria-expanded="true">Подкатегория</button>
        <a uiNavigationMenuLink [active]="active()" href="/section">Страница</a>
    `,
})
class ActiveEntryHost {
    readonly active = signal(true);
}

/** Find a required DOM element so optional chaining cannot hide missing markup. */
function element<T extends HTMLElement>(host: HTMLElement, selector: string): T {
    const result = host.querySelector<T>(selector);
    if (!result) {
        throw new Error(`No element matches ${selector}.`);
    }
    return result;
}

/**
 * Supply only the offsetParent calculation missing in jsdom and keep native interactions intact.
 */
async function createMenu(): Promise<ComponentFixture<MenuHost>> {
    const fixture = TestBed.createComponent(MenuHost);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    for (const panel of host.querySelectorAll<HTMLElement>('[role="menu"]')) {
        Object.defineProperty(panel, 'offsetParent', { get: () => panel.closest('li') });
    }
    return fixture;
}

/** Dispatch a native keyboard event that bubbles to the controlling menu. */
function press(target: HTMLElement, key: string): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

/** Set the actual pointer type because jsdom leaves pointerType unset on MouseEvent. */
function point(
    target: HTMLElement,
    type: 'pointerenter' | 'pointerleave',
    pointerType = 'mouse',
): void {
    const event = new MouseEvent(type);
    Object.defineProperty(event, 'pointerType', { value: pointerType });
    target.dispatchEvent(event);
}

/** Open the first panel through its keyboard handler. */
async function openMenu(
    fixture: ComponentFixture<MenuHost>,
    key = 'ArrowDown',
): Promise<HTMLElement> {
    const trigger = element<HTMLElement>(
        fixture.nativeElement as HTMLElement,
        'ui-navigation-menu-trigger button',
    );
    trigger.focus();
    press(trigger, key);
    await fixture.whenStable();
    return trigger;
}

describe('Navigation Menu header regressions', () => {
    /**
     * Reinserting a button in RTL should restore its navigation position while keeping its previous
     * panel closed.
     */
    it('skips a temporarily hidden button during navigation and closes its panel', async () => {
        const fixture = await createMenu();
        const host: HTMLElement = fixture.nativeElement;
        fixture.componentInstance.rtl.set(true);
        await fixture.whenStable();
        const trigger = await openMenu(fixture);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        fixture.componentInstance.showProductsTrigger.set(false);
        await fixture.whenStable();

        const services = element(host, 'ui-navigation-menu-trigger button');
        const docs = element(host, '[href="#docs"]');
        expect(services.tabIndex).toBe(0);
        expect(element(host, '[role="menu"]').hasAttribute('inert')).toBe(true);
        expect(host.ownerDocument.activeElement).toBe(services);
        press(services, 'ArrowRight');
        await fixture.whenStable();
        expect(host.ownerDocument.activeElement).toBe(docs);

        fixture.componentInstance.showProductsTrigger.set(true);
        await fixture.whenStable();
        press(docs, 'ArrowLeft');
        await fixture.whenStable();
        const restored = element(host, 'ui-navigation-menu-trigger button');
        expect(host.ownerDocument.activeElement).toBe(restored);
        expect(restored.getAttribute('aria-expanded')).toBe('false');
    });

    it('marks the link as the current page while keeping that state off the active disclosure button', async () => {
        const fixture = TestBed.createComponent(ActiveEntryHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const button = element<HTMLButtonElement>(host, 'button');
        const anchor = element<HTMLAnchorElement>(host, 'a');

        expect(button.getAttribute('data-active')).toBe('true');
        expect(button.getAttribute('aria-current')).toBeNull();
        expect(anchor.getAttribute('aria-current')).toBe('page');

        fixture.componentInstance.active.set(false);
        await fixture.whenStable();

        expect(button.getAttribute('aria-current')).toBeNull();
        expect(anchor.getAttribute('aria-current')).toBeNull();
    });

    it('moves focus inside on ArrowDown and returns it on Escape', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        const trigger = await openMenu(fixture);
        const first = element(host, '[href="#first"]');
        expect(host.ownerDocument.activeElement).toBe(first);
        press(first, 'Escape');
        await fixture.whenStable();
        expect(host.ownerDocument.activeElement).toBe(trigger);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(element(host, '[role="menu"]').hasAttribute('inert')).toBe(true);
    });

    it('skips disabled actions and supports Home, End, and typeahead', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        await openMenu(fixture);
        const first = element(host, '[href="#first"]');
        press(first, 'ArrowDown');
        expect(host.ownerDocument.activeElement?.textContent).toBe('Бета');
        press(host.ownerDocument.activeElement as HTMLElement, 'End');
        expect(host.ownerDocument.activeElement?.textContent).toBe('Гамма');
        press(host.ownerDocument.activeElement as HTMLElement, 'Home');
        expect(host.ownerDocument.activeElement).toBe(first);
        press(first, 'г');
        expect(host.ownerDocument.activeElement?.textContent).toBe('Гамма');
    });

    it('opens at the last item on ArrowUp and the first on Enter', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        const trigger = await openMenu(fixture, 'ArrowUp');
        expect(host.ownerDocument.activeElement?.textContent).toBe('Гамма');
        press(host.ownerDocument.activeElement as HTMLElement, 'Escape');
        await fixture.whenStable();
        press(trigger, 'Enter');
        await fixture.whenStable();
        expect(host.ownerDocument.activeElement?.textContent).toBe('Альфа');
    });

    it('switches panels with arrow keys and clears the previous submenu\'s active state', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        await openMenu(fixture);
        press(host.ownerDocument.activeElement as HTMLElement, 'ArrowRight');
        await fixture.whenStable();
        expect(host.ownerDocument.activeElement?.textContent?.trim()).toBe('Услуги');
        expect(host.querySelectorAll('[role="menu"][data-state="open"]')).toHaveLength(1);
        expect(element(host, '[role="menu"]').hasAttribute('inert')).toBe(true);
    });

    it('closes after an action and runs its handler exactly once', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        const trigger = await openMenu(fixture);
        element<HTMLButtonElement>(host, '[role="menu"] button:not([disabled])').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.actions()).toBe(1);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('immediately disables exiting items on Tab and reuses a single DOM node on reopen', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        const trigger = await openMenu(fixture);
        const panel = element(host, '[role="menu"]');
        press(host.ownerDocument.activeElement as HTMLElement, 'Tab');
        expect(panel.hasAttribute('inert')).toBe(true);
        await fixture.whenStable();
        press(trigger, 'ArrowDown');
        await fixture.whenStable();
        expect(element(host, '[role="menu"]')).toBe(panel);
        expect(panel.hasAttribute('inert')).toBe(false);
        expect(host.querySelectorAll('[role="menu"]')).toHaveLength(2);
    });

    it('restores accessibility when closing and reopening before the next render', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        const trigger = await openMenu(fixture);
        const panel = element(host, '[role="menu"]');
        press(host.ownerDocument.activeElement as HTMLElement, 'Escape');
        press(trigger, 'ArrowDown');
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        expect(panel.hasAttribute('inert')).toBe(false);
        expect(host.ownerDocument.activeElement).toBe(element(host, '[href="#first"]'));
    });

    it('closes the menu when focus moves outside', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        const trigger = await openMenu(fixture);
        element(host, '#after').focus();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('closes the panel when its item becomes disabled', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        const trigger = await openMenu(fixture);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(element(host, '[role="menu"]').getAttribute('aria-hidden')).toBe('true');
        expect(host.querySelectorAll('[role="menuitem"][tabindex="0"]')).toHaveLength(1);
    });

    it('announces vertical orientation and opens the panel to the right from the keyboard', async () => {
        const fixture = await createMenu();
        fixture.componentInstance.vertical.set(true);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        expect(element(host, '[role="menubar"]').getAttribute('aria-orientation')).toBe('vertical');
        await openMenu(fixture, 'ArrowRight');
        expect(host.ownerDocument.activeElement?.textContent).toBe('Альфа');
        press(host.ownerDocument.activeElement as HTMLElement, 'ArrowLeft');
        await fixture.whenStable();
        expect(host.ownerDocument.activeElement?.textContent?.trim()).toBe('Продукты');
        expect(element(host, '[role="menu"]').hasAttribute('inert')).toBe(true);
    });

    it('mirrors vertical panel open and close behavior in RTL', async () => {
        const fixture = await createMenu();
        fixture.componentInstance.vertical.set(true);
        fixture.componentInstance.rtl.set(true);
        await fixture.whenStable();
        // Set the computed CSS direction explicitly because jsdom does not inherit it from dir the
        // way browsers do.
        const host = fixture.nativeElement as HTMLElement;
        element(host, 'ui-navigation-menu').style.direction = 'rtl';
        await openMenu(fixture, 'ArrowLeft');
        expect(host.ownerDocument.activeElement?.textContent).toBe('Альфа');
        press(host.ownerDocument.activeElement as HTMLElement, 'ArrowRight');
        await fixture.whenStable();
        expect(element(host, '[role="menu"]').hasAttribute('inert')).toBe(true);
    });

    it('accepts an empty string as an item value and stays open', async () => {
        const fixture = await createMenu();
        fixture.componentInstance.productsValue.set('');
        await fixture.whenStable();
        const trigger = await openMenu(fixture);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        press(trigger.ownerDocument.activeElement as HTMLElement, 'Escape');
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('leaves arrow keys to an independent nested menu', async () => {
        const fixture = await createMenu();
        fixture.componentInstance.nested.set(true);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        await openMenu(fixture);
        const nested = element(host, '#nested');
        nested.focus();
        press(nested, 'ArrowDown');
        expect(host.ownerDocument.activeElement).toBe(nested);
    });

    it('opens after the hover delay and cancels hover when the button disappears', async () => {
        const fixture = await createMenu();
        const host = fixture.nativeElement as HTMLElement;
        const trigger = element(host, 'ui-navigation-menu-trigger button');
        // Advance timers without waiting in real time and always restore the real clock.
        vi.useFakeTimers();
        try {
            point(trigger, 'pointerenter');
            point(trigger, 'pointerleave');
            await vi.advanceTimersByTimeAsync(30);
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            point(trigger, 'pointerenter');
            await vi.advanceTimersByTimeAsync(30);
        } finally {
            vi.useRealTimers();
        }
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
    });

    it('waits for a regular press before opening on touch', async () => {
        const fixture = await createMenu();
        const trigger = element(
            fixture.nativeElement as HTMLElement,
            'ui-navigation-menu-trigger button',
        );
        vi.useFakeTimers();
        try {
            point(trigger, 'pointerenter', 'touch');
            await vi.advanceTimersByTimeAsync(30);
        } finally {
            vi.useRealTimers();
        }
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        trigger.click();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
    });

    it('cancels delayed opening on view teardown', async () => {
        const fixture = await createMenu();
        const trigger = element(
            fixture.nativeElement as HTMLElement,
            'ui-navigation-menu-trigger button',
        );
        const menu = fixture.debugElement.query(By.directive(UiNavigationMenuComponent))
            .componentInstance as UiNavigationMenuComponent;
        const openItem = vi.spyOn(menu, 'openItem');
        vi.useFakeTimers();
        try {
            point(trigger, 'pointerenter');
            fixture.destroy();
            await vi.advanceTimersByTimeAsync(30);
            expect(openItem).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });

    it('repeatedly mounts and removes an open menu without accumulating global subscriptions or observers', async () => {
        vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
        const listeners = observeDomListeners(document, ['pointerdown', 'scroll', 'transitionend']);
        try {
            for (let cycle = 0; cycle < 12; cycle += 1) {
                const fixture = await createMenu();
                await openMenu(fixture);
                expect(
                    ResizeObserverProbe.instances.some((observer) => observer.targets.size > 0),
                ).toBe(true);
                fixture.destroy();
                expect(listeners.remaining()).toEqual([]);
                expect(
                    ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0),
                ).toBe(true);
            }
        } finally {
            TestBed.resetTestingModule();
            listeners.restore();
            vi.unstubAllGlobals();
            ResizeObserverProbe.instances.length = 0;
        }
    });

    it('keeps IDs distinct across menus and values differing only in case', async () => {
        const fixture = TestBed.createComponent(MultipleMenuHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const ids = [...host.querySelectorAll<HTMLElement>('[id]')].map((item) => item.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const trigger of host.querySelectorAll('[aria-controls]')) {
            expect(
                host.querySelectorAll(`[id="${trigger.getAttribute('aria-controls')}"]`),
            ).toHaveLength(1);
        }
    });
});

describe('Active navigation routes', () => {
    it('respects the current route, dynamic URLs, exact matching, and opt-out of automatic highlighting', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideRouter([
                    { path: 'section', component: RouteHost },
                    { path: 'section/child', component: RouteHost },
                ]),
            ],
        });
        const harness = await RouterTestingHarness.create();
        const page = await harness.navigateByUrl('/section/child', RouteHost);
        await harness.fixture.whenStable();
        const anchor = element<HTMLAnchorElement>(harness.routeNativeElement!, 'a');
        expect(anchor.getAttribute('data-active')).toBe('true');
        page.exact.set(true);
        await harness.fixture.whenStable();
        expect(anchor.getAttribute('data-active')).toBeNull();
        page.url.set('/section/child');
        await harness.fixture.whenStable();
        expect(anchor.getAttribute('data-active')).toBe('true');
        expect(anchor.getAttribute('aria-current')).toBe('page');
        page.automatic.set(false);
        await harness.fixture.whenStable();
        expect(anchor.getAttribute('data-active')).toBeNull();
    });
});

/** Measure a right-aligned panel on a narrow screen as the baseline. */
const layoutInput: UiNavigationMenuLayoutInput = {
    anchor: { left: 260, top: 40, width: 44, height: 40 },
    parent: { left: 260, top: 40, width: 44, height: 40 },
    viewport: { left: 0, top: 0, width: 320, height: 740 },
    panelWidth: 288,
    panelHeight: 200,
    scaleX: 1,
    scaleY: 1,
    sideOffset: 18,
    origin: 'start',
    rtl: false,
};

describe('Navigation panel geometry', () => {
    it('keeps margins on both edges of a mobile screen', () => {
        const layout = calculateNavigationMenuLayout(layoutInput);
        const left = layoutInput.parent.left + layout.left;
        expect(left).toBe(16);
        expect(left + layout.maxWidth).toBe(304);
    });

    it('opens upward near the bottom and caps a long menu at the available height', () => {
        const layout = calculateNavigationMenuLayout({
            ...layoutInput,
            anchor: { ...layoutInput.anchor, top: 650 },
            panelHeight: 900,
        });
        expect(layout.side).toBe('top');
        expect(layout.maxHeight).toBe(616);
        expect(layoutInput.parent.top + layout.top).toBe(16);
    });

    it('accounts for header scale and visualViewport offset without scaling twice', () => {
        const input = {
            ...layoutInput,
            scaleX: 0.97,
            scaleY: 0.97,
            viewport: { left: 20, top: 10, width: 320, height: 740 },
        };
        const layout = calculateNavigationMenuLayout(input);
        const screenLeft = input.parent.left + layout.left * 0.97;
        expect(screenLeft).toBeCloseTo(36);
        expect(layout.maxWidth * 0.97).toBeCloseTo(288);
        expect(layout.arrowLeft * 0.97 + screenLeft).toBeCloseTo(282);
    });

    it('keeps dimensions nonnegative with a small viewport and invalid spacing', () => {
        const layout = calculateNavigationMenuLayout({
            ...layoutInput,
            sideOffset: NaN,
            viewport: { left: 0, top: 0, width: 20, height: 20 },
        });
        expect(layout.maxWidth).toBe(0);
        expect(layout.maxHeight).toBeGreaterThanOrEqual(0);
        expect(
            Object.values(layout)
                .filter((value) => typeof value === 'number')
                .every(Number.isFinite),
        ).toBe(true);
    });

    it('preserves precise scaling across fractional widths and CSS box models', () => {
        const host = document.createElement('div');
        document.body.append(host);
        try {
            host.style.cssText = 'box-sizing: border-box; width: 85.4844px; height: 40px;';
            expect(
                getNavigationMenuScale(host, {
                    left: 0,
                    top: 0,
                    width: 85.4844 * 0.97,
                    height: 38.8,
                }).x,
            ).toBeCloseTo(0.97, 6);
            host.style.cssText =
                'box-sizing: content-box; width: 75.5px; height: 30px; padding: 4px; border: 1px solid;';
            const scale = getNavigationMenuScale(host, {
                left: 0,
                top: 0,
                width: 85.5 * 0.97,
                height: 38.8,
            });
            expect(scale.x).toBeCloseTo(0.97, 6);
            expect(scale.y).toBeCloseTo(0.97, 6);
        } finally {
            host.remove();
        }
    });

    it('respects a clipping container and leaves room for the shadow at its edges', () => {
        const container = document.createElement('section');
        const panel = document.createElement('div');
        container.style.overflowX = 'clip';
        container.append(panel);
        document.body.append(container);
        vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(368, 0, 865, 800));
        try {
            const boundary = getNavigationMenuBoundary(panel, {
                left: 0,
                top: 0,
                width: 1265,
                height: 800,
            });
            expect(boundary).toEqual({ left: 384, top: 16, width: 833, height: 768 });
            const layout = calculateNavigationMenuLayout({
                ...layoutInput,
                viewport: boundary,
                anchor: { left: 518, top: 300, width: 83, height: 40 },
                origin: 'end',
                collisionPadding: 0,
            });
            expect(layoutInput.parent.left + layout.left).toBe(384);
        } finally {
            container.remove();
        }
    });

    it('lets a fixed header extend beyond ordinary clipping ancestors on the page', () => {
        const container = document.createElement('section');
        const toolbar = document.createElement('header');
        const panel = document.createElement('div');
        container.style.overflowX = 'clip';
        toolbar.style.position = 'fixed';
        toolbar.append(panel);
        container.append(toolbar);
        document.body.append(container);
        vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(368, 0, 865, 800));
        try {
            expect(
                getNavigationMenuBoundary(panel, { left: 0, top: 0, width: 1265, height: 800 }),
            ).toEqual({ left: 16, top: 16, width: 1233, height: 768 });
        } finally {
            container.remove();
        }
    });
});

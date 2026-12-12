import { APP_BASE_HREF, Location } from '@angular/common';
import { Component, afterNextRender, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import {
    type CanActivateFn,
    Router,
    RouterLink,
    provideRouter,
    withHashLocation,
    withRouterConfig,
} from '@angular/router';
import { UiSidebarComponent, UiSidebarLinkComponent } from '@ui/components/sidebar';
import { UiViewportService } from '@ui/core/viewport';
import { Subject, firstValueFrom } from 'rxjs';

/**
 * Provide an empty destination for an actual Angular Router transition. Check the URL and mobile
 * panel independently of page content.
 */
@Component({ template: '' })
class DetailsPage {}

/**
 * Own mobile state and display regular and parameterized links. Let RouterLink navigate without
 * invoking navigation manually in a handler.
 */
@Component({
    imports: [UiSidebarComponent, UiSidebarLinkComponent, RouterLink],
    template: `
        <ui-sidebar ariaLabel="Разделы" [(mobileOpen)]="open" [closeOnSelect]="closeOnSelect()">
            <a uiSidebarLink routerLink="/details"><span data-target="details">Подробнее</span></a>
            <a
                uiSidebarMenuSubButton
                [routerLink]="['/details']"
                [queryParams]="{ id: 7 }"
                fragment="record"
                data-target="record"
            >
                Запись
            </a>
            <a uiSidebarLink routerLink="/details" [skipLocationChange]="true" data-target="silent">
                Скрытый переход
            </a>
            <a uiSidebarLink routerLink="/legacy" data-target="redirect">Перенаправление</a>
        </ui-sidebar>
    `,
})
class RoutedSidebar {
    readonly open = signal(false);
    readonly closeOnSelect = signal(true);
}

/**
 * Distinguish application cancellation from router interception. The link also renders in apps
 * without provideRouter.
 */
@Component({
    imports: [UiSidebarComponent, UiSidebarLinkComponent],
    template: `
        <ui-sidebar ariaLabel="Ссылки" [(mobileOpen)]="open">
            <a uiSidebarLink href="/details" data-target="native" (click)="$event.preventDefault()">
                Подробнее
            </a>
        </ui-sidebar>
    `,
})
class NativeSidebar {
    readonly open = signal(true);
}

/**
 * Find a link part inside the mobile portal, including a nested label.
 *
 * @param name Identifier of the target fixture element.
 * @returns The node where the user initiates selection.
 * @throws Error if the dialog is closed or the portal lacks the requested item.
 */
function target(name: string): HTMLElement {
    const node = document.querySelector<HTMLElement>(
        '[role="dialog"] [data-target="' + name + '"]',
    );
    if (!node) throw new Error('Missing mobile sidebar link named ' + name);
    return node;
}

/**
 * Create a mobile panel with a real route and deferred opening.
 *
 * @param guard Route entry condition, including asynchronous decisions.
 * @param strategy URL update timing or a hash strategy with an application prefix.
 * @returns The open fixture for link interaction and model checks.
 */
async function openSidebar(
    guard: CanActivateFn = () => true,
    strategy: 'deferred' | 'eager' | 'hash' = 'deferred',
): Promise<ComponentFixture<RoutedSidebar>> {
    const options =
        strategy === 'hash'
            ? withHashLocation()
            : withRouterConfig({ urlUpdateStrategy: strategy });
    TestBed.configureTestingModule({
        providers: [
            provideRouter(
                [
                    { path: 'details', component: DetailsPage, canActivate: [guard] },
                    { path: 'legacy', redirectTo: 'details' },
                ],
                options,
            ),
            ...(strategy === 'deferred' ? [] : [{ provide: APP_BASE_HREF, useValue: '/app/' }]),
            { provide: UiViewportService, useValue: { width: signal(320) } },
        ],
    });
    const fixture = TestBed.createComponent(RoutedSidebar);
    await fixture.whenStable();
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    return fixture;
}

/**
 * Start navigation and pause in the guard until the test supplies a decision.
 *
 * @param strategy When the URL updates relative to the access check.
 * @returns The open panel and a one-shot channel for resolving the guard.
 */
async function startGuardedNavigation(strategy: 'deferred' | 'eager'): Promise<{
    fixture: ComponentFixture<RoutedSidebar>;
    result: Subject<boolean>;
}> {
    const started = new Subject<void>();
    const result = new Subject<boolean>();
    const fixture = await openSidebar(() => {
        started.next();
        return result;
    }, strategy);
    const ready = firstValueFrom(started);
    target('details').click();
    // The application cannot stabilize until the guard resolves.
    await ready;
    return { fixture, result };
}

/**
 * Wait for one render while the route guard keeps the application unstable. Full whenStable must
 * wait for the guard's decision.
 *
 * @param fixture Panel host whose handler updates the model.
 * @param open Expected mobile dialog state after render.
 * @returns A promise that resolves once the content moves or becomes hidden.
 */
function renderWhileNavigating(
    fixture: ComponentFixture<RoutedSidebar>,
    open: boolean,
): Promise<void> {
    return new Promise<void>((resolve) => {
        afterNextRender(() => resolve(), { injector: fixture.componentRef.injector });
        fixture.componentInstance.open.set(open);
    });
}

describe('Mobile Sidebar navigation', () => {
    it('closes after navigating from a nested RouterLink label without a configured base href', async () => {
        const fixture = await openSidebar();
        target('details').click();
        await fixture.whenStable();
        expect(TestBed.inject(Router).url).toBe('/details');
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('handles a dynamic link with a query and fragment during hash navigation', async () => {
        const fixture = await openSidebar(() => true, 'hash');
        target('record').click();
        await fixture.whenStable();
        expect(TestBed.inject(Router).url).toBe('/details?id=7#record');
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it.each(['deferred', 'eager'] as const)(
        'waits for the guard and keeps the dialog open on rejection with %s',
        async (strategy) => {
            const { fixture, result } = await startGuardedNavigation(strategy);
            expect(fixture.componentInstance.open()).toBe(true);
            result.next(false);
            await fixture.whenStable();
            expect(TestBed.inject(Router).url).toBe('/');
            expect(fixture.componentInstance.open()).toBe(true);
        },
    );

    it('waits for guard approval even if the URL changes early', async () => {
        const { fixture, result } = await startGuardedNavigation('eager');
        expect(TestBed.inject(Location).path()).toBe('/details');
        expect(fixture.componentInstance.open()).toBe(true);
        result.next(true);
        await fixture.whenStable();
        expect(TestBed.inject(Router).url).toBe('/details');
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it.each(['silent', 'redirect'])(
        'leaves dismissal to the owner when %s prevents confirmation of the selected URL',
        async (name) => {
            const fixture = await openSidebar();
            target(name).click();
            await fixture.whenStable();
            expect(TestBed.inject(Router).url).toBe('/details');
            expect(fixture.componentInstance.open()).toBe(true);
        },
    );

    it('respects closeOnSelect after successful navigation', async () => {
        const fixture = await openSidebar();
        fixture.componentInstance.closeOnSelect.set(false);
        await fixture.whenStable();
        target('details').click();
        await fixture.whenStable();
        expect(TestBed.inject(Router).url).toBe('/details');
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('keeps a reopened dialog open after a late guard approval', async () => {
        const { fixture, result } = await startGuardedNavigation('deferred');
        await renderWhileNavigating(fixture, false);
        await renderWhileNavigating(fixture, true);
        result.next(true);
        await fixture.whenStable();
        expect(TestBed.inject(Router).url).toBe('/details');
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('detects URL changes on the link before the event bubbles to nav', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: UiViewportService, useValue: { width: signal(320) } }],
        });
        const fixture = TestBed.createComponent(NativeSidebar);
        await fixture.whenStable();
        const location = TestBed.inject(Location);
        const link = target('native');
        link.setAttribute('href', location.prepareExternalUrl('/details'));
        /**
         * Browser router microtasks can finish between two handlers of one click. Reproduce that
         * order synchronously.
         */
        const navigate = (): void => location.go('/details');
        link.addEventListener('click', navigate);
        try {
            link.click();
            await fixture.whenStable();
            expect(location.path()).toBe('/details');
            expect(fixture.componentInstance.open()).toBe(false);
        } finally {
            link.removeEventListener('click', navigate);
        }
    });

    it('keeps the panel open after a canceled link click without Router even if the URL later changes', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: UiViewportService, useValue: { width: signal(320) } }],
        });
        const fixture = TestBed.createComponent(NativeSidebar);
        await fixture.whenStable();
        target('native').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        TestBed.inject(Location).go('/details');
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
    });
});
